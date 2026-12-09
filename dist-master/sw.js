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
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "6d6bb27bcca26ca166c401c916531aad"
  }, {
    "url": "pwa-512x512.png",
    "revision": "9f36696d7b7de7476d8cb4b5dc52243d"
  }, {
    "url": "pwa-192x192.png",
    "revision": "29eeee15eee737ebeb241b19e069ec17"
  }, {
    "url": "index.html",
    "revision": "60614886c9e06d2bedea995ead0e1b98"
  }, {
    "url": "icon.svg",
    "revision": "276ea8085fefcdd446f06b957fa4504e"
  }, {
    "url": "favicon.ico",
    "revision": "5be49554bdb85960d2fd4c5d6bab8a24"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "bf0e319e6ba6dfa0855bf67bccb8d49a"
  }, {
    "url": "assets/index-Dyv3gHZz.css",
    "revision": null
  }, {
    "url": "assets/index-CAU2CiZa.js",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ff5dd187.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_feefd702.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_fc34dc54.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ed77e023.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ea089daa.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_e1dd8f70.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_d61cf30a.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ceaf1f81.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_c98123ac.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_c16033bc.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_bf5bea90.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_aa48d34b.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_9fa90f4b.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_994b3d1c.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_92825837.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_91b966b8.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_8f2aaccf.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_8c7c65f1.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_85957e00.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_852ad242.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_80191fab.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_78076134.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_703c5e73.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_6a81a9c9.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_68d9e0ac.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_6489ec29.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_5bc8e1d5.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_58e03f5a.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_581ebcbf.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_563e6556.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_54c4271b.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_5167f5b5.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_514909e6.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_513eab92.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_477202a3.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_43c3310d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_3f5155e3.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_394f7859.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_34862204.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_342ba40c.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_2e48b7db.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_23aadc07.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_1cd5a594.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_1553a3a1.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_13fbefc0.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_11969245.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_10f912f4.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_0b8d0313.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_08acbe02.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "bf0e319e6ba6dfa0855bf67bccb8d49a"
  }, {
    "url": "favicon.ico",
    "revision": "5be49554bdb85960d2fd4c5d6bab8a24"
  }, {
    "url": "icon.svg",
    "revision": "276ea8085fefcdd446f06b957fa4504e"
  }, {
    "url": "pwa-192x192.png",
    "revision": "29eeee15eee737ebeb241b19e069ec17"
  }, {
    "url": "pwa-512x512.png",
    "revision": "9f36696d7b7de7476d8cb4b5dc52243d"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "6d6bb27bcca26ca166c401c916531aad"
  }, {
    "url": "manifest.webmanifest",
    "revision": "10fd0543e6be83f752702a157b473d3d"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/api\//]
  }));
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
