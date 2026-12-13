const CACHE='cybernexus-shell-v6-orders';
const SHELL=['/','/index.html','/game.css','/typography.css','/app.js','/art.js','/studio-art.js','/assets/icon.svg','/assets/room-empty.webp','/assets/fonts/balhattan/Balhattan-Regular.otf','/assets/fonts/balhattan/Balhattan-Italic.otf','/manifest.webmanifest'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL))));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);if(url.origin!==self.location.origin||url.pathname.startsWith('/api/')||event.request.method!=='GET')return;
 event.respondWith(fetch(event.request).then(response=>{if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(event.request,copy)));}return response;}).catch(()=>caches.match(event.request).then(r=>r||(event.request.mode==='navigate'?caches.match('/index.html'):Response.error()))));
});
