const setlistStore=(()=>{
 const legacy='louvor.repertorio.publico.v1.',base='louvor.setlists.account.v1.',claim='louvor.setlists.imported.v1.',runs=new Map();let state='idle',lastError='',connectedId='';
 const movePrefix='louvor.setlist-moves.v1.',cacheKey='louvor.setlist-account.v1';
 let offlineOwner='',shellRequested=false;
 const account=()=>localStorage.getItem('louvor.offline.logoutPending')?'':bandSession?.user.id||offlineOwner;
 function clearOfflineAccount(){offlineOwner='';try{localStorage.removeItem(cacheKey)}catch{}}
 function restoreOfflineAccount(){
  if(localStorage.getItem('louvor.offline.logoutPending'))return false;
  const owner=localStorage.getItem(cacheKey);
  if(!owner||!entries(owner).length)return false;
  offlineOwner=owner;
  return true;
 }
 const prefix=id=>id?base+id+'.':legacy;
 const current=id=>account()===id;
 const parse=value=>{try{return value?JSON.parse(value):null}catch{return null}};
 const record=(id,owner=account())=>parse(localStorage.getItem(prefix(owner)+id));
 function entries(owner=account()){const result=[];for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key?.startsWith(prefix(owner))){const value=parse(localStorage.getItem(key));if(value)result.push(value)}}return result}
 function queuedMoves(owner=account()){return owner?parse(localStorage.getItem(movePrefix+owner))||[]:[]}
 function storeMoves(owner,moves){
  if(moves.length)localStorage.setItem(movePrefix+owner,JSON.stringify(moves));
  else localStorage.removeItem(movePrefix+owner);
 }
 function projectedFolders(owner){
  const folders=new Map(entries(owner).filter(value=>owner||!localStorage.getItem(claim+value.id))
   .map(value=>owner?value.folder:value).filter(Boolean).map(folder=>[folder.id,folder]));
  for(const move of queuedMoves(owner)){
   if(move.error)break;
   try{
    const changed=moveSetlistSong(folders.get(move.fromId),folders.get(move.toId),move.songId);
    for(const folder of changed)folders.set(folder.id,folder);
   }catch{}
  }
  return folders;
 }
 function list(owner=account()){return [...projectedFolders(owner).values()].sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'))}
 function read(id){return projectedFolders(account()).get(id)||null}
 function guardPendingMove(owner,id){
  if(queuedMoves(owner).some(move=>!move.error&&(move.fromId===id||move.toId===id))){
   throw Error('Esta pasta tem uma transferência aguardando sincronização.');
  }
 }
 function notify(data=false){if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent('louvor-setlists-changed',{detail:{data}}))}
 function putRecord(owner,value){localStorage.setItem(prefix(owner)+value.folder.id,JSON.stringify(value))}
 function message(){const moves=queuedMoves();if(moves.some(move=>move.error))return 'Uma transferência precisa de revisão. Confira a mensagem abaixo.';if(moves.length)return navigator.onLine===false?'Transferência guardada neste aparelho. Será sincronizada ao reconectar.':'Transferência aguardando confirmação da conta.';if(!account())return 'Neste aparelho · entre na Conta para sincronizar suas pastas.';const records=entries(),conflicts=records.filter(r=>r.conflict),dirty=records.filter(r=>r.dirty);if(conflicts.length)return conflicts.length+' pasta(s) com edições em dois aparelhos. Nenhuma versão foi substituída.';if(state==='syncing')return 'Sincronizando pastas com sua conta…';if(lastError)return lastError+' Suas edições continuam guardadas neste aparelho.';if(typeof navigator!=='undefined'&&navigator.onLine===false&&!dirty.length)return 'Sem conexão · exibindo as pastas guardadas neste aparelho.';if(!dirty.length&&connectedId!==account())return 'Carregando pastas da conta…';return dirty.length?dirty.length+' pasta(s) aguardando conexão para sincronizar.':'Pastas salvas na sua conta · disponíveis nos seus aparelhos.'}
 async function request(owner,route,options={}){const response=await fetch('/api/band/setlists'+route+(route.includes('?')?'&':'?')+'accountId='+encodeURIComponent(owner),{credentials:'same-origin',cache:'no-store',...options,headers:{'content-type':'application/json',...options.headers},body:options.body?JSON.stringify(options.body):undefined});const data=await response.json();if(!response.ok)throw Object.assign(Error(data.error||'Não foi possível sincronizar as setlists.'),{status:response.status,conflict:data.conflict,revision:data.revision,retry:data.retry});if(data.ownerId!==owner)throw Error('A conta mudou. Entre novamente antes de sincronizar.');return data}
 async function localWrite(owner,folder){guardPendingMove(owner,folder.id);const value=cleanAccountFolder(folder);if(!current(owner))throw Error('A conta mudou. Reabra a pasta antes de salvar.');if(owner){const prior=record(value.id,owner);putRecord(owner,{folder:value,revision:prior?.revision||0,dirty:true,writeId:crypto.randomUUID(),...(prior?.conflict?{conflict:prior.conflict}:{}),...(prior?.inflightWriteId?{inflightWriteId:prior.inflightWriteId}:{})})}else localStorage.setItem(legacy+value.id,JSON.stringify(value));notify(true)}
 async function save(folder){const owner=account();await localWrite(owner,folder);if(owner)void sync();return folder}
 async function saveMany(folders){const owner=account(),values=folders.map(cleanAccountFolder);for(const folder of values)guardPendingMove(owner,folder.id);validateAccountFolders([...list(owner).filter(f=>!values.some(v=>v.id===f.id)),...values]);const previous=new Map(values.map(folder=>[prefix(owner)+folder.id,localStorage.getItem(prefix(owner)+folder.id)]));try{for(const folder of values){if(!current(owner))throw Error('A conta mudou.');if(owner){const prior=record(folder.id,owner);putRecord(owner,{folder,revision:prior?.revision||0,dirty:true,writeId:crypto.randomUUID()})}else localStorage.setItem(legacy+folder.id,JSON.stringify(folder))}}catch(error){for(const key of previous.keys())localStorage.removeItem(key);for(const [key,value] of previous)if(value!==null)localStorage.setItem(key,value);throw error}notify(true);if(owner)void sync()}
 async function change(id,fn){const owner=account(),run=async()=>{if(!current(owner))throw Error('A conta mudou. Reabra a pasta.');const value=read(id);if(!value)throw Error('Setlist indisponível nesta conta.');fn(value);await localWrite(owner,value)};if(navigator.locks)await navigator.locks.request(prefix(owner)+id,run);else await run();if(owner)void sync()}
 function ordered(records){const pending=[...records],result=[],ids=new Set(records.map(r=>r.folder.id));while(pending.length){const index=pending.findIndex(r=>!r.folder.parentId||!ids.has(r.folder.parentId)||result.some(p=>p.folder.id===r.folder.parentId));if(index<0)throw Error('Há uma hierarquia de pastas inválida.');result.push(pending.splice(index,1)[0])}return result}
 async function importLegacy(owner){
  const available=entries('').filter(folder=>!localStorage.getItem(claim+folder.id)),mapping=new Map();if(!available.length)return;
  for(const folder of available){const existing=record(folder.id,owner),clean=cleanAccountFolder(folder);mapping.set(folder.id,existing&&JSON.stringify(existing.folder)!==JSON.stringify(clean)?crypto.randomUUID():folder.id)}
  for(const value of ordered(available.map(folder=>({folder})))){if(!current(owner))return;const source=value.folder,id=mapping.get(source.id),existing=record(id,owner);if(!existing){const folder={...source,id,parentId:source.parentId?(mapping.get(source.parentId)||(parse(localStorage.getItem(claim+source.parentId))?.owner===owner?parse(localStorage.getItem(claim+source.parentId)).id:source.parentId)):null,...(id!==source.id?{title:(source.title+' (deste aparelho)').slice(0,150)}:{})};await localWrite(owner,folder)}localStorage.setItem(claim+source.id,JSON.stringify({owner,id}))}
 }
 async function hydrate(owner,sent,cache){const folder=structuredClone(sent.folder);for(let offset=0;offset<folder.songs.length;offset+=4){await Promise.all(folder.songs.slice(offset,offset+4).map(async song=>{if(song.snapshot)return;const key=(song.route||'')+'|'+song.id;try{if(!cache.has(key))cache.set(key,loadSetlistSnapshot(song));song.snapshot=structuredClone(await cache.get(key))}catch{}}));if(!current(owner))return null}return cleanAccountFolder(folder)}
 async function pull(owner){const remote=await request(owner,'');if(!current(owner))return;try{localStorage.setItem(cacheKey,owner)}catch{}let changed=false;for(const value of remote.folders){const local=record(value.folder.id,owner);if(!local||!local.dirty){if(!local||local.revision!==value.revision){putRecord(owner,{...value,dirty:false});changed=true}}else if(local.inflightWriteId&&local.inflightWriteId===value.lastWriteId){putRecord(owner,local.writeId===value.lastWriteId?{...value,dirty:false}:{...local,revision:value.revision,inflightWriteId:null});changed=true}else if(JSON.stringify(cleanAccountFolder(local.folder))===JSON.stringify(value.folder)){putRecord(owner,{...value,dirty:false});changed=true}else if(local.revision!==value.revision){putRecord(owner,{...local,conflict:value.revision});changed=true}}if(changed)notify(true)}
 function sync(){const owner=account();if(!owner||typeof navigator!=='undefined'&&navigator.onLine===false)return Promise.resolve();if(runs.has(owner))return runs.get(owner);
  const run=async()=>{const snapshots=new Map();state='syncing';lastError='';notify();try{
   await pull(owner);if(!current(owner))return;await importLegacy(owner);if(!current(owner))return;
   let passes=0;
   while(current(owner)&&passes++<12){const pending=ordered(entries(owner).filter(value=>value.dirty&&!value.conflict));if(!pending.length)break;let progressed=false;
    for(const sent of pending){if(!current(owner))return;const folder=await hydrate(owner,sent,snapshots);if(!folder)return;try{
     const before=record(folder.id,owner);if(before)putRecord(owner,{...before,inflightWriteId:sent.writeId,...(before.writeId===sent.writeId?{folder}:{})});
     const accepted=await request(owner,'/'+encodeURIComponent(folder.id),{method:'PUT',body:{accountId:owner,expectedRevision:sent.revision,writeId:sent.writeId,folder}});if(!current(owner))return;
     const latest=record(folder.id,owner);if(!latest)continue;putRecord(owner,latest.writeId===sent.writeId?{folder:accepted.folder,revision:accepted.revision,dirty:false}:{...latest,revision:accepted.revision,inflightWriteId:null});progressed=true;notify(true);
    }catch(error){if(!current(owner))return;if(error.conflict){const latest=record(folder.id,owner);if(latest)putRecord(owner,{...latest,conflict:error.revision});notify();continue}throw error}}
    if(!progressed)break;
   }
   if(current(owner)){await syncMoves(owner);await pull(owner);connectedId=owner}
  }catch(error){if(current(owner)){lastError=error.message;if(error.status===401&&offlineOwner&&!bandSession){clearOfflineAccount();notify(true)}}}finally{if(current(owner)){state='idle';notify()}}};
  const task=(navigator.locks?navigator.locks.request(base+owner+'.sync',run):run()).finally(()=>runs.delete(owner));runs.set(owner,task);return task;
 }
 async function connect(){
  const owner=account();
  if(!owner){state='idle';lastError='';connectedId='';notify();return}
  await sync();
 }
 const lock=(key,fn)=>navigator.locks?navigator.locks.request(key,fn):fn();
 async function syncMoves(owner){
  for(const move of queuedMoves(owner)){
   if(!current(owner))return;
   if(move.error)break;
   const source=record(move.fromId,owner),destination=record(move.toId,owner);
   if(!source?.revision||!destination?.revision||[source,destination].some(folder=>folder.conflict||folder.dirty))break;
   try{
    const result=await request(owner,'',{method:'POST',body:{
     ...move,accountId:owner,fromRevision:source.revision,toRevision:destination.revision
    }});
    if(!current(owner))return;
    for(const saved of result.folders){
     const latest=record(saved.folder.id,owner);
     if(!latest||latest.revision<saved.revision){
      putRecord(owner,latest?.dirty?{...latest,conflict:saved.revision}:{...saved,dirty:false});
     }
    }
    storeMoves(owner,queuedMoves(owner).filter(pending=>pending.writeId!==move.writeId));
    notify(true);
   }catch(error){
    if(!current(owner))return;
    if(error.retry)return;
    if(error.status!==409&&error.status!==404)throw error;
    storeMoves(owner,queuedMoves(owner).map(pending=>pending.writeId===move.writeId?{...pending,error:error.message}:pending));
    notify(true);
    break;
   }
  }
 }
 async function moveSong(fromId,toId,songId){
  const owner=account();
  if(fromId===toId)throw Error('Escolha outra pasta de destino.');
  if(!owner){await saveMany(moveSetlistSong(read(fromId),read(toId),songId));return}
  const writeId=await lock(base+owner+'.sync',()=>{
   if(!current(owner))throw Error('A conta mudou. Reabra a pasta.');
   if(queuedMoves(owner).some(move=>move.error))throw Error('Resolva a transferência pendente antes de mover outra música.');
   const source=read(fromId);
   moveSetlistSong(source,read(toId),songId);
   const expectedSnapshot=source.songs.find(song=>song.id===songId)?.snapshot;
   const move={fromId,toId,songId,expectedSnapshot,writeId:crypto.randomUUID()};
   storeMoves(owner,[...queuedMoves(owner),move]);
   notify(true);
   return move.writeId;
  });
  if(navigator.onLine!==false)await sync();
  if(!current(owner))throw Error('A conta mudou. A transferência foi guardada na conta de origem.');
  const pending=queuedMoves(owner).find(move=>move.writeId===writeId);
  if(pending?.error)throw Error(pending.error);
  return Boolean(pending);
 }
 function mountMoveConflicts(panel){
  const owner=account();
  const moves=queuedMoves(owner);
  const issue=moves.find(move=>move.error);
  if(!issue)return;
  const explanation=node('p',issue.error,'setlistConflictAction');
  const cancel=node('button','Cancelar transferências pendentes','setlistConflictAction');
  cancel.type='button';
  cancel.onclick=()=>confirmAction('Cancelar transferências pendentes?','As músicas voltarão às pastas que constam na conta.',async()=>{
   await lock(base+owner+'.sync',()=>{
    if(!current(owner))return;
    storeMoves(owner,[]);
    notify(true);
   });
   dialog.close();
   render();
  },'Cancelar transferências');
  panel.append(explanation,cancel);
 }
 async function resolveCopy(id){const owner=account(),saved=record(id,owner);if(!owner||!saved?.conflict)throw Error('Esta pasta não tem conflito pendente.');const remote=await request(owner,'/'+encodeURIComponent(id));if(!current(owner))throw Error('A conta mudou.');const copy={...saved.folder,id:crypto.randomUUID(),title:(saved.folder.title+' (minha edição)').slice(0,150)};await localWrite(owner,copy);putRecord(owner,{folder:remote.folder,revision:remote.revision,dirty:false});notify();await sync();return copy.id}
 function mountStatus(host){
 if(account()&&typeof offlineEnsureShell==='function'&&!shellRequested&&navigator.onLine!==false){
  shellRequested=true;
  void offlineEnsureShell().catch(()=>{shellRequested=false});
 }
 const panel=node('section','','setlistSyncStatus'),status=node('p'),actions=node('div'),refresh=node('button','Atualizar'),login=node('a','Entrar na conta');refresh.type='button';login.href='#conta';panel.append(status,actions);actions.append(refresh,login);host.append(panel);const draw=()=>{status.textContent=message();refresh.hidden=!account();refresh.disabled=state==='syncing';login.hidden=Boolean(account());panel.querySelectorAll('.setlistConflictAction').forEach(e=>e.remove());if(account())for(const value of entries().filter(r=>r.conflict)){const button=node('button','Guardar minha edição de “'+value.folder.title+'” como nova pasta','setlistConflictAction');button.type='button';button.onclick=async()=>{button.disabled=true;try{await resolveCopy(value.folder.id);render()}catch(error){notice(error.message);button.disabled=false}};panel.append(button)}mountMoveConflicts(panel)};refresh.onclick=()=>void sync();window.addEventListener('louvor-setlists-changed',draw);draw();const observer=new MutationObserver(()=>{if(!panel.isConnected){window.removeEventListener('louvor-setlists-changed',draw);observer.disconnect()}});observer.observe(document.body,{childList:true,subtree:true});void sync();}
 function isFolderPage(){const [page,id]=location.hash.slice(1).split('/');return ['setlists','sequencia'].includes(page)||page==='cultos'&&id==='pastas'}
 if(typeof window!=='undefined'){
  let refreshFrame=0;
  window.addEventListener('louvor-setlists-changed',event=>{if(!event.detail?.data||!isFolderPage()||dialog.open||document.activeElement?.matches('input,textarea,select'))return;if(!refreshFrame)refreshFrame=requestAnimationFrame(()=>{refreshFrame=0;render()})});
  window.addEventListener('online',async()=>{
   const owner=account();
   await sync();
   if(!owner||!current(owner)||connectedId!==owner||!offlineOwner||bandSession)return;
   if(await initializeBand()&&location.hash==='#conta'&&!dialog.open)render();
  });
  window.addEventListener('focus',()=>{if(account())void sync()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&account())void sync()});
  window.addEventListener('storage',event=>{
   if(event.key===cacheKey&&offlineOwner&&event.newValue!==offlineOwner){offlineOwner='';notify(true)}
   if(event.key?.startsWith(base)||event.key?.startsWith(legacy)||event.key?.startsWith(movePrefix))notify(true);
  });
  setInterval(()=>{if(!document.hidden&&account()&&(queuedMoves().length||isFolderPage()||location.hash.startsWith('#setlist-song/')))void sync()},30000);
 }
 return {read,list,save,saveMany,change,moveSong,sync,connect,restoreOfflineAccount,clearOfflineAccount,get ownerId(){return account()},resolveCopy,mountStatus,message,get connected(){return Boolean(account()&&connectedId===account())}};
})();
