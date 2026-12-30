const CACHE_NAME = "gain-tracker-pwa-v124-cache30";
const MEDIA_CACHE_NAME = "gain-exercise-media-v1";
const CATALOGUE = "./训练动作库/actions.json?v=20261227-anatomy";
// Cover unversioned CSS and module chunks as well as explicit module versions.
const GLASS_IMPORTS = [
  "./glass-docks.js?v=7",
  "./glass-press.js?v=6",
  "./glass-fields.js?v=5",
  "./glass-switch.js?v=4",
  "./glass-fields.css?v=2",
  "./glass-switch.css",
  "./vendor/moerat-0.1.0/index.js?v=4",
  "./vendor/moerat-0.1.0/chunks/capture-Fr0Csn8l.js",
  "./vendor/moerat-0.1.0/chunks/client-DSMyIeJ0.js",
  "./vendor/moerat-0.1.0/chunks/scene-BYbfRkw1.js",
  "./vendor/moerat-0.1.0/chunks/styles-GBgQeC-w.js",
];
const CORE_ASSETS = [
  "./index.html",
  "./apple-health.html",
  "./apple-health.html?v=13",
  "./training-plan.css?v=11",
  "./training-enhancements.css?v=14",
  "./exercise-media.css?v=5",
  "./plan-editor.css?v=14",
  "./training-app.css?v=29",
  "./training-glass.css?v=9",
  "./training-glass.js?v=12",
  ...GLASS_IMPORTS,
  "./index-liquid-glass-functional.html",
  "./vendor/fflate-0.8.2/fflate.js?v=1",
  "./training-cache.js?v=1",
  "./training-history.js?v=1",
  "./training-vault.js?v=5",
  "./training-cloud-transport.js?v=2",
  "./training-controls.js?v=2",
  "./vendor/supabase-js/supabase-2.120.1.js",
  "./training-feature-shell.js?v=33",
  "./training-workout.js?v=5",
  "./training-app.js?v=20261230-cache30",
  "./training-copies.js?v=2",
  "./training-inspection.js?v=20261230-cache30",
  "./coach-engine.js?v=11",
  "./apple-health.js?v=10",
  "./coach-runtime.js?v=14",
  "./coach-planner.js?v=20261227-street",
  "./coach-planner-ui.js?v=6",
  "./coach-panel.js?v=8",
  "./training-core.js?v=20261230-cache30",
  "./training-records.js?v=4",
  "./training-workout-ui.js?v=18",
  "./training-ui.js?v=40",
  "./exercise-media.js?v=20261227-anatomy",
  "./训练动作库/media-manifest.json?v=20261227-anatomy",
  "./training-template-io.js?v=1",
  "./plan-editor-ui.js?v=20261227-street",
  "./训练动作库/muscle-regions.json",
  CATALOGUE,
  "./manifest.webmanifest",
  "./icons/app-icon.svg"
];

const versioned = CORE_ASSETS.filter(asset => asset.includes("?v="));
const releaseNumber = name => Number(/^gain-tracker-pwa-v(\d+)(?:-|$)/.exec(name)?.[1]);
const earlierRelease = name => releaseNumber(name) < releaseNumber(CACHE_NAME);
const absolute = asset => new URL(asset, self.location.href).href;
let cacheFirst;

async function installShell(){
  const cache = await caches.open(CACHE_NAME);
  const missing = new Set(CORE_ASSETS);
  // Never consult the origin-wide cache for scripts. Reuse only an exact
  // version URL from a previous shell installed under this same directory.
  try{
    const names = (await caches.keys()).filter(earlierRelease);
    const previous = names.sort((a,b) => releaseNumber(b)-releaseNumber(a))[0];
    if(previous){
      await Promise.all(versioned.map(async asset => {
        if(!/\.(?:js|css|json)\?v=[^&]+$/.test(asset))return;
        const url = absolute(asset);
        try{
          const response = await caches.match(url,{cacheName:previous});
          if(response?.status !== 200 || response.redirected || response.url !== url)return;
          await cache.put(url,response);
          missing.delete(asset);
        }catch{ /* Retry this entry as part of the network installation. */ }
      }));
    }
  }catch{ /* A missing cache index must not block an otherwise clean install. */ }
  // A failed download leaves the previous worker active and usable offline.
  await cache.addAll([...missing]);
  await self.skipWaiting();
}

self.addEventListener("install", event => event.waitUntil(installShell()));

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const mediaCache = await caches.open(MEDIA_CACHE_NAME).catch(() => null);
      for(const name of await caches.keys()){
        // CacheStorage is shared by every project hosted on this origin.
        if(!earlierRelease(name)) continue;
        if(!mediaCache) continue;
        let preservePrevious = false;
        try {
        const previous = await caches.open(name);
        for(const request of await previous.keys()){
          if(!request.url.startsWith(absolute("./"))){preservePrevious=true;continue;}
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
  if(!response?.ok || response.status===206 || event.request.cache==="no-store")return;
  const copy=response.clone();
  const write=caches.open(CACHE_NAME)
    .then(cache=>cache.put(event.request,copy))
    .catch(()=>{}); // A full cache must not turn a network success into an error.
  event.waitUntil?.(write);
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  if (!url.href.startsWith(absolute("./"))) return;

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

  cacheFirst ??= new Set([...versioned, ...GLASS_IMPORTS].map(absolute));
  event.respondWith(
    (async () => {
      if(cacheFirst.has(url.href) && !["reload","no-store"].includes(event.request.cache)){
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
        // Legacy readers request the bare catalogue. Avoid precaching it twice.
        if(url.href === absolute(CATALOGUE).split("?")[0]){
          const catalogue = await matchAppAsset(absolute(CATALOGUE));
          if(catalogue) return catalogue;
        }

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
