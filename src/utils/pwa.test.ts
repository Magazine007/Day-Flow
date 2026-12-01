import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  getCapacitorPlatform,
  isCapacitorNativePlatform,
  shouldRegisterDayFlowServiceWorker,
} from './pwa.ts';

test('shouldRegisterDayFlowServiceWorker allows production web and blocks dev, file:, SSR, and Capacitor native', () => {
  assert.equal(
    shouldRegisterDayFlowServiceWorker({
      hasWindow: true,
      hasNavigator: true,
      hasServiceWorker: true,
      protocol: 'https:',
      isDev: false,
      isNativePlatform: false,
    }),
    true
  );

  assert.equal(
    shouldRegisterDayFlowServiceWorker({
      hasWindow: true,
      hasNavigator: true,
      hasServiceWorker: true,
      protocol: 'http:',
      isDev: false,
      isNativePlatform: false,
    }),
    true
  );

  assert.equal(
    shouldRegisterDayFlowServiceWorker({
      hasWindow: true,
      hasNavigator: true,
      hasServiceWorker: true,
      protocol: 'https:',
      isDev: false,
      isNativePlatform: true,
    }),
    false
  );

  assert.equal(
    shouldRegisterDayFlowServiceWorker({
      hasWindow: true,
      hasNavigator: true,
      hasServiceWorker: true,
      protocol: 'http:',
      isDev: true,
      isNativePlatform: false,
    }),
    false
  );

  assert.equal(
    shouldRegisterDayFlowServiceWorker({
      hasWindow: true,
      hasNavigator: true,
      hasServiceWorker: true,
      protocol: 'file:',
      isDev: false,
      isNativePlatform: false,
    }),
    false
  );

  assert.equal(
    shouldRegisterDayFlowServiceWorker({
      hasWindow: false,
      hasNavigator: false,
      hasServiceWorker: false,
      protocol: '',
      isDev: false,
      isNativePlatform: false,
    }),
    false
  );
});

test('Node SSR environment reports web platform and non-native safely', () => {
  assert.equal(isCapacitorNativePlatform(), false);
  assert.equal(getCapacitorPlatform(), 'web');
});

test('DAYFLOW PWA required icons, offline page, and Capacitor config files exist and have valid branding', () => {
  const root = process.cwd();
  const requiredPublicFiles = [
    'public/icon.svg',
    'public/offline.html',
    'public/icons/apple-touch-icon.png',
    'public/icons/icon-192.png',
    'public/icons/icon-512.png',
    'public/icons/icon-maskable-192.png',
    'public/icons/icon-maskable-512.png',
  ];

  for (const rel of requiredPublicFiles) {
    const abs = path.join(root, rel);
    assert.equal(fs.existsSync(abs), true, `Missing required asset: ${rel}`);
    assert.ok(fs.statSync(abs).size > 200, `Asset looks empty: ${rel}`);
  }

  const capConfig = fs.readFileSync(path.join(root, 'capacitor.config.ts'), 'utf8');
  assert.match(capConfig, /appId:\s*'com\.dayflow\.app'/);
  assert.match(capConfig, /appName:\s*'DAYFLOW'/);
  assert.match(capConfig, /webDir:\s*'dist'/);
  assert.doesNotMatch(capConfig, /http:\/\/localhost:3000/);
});
