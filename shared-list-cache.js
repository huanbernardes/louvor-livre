const sharedListCache=new Map();
const sharedListStoreKey='louvor.shared-list.v1.';
function invalidateSharedLists(){sharedListCache.clear()}
function storedSharedList(route){
 try{
  const raw=localStorage.getItem(sharedListStoreKey+route);
  return raw?JSON.parse(raw):null;
 }catch{return null}
}
function storeSharedList(route,value){
 try{localStorage.setItem(sharedListStoreKey+route,JSON.stringify(value))}catch{}
}
async function sharedList(route,{fresh=false}={}){
 if(!['/church/home','/open-plans'].includes(route))return cultRead(route);
 const cached=sharedListCache.get(route);
 if(cached&&cached.expires>Date.now())return structuredClone(await cached.promise);
 const stored=storedSharedList(route);
 const entry={expires:Date.now()+120000,promise:cultRead(route)};
 sharedListCache.set(route,entry);
 entry.promise.then(value=>storeSharedList(route,value)).catch(()=>{
  if(sharedListCache.get(route)===entry)sharedListCache.delete(route);
 });
 if(stored&&!fresh){
  // Stale-while-revalidate: entrega a cópia na hora, rede atualiza atrás.
  return structuredClone(stored);
 }
 try{return structuredClone(await entry.promise)}
 catch(error){
  if(sharedListCache.get(route)===entry)sharedListCache.delete(route);
  // Leitura com `fresh` só usa a cópia guardada como fallback real de falha,
  // identificada para a tela não exibi-la como dado atual.
  if(fresh&&stored)return {...structuredClone(stored),offline:true,stale:true};
  throw error;
 }
}
function prefetchSharedLists(){
 const run=()=>{sharedList('/church/home').catch(()=>{});sharedList('/open-plans').catch(()=>{})};
 if('requestIdleCallback'in window)requestIdleCallback(run,{timeout:2500});
 else setTimeout(run,1200);
}
if(typeof document!=='undefined'){
 if(document.readyState==='complete')prefetchSharedLists();
 else addEventListener('load',prefetchSharedLists,{once:true});
}
window.addEventListener('louvor-plan-synced',invalidateSharedLists);
window.addEventListener('louvor-shared-updated',invalidateSharedLists);
