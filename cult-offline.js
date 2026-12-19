// Anonymous snapshots are separate from account downloads and the local library.
const cultOffline={
 async database(){return new Promise((resolve,reject)=>{const request=indexedDB.open('louvor-cult-offline',5);request.onupgradeneeded=()=>{for(const name of ['plans','changes','archive','heads','drafts','catalog','songDrafts','printSources'])if(!request.result.objectStoreNames.contains(name))request.result.createObjectStore(name,{keyPath:'id'})};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})},
 async transaction(mode,work,signal){
  if(signal?.aborted)throw new DOMException('Preparação cancelada.','AbortError');
  const db=await this.database();try{return await new Promise((resolve,reject)=>{
   const tx=db.transaction('plans',mode),abort=()=>{try{tx.abort()}catch{}},request=work(tx.objectStore('plans'));
   signal?.addEventListener('abort',abort,{once:true});
   tx.oncomplete=()=>{signal?.removeEventListener('abort',abort);resolve(request?.result)};
   tx.onabort=()=>{signal?.removeEventListener('abort',abort);reject(signal?.aborted?new DOMException('Preparação cancelada.','AbortError'):tx.error||Error('Não foi possível guardar o repertório offline.'))};tx.onerror=()=>{};
   if(signal?.aborted)abort();
  })}finally{db.close()}
 },
 all(){return this.transaction('readonly',store=>store.getAll())},
 save(bundle,signal){return this.transaction('readwrite',store=>store.put(bundle),signal)},
 clear(){return this.transaction('readwrite',store=>store.clear())},
 async lookup(route,planId){const result=await this.rawLookup(route,planId);if(result&&typeof cultSync!=='undefined')result.data=await cultSync.overlay(route,result.data);return result;},
 async rawLookup(route,planId){
  if(typeof cultSongSync!=='undefined'){const local=await cultSongSync.lookup(route,planId);if(local)return local;}
  if(typeof cultPlanSync!=='undefined'){const local=await cultPlanSync.lookup(route,planId);if(local)return local;}
  const bundles=(await this.all()).sort((a,b)=>b.savedAt-a.savedAt),parts=route.split('/'),kind=parts[1],id=parts[2];if(!bundles.length)return null;
  if(kind==='open-plans'){
   const selected=id?bundles.find(b=>b.id===id):null;if(id&&!selected)return null;
   const plans=(selected?[selected]:bundles).map(b=>b.plan),songs=cultLatestSongs(selected?[selected]:bundles);
   return {data:id?{plan:selected.plan,songs}:{plans,songs},savedAt:selected?.savedAt||bundles[0]?.savedAt};
  }
  if(kind!=='church'||id!=='home')return null;
  const action=parts[3],songId=parts[4],scope=planId?bundles.filter(b=>b.id===planId):bundles;
  if(!action){const songs=cultLatestSongs(scope).map(s=>({...s,kind:s.materials.chart.ready?'chart':'media'}));return bundles.length?{data:{title:'Repertórios offline',uploads:false,songs},savedAt:bundles[0].savedAt}:null;}
  const bundle=scope.find(b=>b.songs.some(s=>s.id===songId)),song=bundle?.songs.find(s=>s.id===songId);if(!song)return null;
  if(action==='song')return {data:song.reader,savedAt:bundle.savedAt};
  if(action==='studio')return {data:song.studio,savedAt:bundle.savedAt};
  return null;
 },
 async prepare(plan,manifests,signal){
  const abort=()=>{if(signal.aborted)throw new DOMException('Preparação cancelada.','AbortError');};
  await offlineEnsureShell();abort();const songs=[];
  for(const id of new Set(plan.items.map(item=>item.songId))){
   const reader=await cultOnline('/church/home/song/'+encodeURIComponent(id),signal),studio=await cultOnline('/church/home/studio/'+encodeURIComponent(id),signal);abort();
   if(cultManifestSignature(studio)!==cultManifestSignature(manifests.get(id)))throw Error('Os ajustes ou arquivos mudaram durante a preparação. Prepare novamente para guardar a versão atual.');
   if(reader.target!==studio.song.target||reader.capo!==studio.song.capo)throw Error('O tom ou capo mudou durante a preparação. Prepare novamente.');
   for(const record of studio.records)if(!await cultAudioCache.read(record))throw Error('Uma faixa saiu do aparelho. Prepare os áudios novamente.');
   const ids=new Set(plan.items.map(item=>item.songId));studio.songs=studio.songs.filter(song=>ids.has(song.id));
   songs.push({id,reader,studio});
  }
  const fresh=await cultOnline('/open-plans/'+encodeURIComponent(plan.id),signal);abort();
  if(JSON.stringify(plan)!==JSON.stringify(fresh.plan))throw Error('O repertório mudou. Atualize a página e prepare novamente.');
  const choices=fresh.songs.filter(s=>songs.some(song=>song.id===s.id)),bundle={id:plan.id,plan,choices,songs,savedAt:Date.now()};
  await this.save(bundle,signal);return bundle;
 }
};
async function cultOnline(route,signal){
 const response=await fetch('/api/band'+route,{credentials:'omit',cache:'no-store',signal});
 if(!response.ok){const data=await response.json().catch(()=>({}));throw Object.assign(Error(data.error||'Não foi possível consultar o repertório.'),{status:response.status})}
 return response.json();
}
async function cultRead(route,{planId,signal}={}){
 if(typeof cultSongSync!=='undefined'){const local=await cultSongSync.pendingRead(route,planId);if(local)return local;}
 if(typeof cultPlanSync!=='undefined'){const local=await cultPlanSync.pendingRead(route);if(local)return local;}
 try{if(navigator.onLine===false)throw new TypeError('Sem conexão');const data=await cultOnline(route,signal);if(typeof cultSongSync!=='undefined')await cultSongSync.remember(route,data).catch(()=>{});if(typeof cultPlanSync!=='undefined'&&route.startsWith('/open-plans'))await cultPlanSync.remember(data).catch(()=>{});return {data:typeof cultSync!=='undefined'?await cultSync.overlay(route,data):data,offline:false};}
 catch(error){
  if(error.name==='AbortError'||error.status&&error.status<500)throw error;
  const cached=await cultOffline.lookup(route,planId).catch(()=>null);
  if(!cached)throw Error('Sem conexão e sem cópia preparada deste repertório no aparelho. Prepare com internet primeiro.');
  return {...cached,data:typeof cultSync!=='undefined'?await cultSync.overlay(route,cached.data):cached.data,offline:true};
 }
}
function cultOfflineBanner(owner,savedAt){
 const banner=node('p','Cópia offline preparada em '+new Date(savedAt).toLocaleString('pt-BR')+'. Tons, capos e mixagens da preparação. Seus ajustes ficam salvos neste aparelho e serão sincronizados quando a conexão voltar e o Louvor estiver aberto.','offlineBanner');banner.setAttribute('role','status');owner.prepend(banner);
}

const cultManifestSignature=data=>JSON.stringify({song:data?.song,records:data?.records,guideValid:data?.guideValid});

function cultLatestSongs(bundles){const songs=new Map();for(const bundle of bundles)for(const song of bundle.choices)if(!songs.has(song.id))songs.set(song.id,song);return [...songs.values()];}
