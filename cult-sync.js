const cultSync={
 running:null,
 async tx(work){
  const db=await cultOffline.database();try{return await new Promise((resolve,reject)=>{
   const names=['plans','changes','heads','archive','drafts','catalog','songDrafts','printSources'],tx=db.transaction(names,'readwrite'),stores=Object.fromEntries(names.map(n=>[n,tx.objectStore(n)])),data={};let left=7,result;
   for(const name of ['plans','changes','heads','drafts','catalog','songDrafts','printSources']){const request=stores[name].getAll();request.onsuccess=()=>{data[name]=request.result;if(!--left)try{result=work(data,stores)}catch(error){result=error;tx.abort()}};}
   tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(result instanceof Error?result:tx.error||Error('Não foi possível salvar o ajuste no aparelho.'));tx.onerror=()=>{};
  })}finally{db.close()}
 },
 async list(store='changes'){const db=await cultOffline.database();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(store,'readonly'),r=tx.objectStore(store).getAll();tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error);tx.onerror=()=>{}})}finally{db.close()}},
 changed(){if(typeof window!=='undefined')window.dispatchEvent(new Event('louvor-sync-changed'));},
 async queue({songId,kind,trackId,base,value,baseRevision,title,trackName}){
  const id=[songId,kind,trackId||''].join('/');
  const result=await this.tx((data,stores)=>{
   const prior=data.changes.find(c=>c.id===id),head=data.heads.find(h=>h.id===id);
   const fromHead=!prior&&baseRevision!==undefined&&head?.revision>baseRevision;
   const entry={id,songId,kind,trackId,trackName,title:title||songId,base:prior?prior.base:fromHead?head.value:structuredClone(base),baseRevision:prior?prior.baseRevision:fromHead?head.revision:baseRevision,value:structuredClone(value),opId:crypto.randomUUID(),editorId:typeof bandSession!=='undefined'?bandSession?.user.id:null,updatedAt:Date.now(),state:'pending'};
   stores.changes.put(entry);return entry;
  });this.changed();void this.sync();return result;
 },
 async overlay(route,value){
  const pending=await this.list().catch(()=>[]);if(!pending.length)return value;
  const data=structuredClone(value),parts=route.split('/');
  for(const change of pending.sort((a,b)=>cultSyncRank(a)-cultSyncRank(b)))cultOverlaySetting(parts,data,change);
  return data;
 },
 async acknowledge(sent,result){
  await this.tx((data,stores)=>{
   const current=data.changes.find(c=>c.id===sent.id);
   if(result.status==='conflict'){
    if(current?.opId===sent.opId)stores.changes.put({...current,state:'conflict',remote:result.remote,remoteRevision:result.revision,remoteServerRevision:result.serverRevision});return;
   }
   if(sent.kind==='song'){cultSongSync.accept(data,stores,sent,result);return;}
   if(sent.kind==='plan'){cultPlanSync.accept(data,stores,sent,result);return;}
   const accepted={...sent,value:result.value,serverRevision:result.serverRevision};
   for(const bundle of data.plans){cultUpdateBundle(bundle,accepted,result.revision);stores.plans.put(bundle);}
   if(typeof cultPlanSync!=='undefined')cultPlanSync.acceptSetting(data,stores,accepted,result.revision);if(typeof cultSongSync!=='undefined')cultSongSync.acceptSetting(data,stores,accepted);
   stores.heads.put({id:sent.id,value:result.value,revision:result.revision});
   if(current?.opId===sent.opId)stores.changes.delete(sent.id);
   else if(current&&cultSettingEqual(current.base,sent.base)&&current.baseRevision===sent.baseRevision)stores.changes.put({...current,base:result.value,baseRevision:result.revision});
  });this.changed();if(typeof window!=='undefined')window.dispatchEvent(new Event('louvor-shared-updated'));if(sent.kind==='plan'&&result.status==='applied'&&typeof window!=='undefined')window.dispatchEvent(new CustomEvent('louvor-plan-synced',{detail:{id:sent.songId}}));
 },
 async resolve(id,choice,expectedOpId){
  await this.tx((data,stores)=>{
   const current=data.changes.find(c=>c.id===id);if(!current)return;if(expectedOpId&&current.opId!==expectedOpId)throw Error('Este ajuste mudou em outra aba. Confira a pendência novamente.');
   if(typeof canEditShared==='function'&&canEditShared())current.editorId=bandSession.user.id;
   if(current.kind==='song'){cultSongSync.resolveIn(data,stores,current,choice);return;}
   if(current.kind==='plan'){cultPlanSync.resolveIn(data,stores,current,choice);return;}
   if(choice==='local'){
    if(current.state!=='conflict')throw Error('Atualize a pendência antes de escolher.');
    stores.changes.put({...current,base:current.remote,baseRevision:current.remoteRevision,state:'pending',opId:crypto.randomUUID()});
   }else if(choice==='remote'){
    stores.archive.put({...current,id:crypto.randomUUID(),archivedAt:Date.now()});
    if(current.state==='conflict'){
     for(const bundle of data.plans){cultUpdateBundle(bundle,{...current,value:current.remote},current.remoteRevision);stores.plans.put(bundle);}
     if(typeof cultPlanSync!=='undefined')cultPlanSync.acceptSetting(data,stores,{...current,value:current.remote});if(typeof cultSongSync!=='undefined')cultSongSync.acceptSetting(data,stores,{...current,value:current.remote,serverRevision:current.remoteServerRevision});
     stores.heads.put({id:current.id,value:current.remote,revision:current.remoteRevision});
    }
    stores.changes.delete(id);
   }else if(choice==='retry')stores.changes.put({...current,state:'pending'});
  });this.changed();void this.sync();
 },
 async reapply(id){
  const saved=(await this.list('archive')).find(e=>e.id===id);if(!saved)throw Error('Ajuste guardado indisponível.');
  if(saved.kind==='song')return cultSongSync.reapply(saved);
  if(saved.kind==='plan')return cultPlanSync.reapply(saved);
  const studio=await cultOnline('/church/home/studio/'+encodeURIComponent(saved.songId)),song=studio.song,record=studio.records.find(r=>r.id===saved.trackId);
  if(saved.kind==='track'&&!record)throw Error('Esta faixa não está mais no site. Seu ajuste continua guardado.');
  const base=saved.kind==='tone'?(song.target||song.versions[song.version].key):saved.kind==='capo'?(song.capo||0):saved.kind==='output'?(song.studio?.mixOutput||'stereo'):cultMixBase(song,record);
  await this.queue({...saved,base,baseRevision:saved.kind==='track'?(record.mixRevision||0):saved.kind==='output'?(song.studio?.outputRevision||0):undefined});
 },
 sync(){
  if(typeof canEditShared==='function'&&!canEditShared())return Promise.resolve();if(this.running)return this.running;if(typeof navigator!=='undefined'&&navigator.onLine===false)return Promise.resolve();
  const run=async()=>{
   const entries=(await this.list()).filter(e=>e.state==='pending').sort((a,b)=>cultSyncRank(a)-cultSyncRank(b)||a.updatedAt-b.updatedAt);
   for(const entry of entries){
    if(typeof canEditShared==='function'&&entry.editorId!==bandSession?.user.id){await this.tx((data,stores)=>{const current=data.changes.find(c=>c.id===entry.id);if(current?.opId===entry.opId)stores.changes.put({...current,state:'blocked',error:'Ajuste anterior: revise e confirme explicitamente antes de publicar.'})});continue;}
    try{
     if(entry.kind==='plan'&&(await this.list()).some(c=>c.kind==='song'&&c.baseRevision===null&&entry.value.items.some(i=>i.songId===c.songId)))continue;
     const response=await fetch('/api/band/'+(entry.kind==='song'?'open-song-sync/':entry.kind==='plan'?'open-plan-sync/':'open-sync/')+encodeURIComponent(entry.songId),{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(entry)}),result=await response.json();
     if(!response.ok){if(response.status>=500||response.status===429)break;await this.tx((data,stores)=>{const current=data.changes.find(c=>c.id===entry.id);if(current?.opId===entry.opId)stores.changes.put({...current,state:'blocked',error:result.error||'Não foi possível sincronizar.'})});this.changed();continue;}
     if(!['applied','conflict'].includes(result.status)||result.status==='applied'&&!Object.hasOwn(result,'value')||result.status==='conflict'&&!Object.hasOwn(result,'remote'))throw Error('Confirmação inválida do servidor.');await this.acknowledge(entry,result);
    }catch{break;}
   }
  };
  this.running=Promise.resolve().then(()=>navigator.locks?navigator.locks.request('louvor-cult-sync',{ifAvailable:true},lock=>lock?run():undefined):run()).catch(()=>{}).finally(()=>{this.running=null;this.changed()});
  return this.running;
 }
};
const cultSettingEqual=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function cultMixBase(song,record){
 const pref=record.sharedMix||{},pack=song.studio?.package?.tracks?.find(t=>t.id===record.id),role=packageFileInfo(pack?.name||record.name||'').role;
 return {volume:pref.volume??.8,pan:pref.pan??0,mute:Boolean(pref.mute),solo:Boolean(pref.solo),monitorOnly:typeof pref.monitorOnly==='boolean'?pref.monitorOnly:record.purpose==='guide-render'||[pack?.role,role].some(r=>r==='guide'||r==='click')};
}
function cultOverlaySetting(parts,data,change,revision){
 const id=change.songId,{kind,value}=change;
 if(kind==='song'){cultSongSync.overlay(parts,data,change);return;}
 if(kind==='plan'){if(parts[1]==='open-plans')cultPlanSync.overlay(data,change);return;}
 if(parts[1]==='open-song-sync'){if(parts[2]===id){if(kind==='tone')data.target=value;if(kind==='capo')data.capo=value;}return;}
 if(parts[1]==='open-plans'){
  for(const plan of data.plan?[data.plan]:data.plans||[])for(const item of plan.items)if(item.songId===id){if(kind==='tone'){item.key=value;if(item.materials?.key)item.materials.key.label='Tom '+value;}if(kind==='capo'){item.capo=value;if(item.materials?.capo)item.materials.capo.label=value?'Capo '+value+'ª casa':'Sem capo';}}
  for(const song of data.songs||[])if(song.id===id){if(kind==='tone')song.key=value;if(kind==='capo')song.capo=value;}
 }else if(parts[1]==='church'&&parts[2]==='home'){
  if(!parts[3]){for(const song of data.songs||[])if(song.id===id){if(kind==='tone')song.key=value;if(kind==='capo')song.capo=value;}}
  else if(parts[4]===id&&parts[3]==='song'){if(kind==='tone')data.target=value;if(kind==='capo')data.capo=value;}
  else if(parts[4]===id&&parts[3]==='studio'){
   if(kind==='tone')data.song.target=value;if(kind==='capo')data.song.capo=value;
   if(kind==='output'){data.song.studio||={sections:[]};data.song.studio.mixOutput=value;if(revision!==undefined)data.song.studio.outputRevision=revision;}
   if(kind==='track'){const record=data.records.find(r=>r.id===change.trackId);if(record){record.sharedMix=structuredClone(value);if(revision!==undefined)record.mixRevision=revision;}}
  }
 }
}
function cultUpdateBundle(bundle,change,revision){
 cultOverlaySetting(['','open-plans'],{plan:bundle.plan,songs:bundle.choices},change,revision);
 const song=bundle.songs.find(s=>s.id===change.songId);if(song){cultOverlaySetting(['','church','home','song',song.id],song.reader,change,revision);cultOverlaySetting(['','church','home','studio',song.id],song.studio,change,revision);}
}
async function persistCultMix(song,state,changes){
 if(typeof canEditShared==='function'&&!canEditShared()){
  const output=changes.output!==undefined;localStorage.setItem('louvor.mix.shared.v1.'+song.id+'.'+(output?'output':changes.trackId),JSON.stringify(output?changes.output:changes.mix));if(output){song.studio||={sections:[]};song.studio.mixOutput=changes.output}else state.sharedMix={...changes.mix};return;
 }
 const operation=(state.mixQueue||Promise.resolve()).catch(()=>{}).then(async()=>{
  const output=changes.output!==undefined,entry=await cultSync.queue({songId:song.id,title:song.title,kind:output?'output':'track',trackId:changes.trackId,trackName:output?'':state.name,base:output?(song.studio?.mixOutput||'stereo'):cultMixBase(song,state),value:output?changes.output:changes.mix,baseRevision:state.mixRevision||0});
  if(output){song.studio||={sections:[]};song.studio.mixOutput=changes.output;}else state.sharedMix={...changes.mix};return entry;
 });state.mixQueue=operation;return operation;
}

function cultSyncRank(entry){return entry.kind==='song'?0:entry.kind==='plan'?2:1;}
