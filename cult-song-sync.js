const cultSongValue=editor=>({id:editor.id,title:editor.title,artist:editor.artist||'',category:editor.category||'',capo:editor.capo||0,version:editor.version,target:editor.target||'',versions:structuredClone(editor.versions)});
const cultSongSync={
 async editorFromReader(reader){
  const version=reader.versionName==='Simplificada'?'simple':'main',versions={[version]:{key:reader.key||'',chart:reader.chart||''}};
  if(reader.alternative)versions[reader.alternative.name==='Simplificada'?'simple':'main']={key:reader.alternative.key||'',chart:reader.alternative.chart||''};
  const editor={id:reader.id,title:reader.title,artist:reader.artist||'',category:reader.category||'',capo:reader.capo||0,version,target:reader.target||'',versions};
  const canonical={title:editor.title,artist:editor.artist,version,...(editor.category?{category:editor.category}:{}),versions:Object.fromEntries(Object.keys(versions).sort().map(id=>[id,versions[id]]))};
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canonical)));editor.revision=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');return editor;
 },
 async editor(id){
  const saved=(await cultSync.list('songDrafts')).find(s=>s.id===id);if(saved?.editor)return saved.editor;
  const bundles=(await cultOffline.all()).sort((a,b)=>b.savedAt-a.savedAt),full=bundles.flatMap(b=>b.songs).find(s=>s.id===id);
  const reader=full?.reader||saved?.reader;if(reader)return this.editorFromReader(reader);if(typeof cultPrint!=='undefined')return cultPrint.editor(id);return null;
 },
 async remember(route,value){
  const parts=route.split('/'),editorRoute=parts[1]==='open-song-sync',publicRoute=parts[1]==='church'&&parts[2]==='home'&&['song','studio'].includes(parts[3]);if(!editorRoute&&!publicRoute)return;
  const id=editorRoute?parts[2]:parts[4];await cultSync.tx((data,stores)=>{
   const record=data.songDrafts.find(s=>s.id===id)||{id};
   if(editorRoute)record.editor=value;else if(parts[3]==='song'){record.reader=value;record.readerFetched=true;}else record.studio=value;
   record.savedAt=Date.now();stores.songDrafts.put(record);
  });
 },
 reader(editor,previous={}){
  const main=editor.versions[editor.version],other=editor.version==='simple'?'main':'simple',alternative=editor.versions[other];
  const result={...previous,id:editor.id,title:editor.title,artist:editor.artist,category:editor.category||'',key:main.key,chart:main.chart,target:previous.target??editor.target,capo:previous.capo??editor.capo,versionName:editor.version==='simple'?'Simplificada':'Principal',tracks:previous.tracks||[]};
  if(alternative)result.alternative={name:other==='simple'?'Simplificada':'Principal',...alternative};else delete result.alternative;return result;
 },
 studio(editor,previous){
  if(!previous)return null;const result=structuredClone(previous);result.song.title=editor.title;result.song.artist=editor.artist;result.song.version=editor.version;
  for(const [id,v] of Object.entries(editor.versions))result.song.versions[id]={...result.song.versions[id],key:v.key,pre:encodeChart(v.chart)};return result;
 },
 choice(editor,previous={}){
  const key=editor.target||editor.versions[editor.version]?.key||'',capo=editor.capo||0,chart=Boolean(editor.versions[editor.version]?.chart?.trim()),audio=previous.materials?.audio||{ready:false,label:'Sem multitrack',count:0,missing:0};
  return {...previous,id:editor.id,title:editor.title,artist:editor.artist,category:editor.category||'',key,capo,kind:chart?'chart':'media',audioCount:previous.audioCount||0,materials:{chart:{ready:chart,label:chart?'Cifra disponível':'Adicionar cifra'},key:{ready:Boolean(key),label:key?'Tom '+key:'Definir tom'},capo:{ready:true,label:capo?'Capo '+capo+'ª casa':'Sem capo'},audio,complete:chart&&Boolean(key)&&audio.ready}};
 },
 async localChoices(){
  const [saved,changes,bundles,catalog]=await Promise.all([cultSync.list('songDrafts'),cultSync.list(),cultOffline.all(),cultSync.list('catalog')]),lookup=new Map(),metadata=new Map([...bundles.flatMap(b=>b.choices),...(catalog[0]?.songs||[])].map(s=>[s.id,s]));
  for(const record of saved)if(record.editor)lookup.set(record.id,this.choice(record.editor,{...metadata.get(record.id),audioCount:record.studio?.records.length??(record.readerFetched?record.reader?.tracks?.length:undefined)??metadata.get(record.id)?.audioCount??record.reader?.tracks?.length??0}));
  for(const change of changes)if(change.kind==='song')lookup.set(change.songId,this.choice(change.value,lookup.get(change.songId)));return [...lookup.values()];
 },
 apply(editor,change){
  const result=structuredClone(editor||change.value);for(const field of change.changedFields)result[field]=change.value[field];
  for(const version of change.changedVersions)result.versions[version]=structuredClone(change.value.versions[version]);
  if(change.baseRevision===null){result.version=change.value.version;result.target=change.value.target;}
  result.revision=change.baseRevision;result.localEditToken=change.opId;return result;
 },
 async pendingRead(route,planId){
  const parts=route.split('/'),id=parts[1]==='open-song-sync'?parts[2]:parts[1]==='church'&&parts[2]==='home'&&parts[3]==='song'?parts[4]:null;if(!id)return null;
  const pending=(await cultSync.list()).find(c=>c.kind==='song'&&c.songId===id);if(!pending)return null;
  const result=await cultOffline.lookup(route,planId);return result?{...result,offline:true,local:true}:null;
 },
 async lookup(route,planId){
  const parts=route.split('/');
  if(parts[1]==='open-song-sync'){const editor=await this.editor(parts[2]);return editor?{data:editor,savedAt:Date.now()}:null;}
  if(parts[1]!=='church'||parts[2]!=='home')return null;
  if(!parts[3]){
   const [bundles,catalog,local]=await Promise.all([cultOffline.all(),cultSync.list('catalog'),this.localChoices()]);
   const songs=[...new Map([...bundles.flatMap(b=>b.choices),...(catalog[0]?.songs||[]),...local].map(s=>[s.id,s])).values()];return {data:{title:'Músicas no aparelho',uploads:false,songs},savedAt:Date.now()};
  }
  if(!['song','studio'].includes(parts[3]))return null;const id=parts[4];
  if(planId){const plan=await cultOffline.lookup('/open-plans/'+planId);if(!plan?.data.plan.items.some(i=>i.songId===id))return null;}
  const bundles=(await cultOffline.all()).sort((a,b)=>b.savedAt-a.savedAt),own=bundles.find(b=>b.id===planId&&b.songs.some(s=>s.id===id)),full=(own||bundles.find(b=>b.songs.some(s=>s.id===id)))?.songs.find(s=>s.id===id),record=(await cultSync.list('songDrafts')).find(s=>s.id===id);
  if(parts[3]==='studio'){const studio=full?.studio||record?.studio;return studio?{data:studio,savedAt:record?.savedAt||Date.now()}:null;}
  const reader=full?.reader||record?.reader||(record?.editor?this.reader(record.editor):null);return reader?{data:reader,savedAt:record?.savedAt||Date.now()}:null;
 },
 async queue(existing,values){
  const id=existing?.id||crypto.randomUUID(),value=existing?cultSongValue(existing):{id,title:values.title,artist:values.artist||'',capo:Number(values.capo),version:values.version,target:values.target??soundingSongKey(values.key,values.capo),versions:structuredClone(values.copyVersions||{})};
  if(values.applyVersions)Object.assign(value.versions,structuredClone(values.applyVersions));
  Object.assign(value,{id,title:values.title,artist:values.artist||'',capo:Number(values.capo)});value.category=values.category??value.category??'';value.versions[values.version]={key:values.key,chart:values.chart};
  const result=await cultSync.tx((data,stores)=>{
   const key=id+'/song/',prior=data.changes.find(c=>c.id===key),head=data.heads.find(h=>h.id===key),cached=data.songDrafts.find(s=>s.id===id);
   if(prior&&prior.opId!==existing?.localEditToken)throw Error('Esta cifra mudou em outra aba. Seus campos continuam aqui; use Salvar como nova para preservar sua versão.');
   if(!prior&&existing?.localEditToken&&head?.opId&&head.opId!==existing.localEditToken)throw Error('Outra versão foi sincronizada. Use Salvar como nova para preservar sua cifra.');
   const baseRevision=prior?prior.baseRevision:existing?.localEditToken&&head?.opId===existing.localEditToken?head.revision:existing?.revision||null;
   const changedFields=[...new Set([...(prior?.changedFields||[]),...['title','artist','capo','category'].filter(k=>!existing||value[k]!== (k==='category'?existing.category||'':existing[k]))])],changedVersions=[...new Set([...(prior?.changedVersions||[]),...Object.keys(values.copyVersions||values.applyVersions||{[values.version]:value.versions[values.version]}).filter(version=>!existing||JSON.stringify(existing.versions[version])!==JSON.stringify(value.versions[version]))])];
   if(existing&&baseRevision!==null&&changedFields.includes('capo')){
    const capKey=id+'/capo/',cap=data.changes.find(c=>c.id===capKey);stores.changes.put({id:capKey,songId:id,kind:'capo',title:value.title,base:cap?cap.base:existing.capo||0,value:value.capo,opId:crypto.randomUUID(),editorId:typeof bandSession!=='undefined'?bandSession?.user.id:null,updatedAt:Date.now(),state:'pending'});changedFields.splice(changedFields.indexOf('capo'),1);
   }
   const record=cached||{id,editor:existing?cultSongValue(existing):value};if(!cached&&existing)record.editor.revision=existing.revision;
   record.savedAt=Date.now();stores.songDrafts.put(record);
   if(changedFields.length||changedVersions.length||!existing)stores.changes.put({id:key,songId:id,kind:'song',title:value.title,base:prior?prior.base:existing?cultSongValue(existing):null,baseRevision,value,changedFields,changedVersions,opId:crypto.randomUUID(),editorId:typeof bandSession!=='undefined'?bandSession?.user.id:null,updatedAt:Date.now(),state:'pending'});
   return {id};
  });cultSync.changed();void cultSync.sync();return result;
 },
 overlay(parts,data,change){
  const id=change.songId,editor=this.apply(parts[1]==='open-song-sync'?data:change.base,change);
  if(parts[1]==='open-song-sync'&&parts[2]===id){Object.assign(data,editor);return;}
  if(parts[1]==='church'&&parts[2]==='home'){
   if(!parts[3]){data.songs||=[];const index=data.songs.findIndex(s=>s.id===id),choice=this.choice(editor,data.songs[index]);if(index<0)data.songs.push(choice);else data.songs[index]=choice;}
   else if(parts[4]===id&&parts[3]==='song')Object.assign(data,this.reader(editor,data));
   else if(parts[4]===id&&parts[3]==='studio')Object.assign(data,this.studio(editor,data));
  }else if(parts[1]==='open-plans'){
   data.songs||=[];const existing=data.songs.find(s=>s.id===id);if(existing)Object.assign(existing,this.choice(editor,existing));else data.songs.push(this.choice(editor));
   for(const plan of data.plan?[data.plan]:data.plans||[])for(const item of plan.items)if(item.songId===id){item.title=editor.title;item.artist=editor.artist;if(item.materials){item.materials.chart=this.choice(editor).materials.chart;item.materials.complete=item.materials.chart.ready&&item.materials.key.ready&&item.materials.capo.ready&&item.materials.audio.ready;}}
  }
 },
 acceptEditor(data,stores,editor,serverRevision){
  if(typeof cultPrint!=='undefined')cultPrint.acceptEditor(data,stores,editor,serverRevision);
  const record=data.songDrafts.find(s=>s.id===editor.id)||{id:editor.id};record.editor=editor;record.reader=this.reader(editor,record.reader);record.studio=this.studio(editor,record.studio);record.savedAt=Date.now();stores.songDrafts.put(record);
  for(const bundle of data.plans){const full=bundle.songs.find(s=>s.id===editor.id);if(full){full.reader=this.reader(editor,full.reader);full.studio=this.studio(editor,full.studio);}this.overlay(['','open-plans'],{plan:bundle.plan,songs:bundle.choices},{songId:editor.id,kind:'song',base:editor,baseRevision:editor.revision,value:editor,changedFields:[],changedVersions:[]});stores.plans.put(bundle);}
  for(const draft of data.drafts){for(const item of draft.plan.items)if(item.songId===editor.id){item.title=editor.title;item.artist=editor.artist;}stores.drafts.put(draft);}
  for(const catalog of data.catalog){const index=catalog.songs.findIndex(s=>s.id===editor.id),choice=this.choice(editor,catalog.songs[index]);if(index<0)catalog.songs.push(choice);else catalog.songs[index]=choice;stores.catalog.put(catalog);}
 },
 accept(data,stores,sent,result){
  const current=data.changes.find(c=>c.id===sent.id),head=data.heads.find(h=>h.id===sent.id);if(head?.serverRevision>result.serverRevision){if(current?.opId===sent.opId)stores.changes.delete(sent.id);return;}
  this.acceptEditor(data,stores,result.value,result.serverRevision);stores.heads.put({id:sent.id,value:result.value,revision:result.revision,serverRevision:result.serverRevision,opId:sent.opId});
  if(current?.opId===sent.opId)stores.changes.delete(sent.id);else if(current&&current.baseRevision===sent.baseRevision)stores.changes.put({...current,base:cultSongValue(result.value),baseRevision:result.revision});
 },
 acceptSetting(data,stores,change){if(typeof cultPrint!=='undefined')cultPrint.acceptSetting(data,stores,change);for(const record of data.songDrafts)if(record.id===change.songId){if(record.editor){if(change.kind==='tone')record.editor.target=change.value;if(change.kind==='capo')record.editor.capo=change.value;}if(record.reader)cultOverlaySetting(['','church','home','song',record.id],record.reader,change);if(record.studio)cultOverlaySetting(['','church','home','studio',record.id],record.studio,change);stores.songDrafts.put(record);}},
 resolveIn(data,stores,current,choice){
  if(choice==='local'){if(current.state!=='conflict')throw Error('Confira o conflito antes de escolher.');stores.changes.put({...current,base:cultSongValue(current.remote),baseRevision:current.remoteRevision,state:'pending',opId:crypto.randomUUID()});}
  else if(choice==='remote'){stores.archive.put({...current,id:crypto.randomUUID(),archivedAt:Date.now()});if(current.state==='conflict'){this.acceptEditor(data,stores,current.remote,current.remoteServerRevision);stores.heads.put({id:current.id,value:current.remote,revision:current.remoteRevision,serverRevision:current.remoteServerRevision,opId:crypto.randomUUID()});}else stores.songDrafts.delete(current.songId);stores.changes.delete(current.id);}
  else if(choice==='retry')stores.changes.put({...current,state:'pending'});
 },
 async reapply(saved){const editor=await cultOnline('/open-song-sync/'+encodeURIComponent(saved.songId)),version=saved.changedVersions[0]||editor.version;return this.queue(editor,{title:saved.changedFields.includes('title')?saved.value.title:editor.title,artist:saved.changedFields.includes('artist')?saved.value.artist:editor.artist,capo:saved.changedFields.includes('capo')?saved.value.capo:editor.capo,category:saved.changedFields.includes('category')?saved.value.category:editor.category,version,...(saved.value.versions[version]||editor.versions[version]),applyVersions:Object.fromEntries(saved.changedVersions.map(id=>[id,saved.value.versions[id]]))});},
 async copy(saved){const version=saved.value.version;return this.queue(null,{title:(saved.value.title+' (cópia)').slice(0,250),artist:saved.value.artist,capo:saved.value.capo,category:saved.value.category,version,target:saved.value.target,...saved.value.versions[version],copyVersions:saved.value.versions});}
};
