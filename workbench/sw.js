/* Service Worker：网络优先，联网时总拿最新版，断网时用缓存兜底 */
const CACHE = 'anlan-v2';
const ASSETS = ['index.html','style.css','app.js','manifest.json','icon-192.png','icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(()=>self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch', e => {
  if(e.request.method!=='GET') return;
  e.respondWith(
    fetch(e.request).then(res=>{
      if(res && res.ok){ const c=res.clone(); caches.open(CACHE).then(ca=>ca.put(e.request,c)); }
      return res;
    }).catch(()=>caches.match(e.request).then(r=>r||caches.match('index.html')))
  );
});
