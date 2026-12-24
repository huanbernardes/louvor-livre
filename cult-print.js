// Only printable data is cached; account state, notes and audio stay out.
const cultPrint={
 async editor(id){const source=(await cultSync.list('printSources')).find(r=>r.id==='home'),song=source?.data.songs.find(s=>s.id===id);if(!song)return null;const plain=v=>decode(v.pre.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,'')),version=song.version,other=version==='main'?'simple':'main';return cultSongSync.editorFromReader({...song,key:song.versions[version].key,chart:plain(song.versions[version]),versionName:version==='simple'?'Simplificada':'Principal',alternative:song.versions[other]?{name:other==='simple'?'Simplificada':'Principal',key:song.versions[other].key,chart:plain(song.versions[other])}:undefined});},
 song(editor){return {id:editor.id,title:editor.title,artist:editor.artist||'',category:editor.category||'',path:'',tag:'',version:editor.version,target:editor.target||'',capo:editor.capo||0,versions:Object.fromEntries(Object.entries(editor.versions).map(([id,v])=>[id,{key:v.key,pre:encodeChart(v.chart)}]))};},
 fromReader(reader){const version=reader.versionName==='Simplificada'?'simple':'main',versions={[version]:{key:reader.key,pre:encodeChart(reader.chart||'')}};if(reader.alternative)versions[reader.alternative.name==='Simplificada'?'simple':'main']={key:reader.alternative.key,pre:encodeChart(reader.alternative.chart||'')};return {id:reader.id,title:reader.title,artist:reader.artist||'',category:reader.category||'',path:'',tag:'',version,target:reader.target,capo:reader.capo||0,versions};},
 acceptEditor(data,stores,editor,serverRevision){for(const record of data.printSources){const i=record.data.songs.findIndex(s=>s.id===editor.id),song=this.song(editor);if(i<0)record.data.songs.push(song);else record.data.songs[i]=song;record.data.revision=Math.max(record.data.revision||0,serverRevision||0);stores.printSources.put(record);}},
 acceptSetting(data,stores,change){if(!['tone','capo'].includes(change.kind))return;for(const record of data.printSources){const song=record.data.songs.find(s=>s.id===change.songId);if(song)song[change.kind==='tone'?'target':'capo']=change.value;for(const p of record.data.plans)for(const item of p.items)if(item.songId===change.songId)item[change.kind==='tone'?'key':'capo']=change.value;record.data.revision=Math.max(record.data.revision||0,change.serverRevision||0);stores.printSources.put(record);}},
 async read(){
  let online=false,cacheError='';
  try{
   if(navigator.onLine===false)throw new TypeError('Sem conexão');
   const requestedAt=Date.now();let data=await cultOnline('/church/home/print');online=true;
   try{data=await cultSync.tx((local,stores)=>{const current=local.printSources.find(r=>r.id==='home');if((current?.data.revision||0)>(data.revision||0))return current.data;stores.printSources.put({id:'home',data,savedAt:requestedAt});return data;});}catch{cacheError='Não foi possível guardar uma cópia nova para impressão. Confira o espaço disponível no aparelho.';}
   return {data:await this.local(data,requestedAt),offline:false,cacheError};
  }catch(error){if(online||error.status&&error.status<500)throw error;const saved=(await cultSync.list('printSources')).find(r=>r.id==='home');return {data:await this.local(saved?.data,saved?.savedAt||0),offline:true};}
 },
 async local(snapshot={songs:[],plans:[]},savedAt=0){
  const [bundles,records,local]=await Promise.all([cultOffline.all(),cultSync.list('songDrafts'),cultPlanSync.localData()]),songs=new Map(snapshot.songs.map(s=>[s.id,{song:structuredClone(s),at:savedAt}]));
  const put=(song,at)=>{if(!songs.has(song.id)||at>=songs.get(song.id).at)songs.set(song.id,{song,at});};
  for(const b of bundles)for(const full of b.songs)put(this.fromReader(full.reader),b.savedAt);
  for(const r of records)if(r.editor||r.reader)put(r.editor?this.song(r.editor):this.fromReader(r.reader),r.savedAt);
  for(const c of local.changes.filter(c=>c.kind==='song')){const previous=songs.get(c.songId)?.song,editor=cultSongSync.apply(c.base,c);put({...this.song(editor),target:previous?.target??editor.target,capo:previous?.capo??editor.capo},Infinity);}
  for(const c of local.changes)if(['tone','capo'].includes(c.kind)){const s=songs.get(c.songId)?.song;if(s)s[c.kind==='tone'?'target':'capo']=c.value;}
  const plans=new Map(snapshot.plans.map(p=>[p.id,structuredClone(p)]));
  for(const p of local.plans)if(p.savedAt>=savedAt||local.changes.some(c=>c.kind==='plan'&&c.songId===p.plan.id))plans.set(p.plan.id,structuredClone(p.plan));
  for(const p of plans.values())p.items=p.items.map(item=>{const s=songs.get(item.songId)?.song,own=bundles.find(b=>b.id===p.id&&b.savedAt>=savedAt)?.songs.find(full=>full.id===item.songId),scoped=own?this.fromReader(own.reader):s;if(s&&scoped)for(const [id,v] of Object.entries(scoped.versions))s.versions[id]||=v;let key=scoped?.target||item.key||scoped?.versions[scoped.version]?.key||'',capo=scoped?.capo??item.capo??0;for(const c of local.changes)if(c.songId===item.songId){if(c.kind==='tone')key=c.value;if(c.kind==='capo')capo=c.value;}return {...item,version:scoped?.version||item.version||'main',key,capo,note:''};});
  // Keep missing entries visible so a partially cached repertoire cannot print silently incomplete.
  for(const p of plans.values())for(const i of p.items)if(!songs.has(i.songId))songs.set(i.songId,{song:{id:i.songId,title:i.title||'Música não armazenada',artist:'',version:i.version,target:i.key,capo:i.capo,versions:{[i.version]:{key:i.key,pre:''}}},at:0});
  return {songs:[...songs.values()].map(v=>v.song),plans:[...plans.values()]};
 }
};
