const portableHeaderLimit=24*1024*1024;
async function exportService(p){
 const songIds=new Set(p.items.map(i=>i.songId));
 const data={format:3,plans:[p],songs:db.songs.filter(s=>songIds.has(s.id)),people:db.people.filter(person=>p.team.includes(person.id))};
 const tracks=[],blobs=[];
 for(const song of data.songs){
  const records=await studioTracks(song.id);
  if(song.studio?.package?.tracks.some(t=>!records.some(r=>r.id===t.id)))throw Error('Faixa ausente em '+song.title+'. Confira o repertório.');
  const scope=bandSession?.band.id||'local';
  const order=JSON.parse(localStorage.getItem('louvor.trackOrder.'+scope+'.'+song.id)||'[]');
  for(const record of records){
   const blob=await studioBlob(record);
   if(!blob.size)throw Error('Arquivo vazio: '+record.name);
   const rank=order.indexOf(record.id);
   const mix=JSON.parse(localStorage.getItem('louvor.mix.'+scope+'.'+song.id+'.'+record.id)||'null')||record.portableMix;
   const {id,name,purpose,singer,vocal,approved,edits,editRevision}=record;
   tracks.push({id,songId:song.id,name,purpose,singer,vocal,approved,edits,editRevision,portableMix:mix,portableRank:rank<0?record.portableRank:rank,size:blob.size,type:blob.type});
   blobs.push(blob);
  }
 }
 const header=new TextEncoder().encode(JSON.stringify({version:1,data,tracks}));
 if(header.length>portableHeaderLimit)throw Error('Programação muito grande para exportar.');
 const length=new ArrayBuffer(4);new DataView(length).setUint32(0,header.length);
 saveBlob(new Blob([length,header,...blobs]),p.title+'.louvor');
}
async function importService(file){
 const fail=()=>{throw Error('Arquivo de culto incompleto ou inválido.')};
 if(file.size<4)fail();
 const size=new DataView(await file.slice(0,4).arrayBuffer()).getUint32(0);
 if(size>portableHeaderLimit||4+size>file.size)fail();
 const {version,data,tracks}=JSON.parse(await file.slice(4,4+size).text());
 if(version!==1||!Array.isArray(tracks)||data?.plans?.length!==1)fail();
 validate(data);
 const songs=new Map(data.songs.map(s=>[s.id,uid()])),ids=new Map(),people=new Map();
 let offset=4+size;
 for(const t of tracks){
  if(!songs.has(t.songId)||typeof t.id!=='string'||ids.has(t.id)||typeof t.name!=='string'||!t.name||t.name.length>500||!Number.isSafeInteger(t.size)||t.size<=0||t.size>studioAudioLimit(false)||offset+t.size>file.size)fail();
  ids.set(t.id,uid());t.blob=file.slice(offset,offset+t.size,typeof t.type==='string'?t.type:'');offset+=t.size;
 }
 if(offset!==file.size)fail();
 const aligned=new Set();
 for(const song of data.songs){
  const originalTracks=tracks.filter(t=>t.songId===song.id);
  if(song.studio?.guide?.signature===voiceGuideSignature(song,originalTracks))aligned.add(song);
  const own=new Set(originalTracks.map(t=>t.id));
  for(const t of song.studio?.package?.tracks||[]){if(!own.has(t.id))fail();t.id=ids.get(t.id)}
  song.id=songs.get(song.id);
  const guide=song.studio?.guide,grid=song.studio?.grid;
  if(grid?.source)grid.source=ids.get(grid.source)||grid.source;
  if(guide){guide.renderId=ids.get(guide.renderId)||guide.renderId;for(const cue of guide.cues)cue.assetId=ids.get(cue.assetId)||cue.assetId}
 }
 for(const t of tracks){t.songId=songs.get(t.songId);t.id=ids.get(t.id)}
 for(const song of data.songs)if(song.studio?.guide)song.studio.guide.signature=aligned.has(song)?voiceGuideSignature(song,tracks.filter(t=>t.songId===song.id)):'';
 for(const person of data.people){people.set(person.id,uid());person.id=people.get(person.id)}
 const p=data.plans[0];p.id=uid();p.team=p.team.map(id=>people.get(id));
 for(const item of p.items)item.songId=songs.get(item.songId);
 validate(data);
 if(bandSession)throw Error('Abra a biblioteca local para importar o culto.');
 if(tracks.length)await localAudio('readwrite',store=>{for(const t of tracks)store.add(t);return {}});
 let saved=false;
 try{saved=await commit(n=>{n.songs.push(...data.songs);n.people.push(...data.people);n.plans.push(p)},()=>!bandSession)}
 finally{if(!saved&&tracks.length)await localAudio('readwrite',store=>{for(const t of tracks)store.delete(t.id);return {}})}
 if(!saved)throw Error('Não foi possível salvar o culto no aparelho.');
 location.hash='cultos/'+p.id;
}
function portableServiceButton(p){
 const button=document.createElement('button');
 button.textContent=p?'Exportar culto':'Importar culto';
 if(!p&&bandSession)return;
 (main.querySelector('.tools')||main.querySelector('.panelhead')).append(button);
 async function run(work){button.disabled=true;try{await work()}catch(e){notice(e.message)}finally{button.disabled=false}}
 button.onclick=()=>{
  if(p){void run(()=>exportService(p));return}
  const input=document.createElement('input');input.type='file';input.accept='.louvor';
  input.onchange=()=>{if(input.files.length)void run(()=>importService(input.files[0]))};input.click();
 };
}
