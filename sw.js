const CACHE="spouse-speak-v6.0.0";
const ASSETS=["./","./index.html","./styles.css?v=0.6.0","./manifest.webmanifest","./src/app.js?v=0.6.0","./src/translator.js?v=0.6.0","./src/backend.js?v=0.6.0","./src/live.js?v=0.6.0","./assets/couple.webp","./icons/icon.svg","./icons/icon-192.png","./icons/icon-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("spouse-speak-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
 const url=new URL(e.request.url);
 if(e.request.method!=="GET"||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
 if(e.request.mode==="navigate"){e.respondWith(fetch(e.request).catch(()=>caches.match("./index.html")));return;}
 if(!ASSETS.some(a=>new URL(a,self.registration.scope).href===url.href))return;
 e.respondWith(caches.open(CACHE).then(async c=>await c.match(e.request)||fetch(e.request)));
});
