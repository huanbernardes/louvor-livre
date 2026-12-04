const shellCache='louvor-shell-LOUVOR_SW_VERSION_PLACEHOLDER';
self.addEventListener('install',event=>event.waitUntil(caches.open(shellCache).then(cache=>cache.add('/'))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('louvor-shell-')&&key!==shellCache)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 // Only the public application shell is cached here. Private APIs/audio stay outside Cache Storage.
 if(event.request.mode!=='navigate'||url.origin!==self.location.origin||url.pathname!=='/'||event.request.method!=='GET')return;
 event.respondWith((async()=>{try{const response=await fetch(event.request);if(response.ok)await (await caches.open(shellCache)).put('/',response.clone());return response}catch(error){const response=await (await caches.open(shellCache)).match('/');if(response)return response;throw error}})());
});
