/* SISTEMA — service worker
   Estrategia "network-first": si hay internet, sirve siempre la última
   versión y la guarda en cache; sin internet, cae al cache (offline).
   Esto evita quedarse pegado en una versión vieja tras un redeploy. */
const CACHE = 'sistema-v8';
const ASSETS = [
  './','./index.html','./app.js','./manifest.json',
  './icons/icon-192.png','./icons/icon-512.png','./icons/icon-maskable-512.png'
];

self.addEventListener('install', e=>{
  e.waitUntil(caches.open(CACHE).then(c=> c.addAll(ASSETS)).then(()=> self.skipWaiting()));
});
self.addEventListener('activate', e=>{
  e.waitUntil(caches.keys().then(keys=>
    Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))
  ).then(()=> self.clients.claim()));
});
self.addEventListener('fetch', e=>{
  const req = e.request;
  if(req.method!=='GET') return;
  e.respondWith(
    fetch(req).then(res=>{
      if(res && res.status===200 && req.url.startsWith(self.location.origin)){
        const copy = res.clone();
        caches.open(CACHE).then(c=> c.put(req, copy));
      }
      return res;
    }).catch(()=> caches.match(req).then(c=> c || caches.match('./index.html')))
  );
});
