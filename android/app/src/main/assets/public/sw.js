/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-02894ca7'], (function (workbox) { 'use strict';

  self.addEventListener('message', event => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
      self.skipWaiting();
    }
  });
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "offline.html",
    "revision": "a7a3b3ab48a16f0608a40d124fb6a813"
  }, {
    "url": "index.html",
    "revision": "909724d535403f1dbcc6354f4b5cc1d1"
  }, {
    "url": "icon.svg",
    "revision": "0d9292b7ce11e0fd3b76e6f3b3de3a14"
  }, {
    "url": "icons/icon-maskable-512.png",
    "revision": "da3d4087b4973fbb1a8482ccaecbf6c7"
  }, {
    "url": "icons/icon-maskable-192.png",
    "revision": "713c5a6bf2f540e819b2955c37152639"
  }, {
    "url": "icons/icon-512.png",
    "revision": "2116eb2c585ed32ae9c9c422db82ec0d"
  }, {
    "url": "icons/icon-192.png",
    "revision": "19f5a6149d565dff05ae1e106fb46c00"
  }, {
    "url": "icons/apple-touch-icon.png",
    "revision": "3a3155bd4067b352cd5a8aacab7d2ae0"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/web-DGiEq-5S.js",
    "revision": null
  }, {
    "url": "assets/web-CBBRXHSj.js",
    "revision": null
  }, {
    "url": "assets/virtual_pwa-register-LDf_2NIu.js",
    "revision": null
  }, {
    "url": "assets/index-IOw-y45d.js",
    "revision": null
  }, {
    "url": "assets/index-DNo8VLwn.css",
    "revision": null
  }, {
    "url": "icon.svg",
    "revision": "0d9292b7ce11e0fd3b76e6f3b3de3a14"
  }, {
    "url": "offline.html",
    "revision": "a7a3b3ab48a16f0608a40d124fb6a813"
  }, {
    "url": "icons/apple-touch-icon.png",
    "revision": "3a3155bd4067b352cd5a8aacab7d2ae0"
  }, {
    "url": "icons/icon-192.png",
    "revision": "19f5a6149d565dff05ae1e106fb46c00"
  }, {
    "url": "icons/icon-512.png",
    "revision": "2116eb2c585ed32ae9c9c422db82ec0d"
  }, {
    "url": "icons/icon-maskable-192.png",
    "revision": "713c5a6bf2f540e819b2955c37152639"
  }, {
    "url": "icons/icon-maskable-512.png",
    "revision": "da3d4087b4973fbb1a8482ccaecbf6c7"
  }, {
    "url": "manifest.webmanifest",
    "revision": "89c35c910c0c5224a434d0a9fd8ad491"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("/index.html"), {
    denylist: [/^\/api\//, /\/offline\.html$/]
  }));
  workbox.registerRoute(({
    url
  }) => url.pathname.startsWith("/api/"), new workbox.NetworkOnly(), 'GET');
  workbox.registerRoute(({
    url
  }) => ["cdn.mp3quran.net", "download.quranicaudio.com", "api.quran.com", "everyayah.com", "archive.org", "cdn.aladhan.com"].some(host => url.hostname === host || url.hostname.endsWith(`.${host}`)), new workbox.NetworkOnly(), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.StaleWhileRevalidate({
    "cacheName": "dayflow-google-fonts-css",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 8,
      maxAgeSeconds: 2592000
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "dayflow-google-fonts-files",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 16,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
