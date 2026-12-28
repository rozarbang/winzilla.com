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
    "revision": "9eb6e2c03b428e19d6eb6d09a363633a"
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
    "url": "assets/winzilla-logo-transparent.png",
    "revision": null
  }, {
    "url": "assets/index-Hlhkl47c.css",
    "revision": null
  }, {
    "url": "assets/index-GOcKGAQU.js",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ffc685a4.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ff5dd187.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_feefd702.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_fe9fd8d4.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_fd7d973d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_fc34dc54.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_f977ba78.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_f7ad942f.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_f6070af1.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_f142e18d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_f08416a0.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_f07f4fb1.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_eebbac19.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ed77f8f7.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ed77e023.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ea089daa.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_e9bcb547.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_e7dfb362.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_e7573789.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_e5885cc5.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_e4e15006.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_e31fbaad.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_e2d458f2.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_e2027375.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_e1dd8f70.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ddbdcba4.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_dd2ac267.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_d9e9f7fb.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_d9c37147.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_d8fdc277.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_d8c49531.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_d7ce9420.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_d6f5a2c6.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_d6c71c4f.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_d61cf30a.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_d2ac93b1.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_d2695a29.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_d1d4eb37.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_d156f863.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_d0e551fb.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_d090f1b7.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_d07aa8ca.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_cf177226.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_cef08e35.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ceaf1f81.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ce719362.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ce21d667.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ca7f3664.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_c98123ac.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_c71f46f2.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_c59a80fd.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_c4906652.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_c3b1a37d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_c179d721.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_c16033bc.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_c0a447a8.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_c0368dad.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_bf5bea90.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_bcebca8d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ba78668e.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_b6c46384.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_b45be9a9.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_b4471ccb.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_b19902f6.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_adb3f435.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ab7e981a.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ab677f06.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_aa48d34b.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_a6c4b51d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_a53673e8.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_a19a8fd6.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_9fa90f4b.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_9ed539ab.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_9ebc257d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_9e9e3a84.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_9caf41c5.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_9b78b0f8.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_9b3e9112.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_994b3d1c.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_97132a9c.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_96e880bb.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_95304a22.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_94779fd8.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_942ec1ed.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_93b17dc0.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_92825837.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_91b966b8.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_8f82fe7d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_8f2aaccf.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_8ee124a2.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_8eb866a5.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_8c7c65f1.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_8c45abee.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_8a6043e2.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_89597025.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_88e9a2d0.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_8892e1f8.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_88361131.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_882001fd.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_8734add0.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_86bae4cd.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_86558dc7.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_85c00d92.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_85957e00.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_852ad242.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_810c0b73.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_80191fab.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_7f815376.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_7f74f481.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_7cbbcf8a.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_7b82dca2.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_7b344a33.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_7912c9b4.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_78076134.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_77f49ecb.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_76be95da.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_74046df9.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_734d0957.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_72d7797b.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_721bb635.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_71edfe93.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_71bc56d5.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_703c5e73.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_6d32b4e0.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_6cd38a1f.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_6ccf38cb.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_6c2d2a74.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_6acc3c57.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_6a81a9c9.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_68d9e0ac.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_67cb66ef.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_6489ec29.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_641a6ad8.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_639b4f70.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_62be3326.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_628cd0f7.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_60496ff9.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_601eea11.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_5f9958fa.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_5bc8e1d5.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_5b3f8707.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_58e03f5a.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_58784578.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_5831bc33.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_581ebcbf.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_57f45c89.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_563e6556.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_54c4271b.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_53d093cc.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_53279281.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_51dd7b9a.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_518c640c.png",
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
    "url": "assets/aistudio/image_50c22598.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_4e67f875.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_4d166cbf.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_4c1be669.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_49c48c5e.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_49808b76.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_493ecd0e.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_477202a3.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_468e666e.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_461b5862.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_43c3310d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_42c24738.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_4232b373.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_41f2df14.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_41b91673.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_3f5155e3.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_3c95c973.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_3a8976e5.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_394f7859.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_37e502e6.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_36cae5f4.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_360bd434.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_3598b321.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_349f3e47.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_34862204.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_342ba40c.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_33bf7227.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_33988066.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_2f72c7d0.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_2f4cf85d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_2e48b7db.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_2e1eb87f.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_2daaa700.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_2d60e031.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_2d010f6f.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_2c6340aa.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_2bad7c8e.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_291fe75c.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_290e9bd0.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_28bd1183.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_288cb278.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_27240382.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_26ca4c94.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_259fcd0a.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_23aadc07.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_232dfdf3.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_2233ad2d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_2203b25a.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_2200849b.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_208ab305.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_1f89c141.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_1e922b9f.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_1cd5a594.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_1cbf9887.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_1cb2c44b.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_17d5691e.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_17853707.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_1657391a.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_163d2203.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_16394b2b.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_1553a3a1.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_152e8e6a.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_14640ef5.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_13fbefc0.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_135dfcd6.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_13028c43.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_11969245.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_10f912f4.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_0f425904.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_0d1f71f7.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_0b8d0313.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_0a49520f.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_08c26289.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_08acbe02.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_08071bb9.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_0779f556.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_073b66dd.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_032cca2f.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_00fc8ab1.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_2026-12-28_215255_628cd0f7.png",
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
