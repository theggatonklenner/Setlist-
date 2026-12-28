// Change the version on every release: the whole app is cached together, so it opens with no reception.
const C='dgxxl-v8',FONTS='dgxxl-fonts2';
const FILES=['./','style.css','fonts/bc600.woff2','fonts/b400.woff2','fonts/b500.woff2','fonts/b600.woff2','app.js','sets.js','sync.js','firebase-config.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('dgxxl-')&&x!==C&&x!==FONTS).map(x=>caches.delete(x)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET')return;
if(u.origin===location.origin)e.respondWith(caches.open(C).then(c=>c.match(r.mode==='navigate'&&u.pathname.endsWith('/')?'./':r)).then(h=>h||fetch(r)));
else if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.host))e.respondWith(caches.open(FONTS).then(async c=>{const h=await c.match(r);if(h)return h;const n=await fetch(r);if(n.ok||n.type==='opaque')c.put(r,n.clone());return n}))});
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch{}e.waitUntil(self.registration.showNotification(d.title||'DG XXL',{body:d.body||'',tag:d.tag,icon:'icon-192.png',data:{tab:d.tab==='crew'?'crew':'plan'}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const u=new URL('./#'+e.notification.data.tab,location.href).href;e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(async l=>{if(l[0]){await l[0].focus();return l[0].navigate(u)}return clients.openWindow(u)}))});
