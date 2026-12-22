const sharedListCache=new Map();
function invalidateSharedLists(){sharedListCache.clear()}
async function sharedList(route){
 if(!['/church/home','/open-plans'].includes(route))return cultRead(route);
 const cached=sharedListCache.get(route);if(cached&&cached.expires>Date.now())return structuredClone(await cached.promise);
 const entry={expires:Date.now()+30000,promise:cultRead(route)};sharedListCache.set(route,entry);
 try{return structuredClone(await entry.promise)}catch(error){if(sharedListCache.get(route)===entry)sharedListCache.delete(route);throw error}
}
window.addEventListener('louvor-plan-synced',invalidateSharedLists);
window.addEventListener('louvor-shared-updated',invalidateSharedLists);
