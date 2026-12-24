const offlineShellVersion='LOUVOR_OFFLINE_VERSION_PLACEHOLDER';
let offlineDownloading=false;
const offlineScope=session=>session?.band?.id&&session?.user?.id?session.band.id+':'+session.user.id:'';
async function offlineDatabase(){return new Promise((resolve,reject)=>{const request=indexedDB.open('louvor-livre-offline',1);request.onupgradeneeded=()=>{for(const name of ['meta','songs','media'])request.result.createObjectStore(name,{keyPath:'id'})};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})}
async function offlineTx(names,mode,work){const connection=await offlineDatabase();try{return await new Promise((resolve,reject)=>{const tx=connection.transaction(names,mode);let result;try{result=work(tx)}catch(error){tx.abort();reject(error);return}tx.oncomplete=()=>resolve(result&&'result' in result?result.result:result);tx.onabort=()=>reject(tx.error||Error('O armazenamento offline foi interrompido.'));tx.onerror=()=>reject(tx.error)})}finally{connection.close()}}
const offlineGet=(store,id)=>offlineTx([store],'readonly',tx=>tx.objectStore(store).get(id));
const offlineAll=store=>offlineTx([store],'readonly',tx=>tx.objectStore(store).getAll());
async function offlineEpoch(){const token=crypto.randomUUID();await offlineTx(['meta'],'readwrite',tx=>{const store=tx.objectStore('meta'),request=store.get('epoch');request.onsuccess=()=>{if(!request.result)store.put({id:'epoch',token})}});return (await offlineGet('meta','epoch')).token}
async function offlineGuarded(epoch,work){
 const connection=await offlineDatabase();try{await new Promise((resolve,reject)=>{const tx=connection.transaction(['meta','songs','media'],'readwrite'),request=tx.objectStore('meta').get('epoch');let failure;
  request.onsuccess=()=>{if(request.result?.token!==epoch){failure=Error('A conta ou o cache mudou. O download foi cancelado.');tx.abort();return}try{work(tx)}catch(error){failure=error;tx.abort()}};
  tx.oncomplete=resolve;tx.onabort=()=>reject(failure||tx.error||Error('Não foi possível guardar o áudio offline.'));tx.onerror=()=>reject(tx.error);
 })}finally{connection.close()}
}
async function offlineForget(){await offlineTx(['meta','songs','media'],'readwrite',tx=>{for(const name of ['meta','songs','media'])tx.objectStore(name).clear();tx.objectStore('meta').put({id:'epoch',token:crypto.randomUUID()})});localStorage.setItem('louvor.offline.changed',crypto.randomUUID())}
async function offlineBindIdentity(session){const scope=offlineScope(session),identity=await offlineGet('meta','identity');if(identity&&identity.scope!==scope)await offlineForget();await offlineTx(['meta'],'readwrite',tx=>tx.objectStore('meta').put({id:'identity',scope}));}
function offlineSnapshotRecord(session){return {id:'active',scope:offlineScope(session),session:{user:{id:session.user.id,name:session.user.name},band:{id:session.band.id,name:session.band.name},role:session.role},state:structuredClone(db),revision:bandRevision,rehearsals:structuredClone(bandSnapshot?.rehearsals||[]),savedAt:Date.now()}}
async function offlineEnsureShell(){
 if(!navigator.serviceWorker||!globalThis.caches)throw Error('O ensaio offline exige HTTPS ou localhost e suporte a Service Worker.');
 await navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'});
 let timer;try{await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('O aplicativo ainda está preparando o modo offline. Atualize a página e tente novamente.')),10000)})])}finally{clearTimeout(timer)}
 const response=await fetch('/',{cache:'reload'});if(!response.ok||!response.headers.get('content-type')?.includes('text/html'))throw Error('Não foi possível guardar a página do aplicativo.');
 await (await caches.open('louvor-shell-'+offlineShellVersion)).put('/',response);
}
async function offlineDownloadSongs(ids,progress=()=>{}){
 if(!ids.length)throw Error('Escolha um repertório com músicas para baixar.');if(offlineDownloading)throw Error('Já há um download offline em andamento.');if(!bandSession||bandSession.offline)throw Error('Entre na banda com internet para baixar as músicas.');
 offlineDownloading=true;const expected=bandSession,scope=offlineScope(expected);let count=0;const assertAccount=()=>{if(bandSession!==expected||expected.offline)throw Error('A conta mudou. O download foi cancelado.')};
 try{
  await offlineEnsureShell();assertAccount();const identity=await offlineGet('meta','identity');assertAccount();if(identity?.scope!==scope)throw Error('A conta mudou. Entre novamente antes de baixar.');const epoch=await offlineEpoch();assertAccount();
  for(const [index,songId] of [...new Set(ids)].entries()){
   assertAccount();const song=music(songId);if(!song)throw Error('Música não encontrada.');progress('Baixando '+song.title+' ('+(index+1)+'/'+new Set(ids).size+')…');
   const records=voiceGuideMedia(await bandApi('/media?songId='+encodeURIComponent(songId)),song);if(!records.length)throw Error('A música '+song.title+' não tem faixas acessíveis.');
   const id=scope+'|'+songId,previous=await offlineGet('songs',id),batch=crypto.randomUUID(),keys=[];
   try{
    for(const [i,record] of records.entries()){
     assertAccount();progress(song.title+' · faixa '+(i+1)+'/'+records.length);const blob=await studioBlob(record);assertAccount();
     const key=id+'|'+batch+'|'+record.id;await offlineGuarded(epoch,tx=>tx.objectStore('media').put({id:key,scope,trackId:record.id,blob}));keys.push(key);
    }
    assertAccount();const snapshot=offlineSnapshotRecord(expected);validate(snapshot.state);
    await offlineGuarded(epoch,tx=>{tx.objectStore('songs').put({id,scope,songId,title:song.title,records,keys,savedAt:Date.now()});tx.objectStore('meta').put(snapshot);for(const key of previous?.keys||[])tx.objectStore('media').delete(key)});count++;
   }catch(error){try{await offlineGuarded(epoch,tx=>{for(const key of keys)if(key)tx.objectStore('media').delete(key)})}catch{}throw error}
  }
  progress(count+' música(s) pronta(s) para ensaio offline.');return count;
 }catch(error){throw Error((count?count+' música(s) já foram guardadas. ':'')+(error.name==='QuotaExceededError'?'O aparelho ficou sem espaço. Remova downloads antigos.':error.message))}finally{offlineDownloading=false}
}
async function offlineSongManifest(songId){const scope=offlineScope(bandSession);if(!scope)return null;const manifest=await offlineGet('songs',scope+'|'+songId);return manifest?.scope===scope?manifest:null}
async function offlineTracks(songId){return (await offlineSongManifest(songId))?.records||[]}
async function offlineBlob(track){const manifest=await offlineSongManifest(track.songId),index=manifest?.records.findIndex(r=>r.id===track.id)??-1;if(index<0)throw Error('Esta faixa não foi baixada para esta conta.');if(!manifest.keys[index])throw Error('A faixa '+track.name+' ainda não foi baixada. Atualize o download com internet.');const cached=await offlineGet('media',manifest.keys[index]);if(cached?.scope!==offlineScope(bandSession)||cached.trackId!==track.id||!cached.blob?.size)throw Error('A faixa '+track.name+' não está disponível offline. Baixe novamente com internet.');return cached.blob}
async function offlineRestore(){
 if(localStorage.getItem('louvor.offline.logoutPending'))return false;
 const cached=await offlineGet('meta','active'),identity=await offlineGet('meta','identity');if(!cached?.scope||cached.scope!==offlineScope(cached.session)||identity?.scope!==cached.scope)return false;
 const songs=(await offlineAll('songs')).filter(s=>s.scope===cached.scope);if(!songs.length)return false;
 const state=validate(cached.state);bandSession={...cached.session,offline:true,offlineSavedAt:cached.savedAt};db=state;bandRevision=cached.revision||0;bandSnapshot={state,revision:bandRevision,messages:[],responses:[],availability:[],rehearsals:cached.rehearsals||[],members:[]};storageFault=false;return true;
}
async function offlineRefreshAccess(session){
 const current=await offlineGet('meta','active');if(!current)return;if(current.scope!==offlineScope(session)){await offlineForget();return}
 const epoch=await offlineEpoch();await offlineGuarded(epoch,tx=>tx.objectStore('meta').delete('active'));
 const manifests=(await offlineAll('songs')).filter(s=>s.scope===current.scope);
 for(const manifest of manifests){
  if(bandSession!==session)throw Error('A conta mudou.');
  const allowed=voiceGuideMedia(await bandApi('/media?songId='+encodeURIComponent(manifest.songId)),music(manifest.songId)),byId=new Map(allowed.map(r=>[r.id,r])),records=[],keys=[],removed=[];
  const cachedKeys=new Map(manifest.records.map((record,i)=>[record.id,manifest.keys[i]]));for(const record of allowed){records.push(record);keys.push(cachedKeys.get(record.id)||null)}for(const record of manifest.records)if(!byId.has(record.id)&&cachedKeys.get(record.id))removed.push(cachedKeys.get(record.id));
  await offlineGuarded(epoch,tx=>{for(const key of removed)tx.objectStore('media').delete(key);if(records.length&&music(manifest.songId))tx.objectStore('songs').put({...manifest,records,keys});else{tx.objectStore('songs').delete(manifest.id);for(const key of keys)if(key)tx.objectStore('media').delete(key)}});
 }
 if(bandSession===session)await offlineGuarded(epoch,tx=>tx.objectStore('meta').put(offlineSnapshotRecord(session)));
}
async function offlineRemoveSong(songId){const manifest=await offlineSongManifest(songId);if(!manifest)return;const epoch=await offlineEpoch();await offlineGuarded(epoch,tx=>{tx.objectStore('songs').delete(manifest.id);for(const key of manifest.keys)if(key)tx.objectStore('media').delete(key)})}
async function logoutBandSession(){
 localStorage.setItem('louvor.offline.logoutPending','1');
 if(typeof setlistStore!=='undefined')setlistStore.clearOfflineAccount();
 await offlineForget();
 try{const response=await fetch('/api/band/logout',{method:'POST',credentials:'same-origin'});if(response.ok)localStorage.removeItem('louvor.offline.logoutPending')}catch{}
 bandSession=null;bandSnapshot=null;stored=localStorage.getItem(storageKey);try{db=stored?validate(JSON.parse(stored)):emptyState();storageFault=false}catch{db=emptyState();storageFault=true}render();
}
function bindOfflineDownload(button,ids){button.onclick=async()=>{button.disabled=true;const label=button.textContent;try{await offlineDownloadSongs(ids,message=>{button.textContent=message});notice('Download concluído. Abra este mesmo endereço sem internet para ensaiar.')}catch(error){notice(error.message)}finally{if(button.isConnected){button.disabled=false;button.textContent=label}}}}
async function offlineManager(){
 const expected=bandSession,scope=offlineScope(expected),manifests=(await offlineAll('songs')).filter(s=>s.scope===scope);if(bandSession!==expected)return;
 const sizes=await offlineAll('media');if(bandSession!==expected)return;const bytes=sizes.filter(m=>m.scope===scope).reduce((sum,m)=>sum+(m.blob?.size||0),0);
 form('Downloads para ensaio offline','<p>'+manifests.length+' música(s) · '+(bytes/1024/1024).toFixed(1)+' MB neste aparelho. As cópias ficam vinculadas a esta conta e são apagadas ao sair da banda. Sem internet, o ensaio é somente leitura.</p>'+manifests.map(m=>`<div class="sectionRow"><strong>${esc(m.title)}</strong><small>${m.keys.filter(Boolean).length}/${m.records.length} faixa(s) · ${esc(new Date(m.savedAt).toLocaleDateString('pt-BR'))}</small><button type="button" data-remove-offline="${esc(m.songId)}">Remover cópia</button></div>`).join(''),()=>dialog.close(),'Fechar');
 $('entry').querySelectorAll('[data-remove-offline]').forEach(button=>button.onclick=async()=>{button.disabled=true;try{await offlineRemoveSong(button.dataset.removeOffline);button.closest('.sectionRow').remove();notice('Cópia offline removida. Os arquivos da banda foram preservados.')}catch(error){notice(error.message);button.disabled=false}});
}
function offlineBandPage(){main.innerHTML=heading(bandSession.band.name,'Ensaio offline · '+bandSession.user.name)+`<section class="panel studioBox"><p>Você está usando o repertório e os áudios baixados neste aparelho. Edições, conversas e confirmações exigem internet.</p><div class="tools">${link('Abrir repertórios','cultos','button primary')}<button id="manageOffline">Downloads offline</button><button id="reconnectBand">Reconectar</button><button id="logoutOffline">Sair e apagar cópias offline</button></div></section>`;$('manageOffline').onclick=()=>offlineManager().catch(e=>notice(e.message));$('reconnectBand').onclick=()=>location.reload();$('logoutOffline').onclick=()=>logoutBandSession().catch(e=>notice(e.message))}

window.addEventListener('storage',event=>{if(event.key!=='louvor.offline.changed'||!bandSession)return;dialog.close();disposeStudio();bandSession=null;bandSnapshot=null;stored=localStorage.getItem(storageKey);try{db=stored?validate(JSON.parse(stored)):emptyState();storageFault=false}catch{db=emptyState();storageFault=true}render();notice('A conta ou os downloads foram encerrados em outra aba. Os dados locais continuam disponíveis.');});
