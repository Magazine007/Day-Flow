import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { build } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_HTML_PATH = path.resolve(ROOT_DIR, 'DAYFLOW.html');

const EMBEDDED_FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none"><rect width="120" height="120" rx="28" fill="#0F2C59"/><circle cx="60" cy="56" r="24" fill="#FDB813"/><path d="M36 62L52.5 78.5L88 43" stroke="#FFFFFF" stroke-width="12.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function escapeInlineScript(jsCode) {
  return jsCode.replace(/<\/script/gi, '<\\/script');
}

function escapeInlineStyle(cssCode) {
  return cssCode.replace(/<\/style/gi, '\\3c /style');
}

async function exportSingleFile() {
  process.env.NODE_ENV = 'production';
  const indexHtmlPath = path.resolve(ROOT_DIR, 'index.html');
  const rawHtml = fs.readFileSync(indexHtmlPath, 'utf8');

  const buildResult = await build({
    root: ROOT_DIR,
    mode: 'production',
    configFile: false,
    logLevel: 'warn',
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': ROOT_DIR,
      },
    },
    build: {
      write: false,
      minify: true,
      sourcemap: false,
      cssCodeSplit: false,
      assetsInlineLimit: Number.MAX_SAFE_INTEGER,
      rollupOptions: {
        input: path.resolve(ROOT_DIR, 'src/main.tsx'),
        output: {
          format: 'iife',
          name: 'DayFlowAppBundle',
          inlineDynamicImports: true,
          entryFileNames: 'bundle.js',
          assetFileNames: 'asset.[ext]',
        },
      },
    },
  });

  const outputs = Array.isArray(buildResult)
    ? buildResult.flatMap((r) => r.output)
    : buildResult.output;

  const jsChunks = outputs.filter((item) => item.type === 'chunk');
  const cssAssets = outputs.filter(
    (item) => item.type === 'asset' && item.fileName.endsWith('.css')
  );

  if (jsChunks.length !== 1) {
    throw new Error(`Expected exactly 1 JS chunk for single-file export, got ${jsChunks.length}`);
  }
  if (cssAssets.length === 0) {
    throw new Error('Expected compiled CSS asset, found none');
  }

  const jsCode = escapeInlineScript(jsChunks[0].code);
  const cssCode = escapeInlineStyle(
    cssAssets
      .map((asset) =>
        typeof asset.source === 'string'
          ? asset.source
          : Buffer.from(asset.source).toString('utf8')
      )
      .join('\n')
  );

  const faviconDataUri = `data:image/svg+xml;base64,${Buffer.from(EMBEDDED_FAVICON_SVG, 'utf8').toString('base64')}`;
  const headInjection = [
    `    <link rel="icon" type="image/svg+xml" href="${faviconDataUri}" />`,
    `    <style>${cssCode}</style>`,
  ].join('\n');

  let finalHtml = rawHtml
    .replace(/<link\s+rel="manifest"\s+href="\/manifest\.webmanifest"\s*\/?>\s*/i, '')
    .replace(/<link\s+rel="apple-touch-icon"\s+href="\/icons\/apple-touch-icon\.png"\s*\/?>\s*/i, '')
    .replace(
      /<script\s+type="module"\s+src="\/src\/main\.tsx"\s*><\/script>/i,
      () => `    <script>\n${jsCode}\n    </script>`
    );

  if (finalHtml === rawHtml) {
    throw new Error('Could not locate Vite /src/main.tsx script tag in index.html');
  }

  finalHtml = finalHtml.replace('</head>', () => `${headInjection}\n  </head>`);

  fs.writeFileSync(OUT_HTML_PATH, finalHtml, 'utf8');
  const sizeKb = (Buffer.byteLength(finalHtml, 'utf8') / 1024).toFixed(1);
  console.log(`Exported standalone single-file HTML: ${OUT_HTML_PATH} (${sizeKb} KB)`);
}

exportSingleFile().catch((err) => {
  console.error('Single-file HTML export failed:', err);
  process.exit(1);
});
