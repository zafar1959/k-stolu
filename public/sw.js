const CACHE='kstolu-270f39b6841429';
const FILES=["./app.js", "./assets/blini.webp", "./assets/icon-192.png", "./assets/icon-512.png", "./assets/pasta.webp", "./assets/pel.webp", "./assets/shak.webp", "./cook.js", "./icons.js", "./index.html", "./manifest.webmanifest", "./model.js", "./products.js", "./recipes.js", "./storage.js", "./style.css", "./sync.js", "./ui.js"];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await cache.addAll(FILES.map(url=>new Request(url,{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('kstolu-')&&key!==CACHE)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/.netlify/'))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const local=await cache.match(req.mode==='navigate'?'./index.html':req);
  return local||fetch(req);
 })());
});
