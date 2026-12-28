// Change the version on every release: the whole app is cached together, so it opens with no reception.
const C='dgxxl-v4',FONTS='dgxxl-fonts';
const FILES=['./','sync.js','firebase-config.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('dgxxl-')&&x!==C&&x!==FONTS).map(x=>caches.delete(x)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET')return;
if(u.origin===location.origin)e.respondWith(caches.open(C).then(c=>c.match(r.mode==='navigate'?'./':r)).then(h=>h||fetch(r)));
else if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.host))e.respondWith(caches.open(FONTS).then(async c=>{const h=await c.match(r);if(h)return h;const n=await fetch(r);if(n.ok||n.type==='opaque')c.put(r,n.clone());return n}))});
