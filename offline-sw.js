const shellCache='louvor-shell-LOUVOR_SW_VERSION_PLACEHOLDER';
self.addEventListener('install',event=>event.waitUntil((async()=>{await (await caches.open(shellCache)).addAll(['/','/manifest.webmanifest','/icon-192.png','/icon-512.png','/apple-touch-icon.png']);await self.skipWaiting()})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('louvor-shell-')&&key!==shellCache)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 // This worker caches only the shell. Explicit cult preparation separately retains
 // approved public audio; private API responses are never cached here.
 if(event.request.mode!=='navigate'||url.origin!==self.location.origin||!/^\/(?:[a-z0-9-]+\/[a-z0-9-]+)?$/.test(url.pathname)||event.request.method!=='GET')return;
 event.respondWith((async()=>{try{const response=await fetch(event.request);if(response.ok)await (await caches.open(shellCache)).put('/',response.clone());return response}catch(error){const response=await (await caches.open(shellCache)).match('/');if(response)return response;throw error}})());
});
