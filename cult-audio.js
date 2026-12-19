// Only verified public church audio is retained. The studio still obtains a fresh
// manifest before using these immutable media IDs; mixes never come from cache.
const cultAudioCache={
 name:'louvor-cult-audio-v1',limit:1024*1024*1024,
 key:record=>'/__louvor_cult_audio__/'+encodeURIComponent(record.id)+'?size='+(record.size||0),
 async read(record){
  if(typeof caches==='undefined')return null;
  const response=await (await caches.open(this.name)).match(this.key(record));
  if(!response||response.headers.get('x-louvor-verified')!=='1')return null;
  const blob=await response.blob();return blob.size>0&&(!record.size||blob.size===record.size)?blob:null;
 },
 async save(record,blob){
  if(typeof caches==='undefined')throw Error('Este navegador não permite guardar os áudios. Abra o Louvor no Safari ou Chrome.');
  const cache=await caches.open(this.name);let used=0;
  for(const key of await cache.keys())if(key.url!==new URL(this.key(record),location.origin).href){const response=await cache.match(key);used+=Number(response.headers.get('x-louvor-bytes')||0);}
  if(used+blob.size>this.limit)throw Error('O limite de 1 GB de áudios preparados foi atingido. Libere os áudios preparados e tente novamente.');
  try{await cache.put(this.key(record),new Response(blob,{headers:{'content-type':blob.type||'application/octet-stream','x-louvor-verified':'1','x-louvor-bytes':String(blob.size)}}));}
  catch{throw Error('Não foi possível guardar o áudio neste aparelho. Confira o espaço livre e tente novamente.');}
 },
 async clear(){if(typeof caches!=='undefined')await caches.delete(this.name);}
};
async function downloadCultAudio(record,signal,progress){
 const response=await fetch('/api/band/church/home/audio/'+encodeURIComponent(record.id),{credentials:'omit',signal,cache:'no-store'});
 if(!response.ok)throw Error('Não foi possível baixar '+record.name+'. Tente novamente.');
 const total=record.size||Number(response.headers.get('content-length'))||0;
 if(!response.body){const blob=await response.blob();progress(blob.size,total);return blob;}
 const reader=response.body.getReader(),chunks=[];let loaded=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;chunks.push(value);loaded+=value.byteLength;progress(loaded,total);if(loaded>50*1024*1024)throw Error('Esta faixa ultrapassa o limite de 50 MB.');}}
 catch(error){await reader.cancel().catch(()=>{});throw error;}
 return new Blob(chunks,{type:response.headers.get('content-type')||'application/octet-stream'});
}
async function verifyCultAudio(blob,signal){
 const decoder=new OfflineAudioContext(1,1,8000),buffer=await decoder.decodeAudioData(await blob.arrayBuffer());
 if(signal.aborted)throw new DOMException('Preparação cancelada.','AbortError');
 if(!Number.isFinite(buffer.duration)||buffer.duration<=0||buffer.duration>3600)throw Error('Áudio inválido ou com duração acima de uma hora.');
}
// Dependencies keep preparation, retries and cancellation testable without UI.
async function prepareCult(plan,{manifest,read,download,verify,save,refreshPlan,update},signal,{inspect=false}={}){
 const abort=()=>{if(signal.aborted)throw new DOMException('Preparação cancelada.','AbortError');};
 const states=new Map(),unique=[...new Map(plan.items.map(item=>[item.songId,item])).values()],signatures=new Map(),manifests=new Map();
 const signature=data=>JSON.stringify(data.records.map(r=>[r.id,r.size||0]).sort((a,b)=>a[0].localeCompare(b[0])));
 const report=(id,value)=>{abort();states.set(id,value);update(new Map(states));};
 for(const item of unique){
  abort();report(item.songId,{state:'checking',label:'Conferindo arquivos…'});
  try{
   const materials=item.materials;
   if(!materials.chart.ready||!materials.key.ready||!materials.capo.ready)throw Error('Confira a cifra, o tom e o capotraste antes de tocar.');
   if(materials.audio.missing)throw Error(materials.audio.label);
   const data=await manifest(item.songId,signal);abort();signatures.set(item.songId,signature(data));
   if(!data.records.length){if(item.audioCount>0)throw Error('As faixas não estão mais disponíveis. Atualize o repertório.');report(item.songId,{state:'live',label:'Ao vivo · sem multitrack'});continue;}
   let complete=0;
   for(const record of data.records){
    abort();let blob=await read(record);abort();
    if(!blob){
     if(inspect){report(item.songId,{state:'waiting',label:'Áudios ainda não preparados neste aparelho'});break;}
     const label='Faixa '+(complete+1)+' de '+data.records.length+' · '+record.name;
     report(item.songId,{state:'loading',label,percent:0});
     blob=await download(record,signal,(loaded,total)=>report(item.songId,{state:'loading',label,percent:total?Math.min(99,Math.round(loaded/total*100)):null}));abort();
     if(!blob.size||record.size&&blob.size!==record.size)throw Error('O arquivo '+record.name+' chegou incompleto. Tente novamente.');
     report(item.songId,{state:'checking',label:'Conferindo áudio · '+record.name});
     await verify(blob,signal);abort();await save(record,blob);abort();
    }
    complete++;
   }
   if(complete===data.records.length)report(item.songId,{state:'ready',label:complete+' faixa(s) carregada(s) e conferida(s)'});
  }catch(error){abort();report(item.songId,{state:'error',label:error.message});}
 }
 abort();
 // Do not certify an old sequence or a set of audio files that changed mid-run.
 const latest=await refreshPlan(signal);abort();
 if(JSON.stringify(latest)!==JSON.stringify(plan))throw Error('O repertório ou seus materiais mudaram durante a preparação. Atualize a página e prepare novamente.');
 for(const [id,state] of states)if(state.state==='ready'||state.state==='live'){
  const fresh=await manifest(id,signal);abort();manifests.set(id,fresh);if(signature(fresh)!==signatures.get(id))report(id,{state:'error',label:'As faixas mudaram durante a preparação. Prepare novamente.'});
 }
 return {states,manifests,ready:plan.items.length>0&&plan.items.every(item=>['ready','live'].includes(states.get(item.songId)?.state))};
}
