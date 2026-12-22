let studioSession=null,studioGeneration=0,sharedStudio=null;
const studioMusic=id=>sharedStudio?.song.id===id?sharedStudio.song:music(id);
function persistSharedMix(songId,state,changes){
 const operation=(state.mixQueue||Promise.resolve()).catch(()=>{}).then(async()=>{
  const result=await bandApi('/open-songs/'+encodeURIComponent(songId)+'/mix',{method:'PATCH',keepalive:true,body:{...changes,expectedRevision:state.mixRevision||0}});
  state.mixRevision=result.revision;return result;
 });state.mixQueue=operation;return operation;
}
async function sharedStudioPage(id,fallback,context={}){
 const generation=studioGeneration,owner=node('section','Carregando estúdio…','panel');main.replaceChildren(owner);
 try{
  const base='/api/band/church/home';let access=await cultRead('/church/home/studio/'+encodeURIComponent(id),{planId:context.planId}),data=access.data;
  if(!owner.isConnected||generation!==studioGeneration)return;
  let repertoire;
  if(context.planId){
   const planAccess=context.plan?{data:{plan:context.plan}}:access.offline?await cultOffline.lookup('/open-plans/'+encodeURIComponent(context.planId)):await cultRead('/open-plans/'+encodeURIComponent(context.planId)),result=planAccess?.data;if(!result)throw Error('Repertório indisponível. Confira a conexão e abra novamente.');
   if(planAccess.offline&&!access.offline){const cached=await cultOffline.lookup('/church/home/studio/'+encodeURIComponent(id),context.planId);if(!cached)throw Error('Esta música não foi preparada neste repertório.');access={...cached,offline:true};data=access.data;}
   if(!owner.isConnected||generation!==studioGeneration)return;
   const item=context.itemId?result.plan.items.find(item=>item.id===context.itemId):result.plan.items.find(item=>item.songId===id);
   if(!item||item.songId!==id)throw Error('Esta música saiu do repertório. Reabra a sequência atualizada.');
   repertoire={plan:result.plan,itemId:item.id};
  }
  let reader;if(context.performance){reader=(await cultRead('/church/home/song/'+encodeURIComponent(id),{planId:context.planId})).data;if(!owner.isConnected||generation!==studioGeneration)return;}
  if(typeof canEditShared==='function'&&!canEditShared()){data=structuredClone(data);try{const output=JSON.parse(localStorage.getItem('louvor.mix.shared.v1.'+id+'.output')||'null');if(['stereo','split'].includes(output)){data.song.studio||={sections:[]};data.song.studio.mixOutput=output}for(const record of data.records){const mix=JSON.parse(localStorage.getItem('louvor.mix.shared.v1.'+id+'.'+record.id)||'null');if(mix)record.sharedMix=mix}}catch{}}
  sharedStudio={...data,performance:Boolean(context.performance),offline:access.offline,repertoire,outputMix:{mixRevision:data.song.studio?.outputRevision||0},records:data.records.map(r=>({...r,shared:true,audioUrl:base+'/audio/'+encodeURIComponent(r.id)}))};
  if(context.performance){const loading=studioPage(data.song);mountRepertoirePerformance(reader,repertoire);await loading;}else legacyReactPage(()=>studioPage(data.song));
  if(access.offline)cultOfflineBanner(main,access.savedAt);
 }catch(error){if(error.status===404&&fallback){if(owner.isConnected)legacyReactPage(()=>studioPage(fallback));return;}if(owner.isConnected)owner.textContent=error.message;}
}
const studioTime=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
function audioDatabase(){return new Promise((resolve,reject)=>{const req=indexedDB.open('louvor-livre-audio',1);req.onupgradeneeded=()=>req.result.createObjectStore('tracks',{keyPath:'id'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function localAudio(mode,operation){const connection=await audioDatabase();try{return await new Promise((resolve,reject)=>{const tx=connection.transaction('tracks',mode);const req=operation(tx.objectStore('tracks'));tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error||Error('Falha ao salvar áudio.'));tx.onerror=()=>reject(tx.error)})}finally{connection.close()}}
async function studioTracks(songId){if(sharedStudio?.song.id===songId)return sharedStudio.records;const records=bandSession?.offline?await offlineTracks(songId):bandSession?await bandApi('/media?songId='+encodeURIComponent(songId)):(await localAudio('readonly',s=>s.getAll())).filter(t=>t.songId===songId);return voiceGuideMedia(records,music(songId))}
async function studioBlob(track){if(track.shared){try{const cached=await cultAudioCache.read(track);if(cached)return cached}catch{}if(sharedStudio?.offline)throw Error('Esta faixa não está mais no aparelho. Prepare o repertório novamente com internet.');const answer=await fetch(track.audioUrl,{credentials:'omit'});if(!answer.ok)throw Error('Não foi possível carregar a faixa.');return answer.blob()}if(bandSession?.offline)return offlineBlob(track);if(track.blob)return track.blob;const answer=await fetch('/api/band/audio/'+track.id);if(!answer.ok)throw Error('Não foi possível carregar a faixa.');return answer.blob()}
function studioAudioLimit(online=Boolean(bandSession)){return online?(bandSession?.capabilities?.maximumAudioBytes||150*1024*1024):150*1024*1024}
async function studioSave(track,online=Boolean(bandSession),deferSharing=false){
 const limit=studioAudioLimit(online);if(!track.blob?.size||track.blob.size>limit)throw Error('A faixa precisa ter áudio e no máximo '+Math.floor(limit/1000000)+' MB neste armazenamento.');
 if(!online)return localAudio('readwrite',s=>s.put(track));
 const expected=bandSession;
 async function complete(result){
  if(!deferSharing&&bandSession===expected&&expected?.role==='leader'&&!track.vocal&&!track.purpose){
   try{await bandApi('/share-song',{method:'POST',body:{songId:track.songId}})}catch(error){notice('Áudio salvo na banda. '+error.message+' Use Compartilhar áudios para tentar publicar o link novamente.');}
  }
  return result;
 }
 if(bandSession?.capabilities?.directUploads){
  const prepared=await bandApi('/media/prepare',{method:'POST',body:{songId:track.songId,name:track.name,singer:track.singer||'',vocal:track.vocal||'',size:track.blob.size,type:track.blob.type,purpose:track.purpose||''}});
  const uploaded=await fetch(prepared.uploadUrl,{method:'PUT',headers:{'content-type':track.blob.type||'application/octet-stream'},body:track.blob});if(!uploaded.ok)throw Error('Falha ao enviar o áudio para a nuvem. Tente novamente.');
  return complete(await bandApi('/media/complete',{method:'POST',body:{id:prepared.id}}));
 }
 const body=new FormData();for(const key of ['songId','name','singer','vocal','purpose'])body.set(key,String(track[key]||''));body.set('audio',track.blob,track.name);return complete(await bandApi('/media',{method:'POST',body}));
}
function disposeStudio(){studioGeneration++;sharedStudio=null;const current=studioSession;studioSession=null;if(!current)return;clearInterval(current.timer);current.detectionController?.abort();current.pitchController?.abort();current.exportController?.abort();current.guideCleanup?.();current.cleanup?.();if(current.recorder?.state==='recording')current.recorder.stop();current.stream?.getTracks().forEach(t=>t.stop());current.mixer.close().catch(()=>{})}
function saveBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)}
async function saveBandOrLocal(change){if(bandSession)return bandCommit(change);return commit(change)}
async function studioUpdateEdits(record,edits){
 validateAudioEdits(edits);
 if(bandSession){const result=await bandApi('/media/'+record.id,{method:'PATCH',body:{edits,revision:record.editRevision||0}});Object.assign(record,result);return}
 const connection=await audioDatabase();try{await new Promise((resolve,reject)=>{const tx=connection.transaction('tracks','readwrite'),store=tx.objectStore('tracks'),request=store.get(record.id);let failure;
  request.onsuccess=()=>{const current=request.result;if(!current||(current.editRevision||0)!==(record.editRevision||0)){failure=Error('Outra aba editou esta faixa. Atualize o estúdio.');tx.abort();return}store.put({...current,edits,editRevision:(current.editRevision||0)+1})};tx.oncomplete=()=>{record.edits=edits;record.editRevision=(record.editRevision||0)+1;resolve()};tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(failure||tx.error||Error('Não foi possível salvar a edição.'))})}finally{connection.close()}
}

function studioMayRemove(record,session){return !record.shared&&!session?.offline&&(!session||session.role==='leader'||record.owner===session.user?.id)}
async function studioDeleteTrack(record,expected=bandSession){
 if(bandSession!==expected)throw Error('A conta mudou. Reabra o estúdio antes de remover.');
 if(!studioMayRemove(record,expected))throw Error('Somente o líder ou autor pode remover esta faixa.');
 if(expected)await bandApi('/media/'+encodeURIComponent(record.id),{method:'DELETE'});
 else await localAudio('readwrite',store=>store.delete(record.id));
}

// Preserve playback of previously saved guides without exposing a manual guide editor.
function refreshSavedStudioGuide(song,session){
 const mixer=session.mixer,shared=typeof sharedStudio!=='undefined'&&sharedStudio?.song.id===song.id,state=shared?{valid:sharedStudio.guideValid===true}:voiceGuideState(music(song.id),session.mediaRecords||[]);
 for(const track of mixer.tracks){const record=session.records.find(r=>r.id===track.id);if(record?.purpose==='guide-render'){if(!track.unavailable&&!state.valid&&mixer.playing)mixer.pause();track.unavailable=!state.valid;$('track-'+track.id)?.classList.toggle('guideNeedsReview',!state.valid)}}
 mixer.duration=Math.max(0,...mixer.tracks.filter(t=>!t.unavailable).map(t=>t.buffer.duration));mixer.offset=Math.min(mixer.offset,mixer.duration);if(mixer.loop&&mixer.loop.end>mixer.duration)mixer.loop=null;mixer.mix();
}
