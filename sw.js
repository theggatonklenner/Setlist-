const C='dgxxl-v2';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(['./','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'])))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('dgxxl-')&&x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
// Cached copy first so it opens with no reception, refreshed in the background.
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
const key=e.request.mode==='navigate'?'./':e.request;
const net=fetch(e.request).then(async r=>{if(r.ok||r.type==='opaque'){const k=r.clone();await(await caches.open(C)).put(key,k)}return r});
e.waitUntil(net.catch(()=>{}));
e.respondWith(caches.open(C).then(c=>c.match(key)).then(h=>h||net))});
