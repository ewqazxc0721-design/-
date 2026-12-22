const CACHE_NAME = "gain-tracker-pwa-v108-glass-frames";
const MEDIA_CACHE_NAME = "gain-exercise-media-v1";
const CORE_ASSETS = [
  "./index.html",
  "./apple-health.html",
  "./apple-health.html?v=9",
  "./training-plan.css?v=6",
  "./training-enhancements.css?v=12",
  "./exercise-media.css?v=5",
  "./plan-editor.css?v=12",
  "./training-app.css?v=21",
  "./training-glass.css?v=3",
  "./training-glass.js?v=3",
  "./glass-docks.js?v=2",
  "./glass-press.js?v=2",
  "./glass-fields.js?v=2",
  "./glass-switch.js?v=2",
  "./glass-fields.css",
  "./glass-switch.css",
  "./vendor/moerat-0.1.0/index.js?v=2",
  "./vendor/moerat-0.1.0/chunks/capture-BTDr_pyG.js",
  "./vendor/moerat-0.1.0/chunks/client-Cg-XbVQU.js",
  "./vendor/moerat-0.1.0/chunks/scene-BTSgEgUQ.js",
  "./vendor/moerat-0.1.0/chunks/styles-GBgQeC-w.js",
  "./index-liquid-glass-functional.html",
  "./training-vault.js?v=2",
  "./training-cloud-transport.js?v=1",
  "./training-controls.js?v=1",
  "./vendor/supabase-js/supabase-2.120.1.js",
  "./training-feature-shell.js?v=28",
  "./training-workout.js?v=5",
  "./training-app.js?v=73",
  "./training-copies.js?v=1",
  "./training-inspection.js?v=7",
  "./coach-engine.js?v=10",
  "./apple-health.js?v=10",
  "./coach-runtime.js?v=13",
  "./coach-planner.js?v=2",
  "./coach-planner-ui.js?v=5",
  "./coach-panel.js?v=8",
  "./training-core.js?v=20261220-review",
  "./training-records.js?v=3",
  "./training-workout-ui.js?v=15",
  "./training-ui.js?v=36",
  "./exercise-media.js?v=5",
  "./训练动作库/media-manifest.json?v=20261219-ai2",
  "./training-template-io.js?v=1",
  "./plan-editor-ui.js?v=18",
  "./训练动作库/muscle-regions.json",
  "./训练动作库/actions.json",
  "./manifest.webmanifest",
  "./icons/app-icon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const mediaCache = await caches.open(MEDIA_CACHE_NAME).catch(() => null);
      for(const name of await caches.keys()){
        // CacheStorage is shared by every project hosted on this origin.
        if(name === CACHE_NAME || !/^gain-tracker-pwa-v\d+(?:-|$)/.test(name)) continue;
        if(!mediaCache) continue;
        let preservePrevious = false;
        try {
        const previous = await caches.open(name);
        for(const request of await previous.keys()){
          if(!new URL(request.url).pathname.includes('/gifs/')) continue;
          if(await mediaCache.match(request)) continue;
          const response = await previous.match(request);
          if(response?.ok){try{await mediaCache.put(request,response);}catch(error){preservePrevious=true;}}
        }
        if(!preservePrevious) await caches.delete(name);
        } catch(error) { /* Retain a cache that could not be inspected; optional media migration must not block activation. */ }
      }
      await self.registration?.navigationPreload?.enable().catch(() => {});
      await self.clients.claim();
    })()
  );
});

// A retained animation cache may still contain older HTML and scripts.
// Only the current shell may satisfy an offline page load.
async function matchAppAsset(request){
  try{return await caches.match(request,{cacheName:CACHE_NAME});}
  catch{return undefined;}
}

function rememberAppAsset(event,response){
  if(!response?.ok || response.status===206)return;
  const copy=response.clone();
  const write=caches.open(CACHE_NAME)
    .then(cache=>cache.put(event.request,copy))
    .catch(()=>{}); // A full cache must not turn a network success into an error.
  event.waitUntil?.(write);
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Never retain OAuth codes or route a read-only check into the main app.
  if(url.pathname.endsWith("/cloud-check.html")||url.pathname.endsWith("/cloud-check.js")||
      ["code","error","error_code"].some(name=>url.searchParams.has(name)))return;
  // An offline MCP connection must never fall back to the auto-syncing app.
  if (/\/(?:TrainingHealth\.(?:shortcut|zip)|mcp\.html)$/.test(url.pathname)) return;

  if(url.pathname.includes('/gifs/')){
    event.respondWith((async () => {
      const cache = await caches.open(MEDIA_CACHE_NAME).catch(() => null);
      const cached = (cache && await cache.match(event.request)) || await caches.match(event.request).catch(() => null);
      if(cached) return cached;
      try{
        const response = await fetch(event.request);
        if(response.ok&&cache){try{await cache.put(event.request,response.clone());}catch(error){/* Cache quota must not prevent viewing a downloaded image. */}}
        return response;
      }catch(error){
        return new Response('动图尚未缓存，请联网后重试。',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
      }
    })());
    return;
  }

  if (event.request.destination === "image") {
    event.respondWith(
      matchAppAsset(event.request).then((cached) => {
        const networkUpdate = fetch(event.request)
          .then((response) => {
            rememberAppAsset(event,response);
            return response;
          })
          .catch(() => null);

        if(cached)event.waitUntil?.(networkUpdate);
        return cached || networkUpdate.then((response) => {
          if (response) return response;
          return new Response("离线中，且该图片尚未缓存。", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" }
          });
        });
      })
    );
    return;
  }

  // Only this release's explicitly versioned scripts and styles are cache-first.
  const versionedAsset = url.search && CORE_ASSETS.some(asset =>
    asset.includes("?") && new URL(asset, self.location.href).href === url.href
  );
  event.respondWith(
    (async () => {
      if(versionedAsset){
        const cached = await matchAppAsset(event.request);
        if(cached) return cached;
      }
      const preload=event.request.mode==="navigate" && await event.preloadResponse?.catch(()=>null);
      const response=preload||await fetch(event.request);
      rememberAppAsset(event,response);
      return response;
    })()
      .catch(async () => {
        const cached = await matchAppAsset(event.request);
        if (cached) return cached;

        if (event.request.mode === "navigate") {
          const fallback = await matchAppAsset("./index.html");
          if (fallback) return fallback;
        }

        return new Response("离线中，且该资源尚未缓存。", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      })
  );
});
