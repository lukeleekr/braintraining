const prefix='mind-arcade-shell-'+new URL(self.registration.scope).pathname+'-';
const name=prefix+'v1';
const urls=['./','./index.html','./style.css','./deck.js','./app.js','./manifest.webmanifest','./assets/drawer.webp','./assets/paperclip.webp','./assets/icon-180.png','./assets/icon-192.png','./assets/icon-512.png'];
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(name).then(cache=>cache.addAll(urls)));
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const names=await caches.keys();
  await Promise.all(names.filter(n=>n.startsWith(prefix)&&n!==name).map(n=>caches.delete(n)));
  await self.clients.claim();
 })());
});
const allowed=new Set(urls.map(u=>new URL(u,self.registration.scope).href));
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||!request.url.startsWith(self.registration.scope))return;
 if(request.mode==='navigate'){
  event.respondWith(caches.open(name).then(async c=>await c.match(new URL('./index.html',self.registration.scope).href)||fetch(request)));
 }else if(allowed.has(request.url)){
  event.respondWith(caches.open(name).then(async c=>await c.match(request)||fetch(request)));
 }
});
