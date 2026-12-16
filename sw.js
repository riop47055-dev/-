const CACHE='cybernexus-shell-v14-difficulty';
const SHELL=['/','/index.html','/game.css?v=14','/typography.css','/app.js?v=14','/difficulty.js?v=14','/motion-game.js?v=14','/motion-view.js?v=14','/cafe-game.js?v=14','/world-engine.js?v=14','/world-view.js?v=14','/world-editor.js?v=14','/art.js?v=14','/studio-art.js','/assets/icon.svg','/assets/room-empty.webp','/assets/fonts/balhattan/Balhattan-Regular.otf','/assets/fonts/balhattan/Balhattan-Italic.otf','/manifest.webmanifest'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL))));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);if(url.origin!==self.location.origin||url.pathname.startsWith('/api/')||event.request.method!=='GET')return;
 event.respondWith(fetch(event.request).then(response=>{if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(event.request,copy)));}return response;}).catch(()=>caches.match(event.request).then(r=>r||(event.request.mode==='navigate'?caches.match('/index.html'):Response.error()))));
});
