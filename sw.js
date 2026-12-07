const prefix='mind-arcade-shell-'+new URL(self.registration.scope).pathname+'-';
const name=prefix+'d14ba0f7a502f26b';
const urls=['./','./index.html','./style.css','./deck.js','./arcade.js','./assets/cards.webp','./assets/scene.webp','./assets/digits.webp','./assets/vault.webp','./assets/rotate.webp','./assets/fusion.webp','./app.js','./storage.js','./updates.js','./update/index.html','./update/app.js','./update/style.css','./manifest.webmanifest','./assets/drawer.webp','./assets/paperclip.webp','./assets/icon-180.png','./assets/icon-192.png','./assets/icon-512.png'];
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(name).then(cache=>cache.addAll(urls.map(u=>new Request(new URL(u,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const names=await caches.keys();
  await Promise.all(names.filter(n=>n.startsWith(prefix)&&n!==name).map(n=>caches.delete(n)));
  await self.clients.claim();
 })());
});
self.addEventListener('message',event=>{
 if(event.data?.type!=='mind-arcade-build')return;
 // Older game pages reload on any new fingerprint, even after a failed save.
 // Their dedicated recovery page can still verify the build and return home.
 const path=event.source?.url && new URL(event.source.url).pathname;
 const canReport=event.data.protocol===2||path===repairPath||path===repairPath+'index.html';
 event.ports[0]?.postMessage({build:canReport?name.slice(prefix.length):null});
});
const root=new URL(self.registration.scope);
const homePaths=new Set([root.pathname,new URL('index.html',root).pathname]);
const repairPath=new URL('update/',root).pathname;
const allowed=new Set(urls.map(u=>new URL(u,self.registration.scope).href));
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||!request.url.startsWith(self.registration.scope))return;
 if(request.mode==='navigate'){
  const path=new URL(request.url).pathname;
  if(homePaths.has(path)){
   event.respondWith(caches.open(name).then(async c=>await c.match(new URL('index.html',root).href)||fetch(request)));
  }else if(path===repairPath||path===repairPath+'index.html'){
   event.respondWith(caches.open(name).then(async c=>await c.match(new URL('update/index.html',root).href)||fetch(request)));
  }
 }else if(allowed.has(request.url)){
  event.respondWith(caches.open(name).then(async c=>await c.match(request)||fetch(request)));
 }
});
