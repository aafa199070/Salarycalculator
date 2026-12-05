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
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "24174815b3dfb76427c9f3bb086f365b"
  }, {
    "url": "pwa-512x512.png",
    "revision": "b3f84e7b35f8072a2e5928b0e0cc8d2d"
  }, {
    "url": "pwa-192x192.png",
    "revision": "bc21af02b01ab600e3cc3b48984a3666"
  }, {
    "url": "index.html",
    "revision": "765c28c33eb44e592814d9648d20496d"
  }, {
    "url": "icon.svg",
    "revision": "707d76b43fa1d0a45c261d590e39f8f5"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "264a0c176b3e750a1375f5a863026004"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/purify.es-BQJV6A36.js",
    "revision": null
  }, {
    "url": "assets/index.es-_Ohr54lz.js",
    "revision": null
  }, {
    "url": "assets/index-sJSh8KSF.js",
    "revision": null
  }, {
    "url": "assets/index-eqJGcTOB.css",
    "revision": null
  }, {
    "url": "assets/html2canvas-CZKefvL0.js",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "264a0c176b3e750a1375f5a863026004"
  }, {
    "url": "icon.svg",
    "revision": "707d76b43fa1d0a45c261d590e39f8f5"
  }, {
    "url": "pwa-192x192.png",
    "revision": "bc21af02b01ab600e3cc3b48984a3666"
  }, {
    "url": "pwa-512x512.png",
    "revision": "b3f84e7b35f8072a2e5928b0e0cc8d2d"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "24174815b3dfb76427c9f3bb086f365b"
  }, {
    "url": "manifest.webmanifest",
    "revision": "b80d3176bc5ce085e0f6cf51199ad6d3"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
