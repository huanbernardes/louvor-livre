let bandSession=null,bandRevision=0,bandSnapshot=null,bandTimer,bandChannel='band',bandUnread=0,bandPageGeneration=0;
async function bandApi(route,options={}){
 if(bandSession?.offline){if((options.method||'GET')!=='GET')throw Error('Ensaio offline: alterações e envios exigem internet.');if(route==='/state')return bandSnapshot;if(route.startsWith('/media?'))return offlineTracks(new URL('https://local'+route).searchParams.get('songId'));if(route==='/media-index')return (await offlineAll('songs')).filter(s=>s.scope===offlineScope(bandSession)).map(s=>({songId:s.songId,count:s.records.filter((r,i)=>r.purpose!=='guide-sample'&&s.keys[i]).length}));throw Error('Este recurso exige internet.');}
 const opts={credentials:'same-origin',...options};if(opts.body&&!(opts.body instanceof FormData)){opts.headers={'content-type':'application/json',...opts.headers};opts.body=JSON.stringify(opts.body)}
 const answer=await fetch('/api/band'+route,opts);let data;try{data=await answer.json()}catch{throw Error('O modo banda exige o servidor Node.js deste projeto. Execute npm start.')}if(!answer.ok)throw Error(data.error||'Não foi possível acessar a banda.');return data;
}
async function loadBand(){const expected=bandSession,snapshot=await bandApi('/state');if(bandSession!==expected)return null;validate(snapshot.state);bandSnapshot=snapshot;bandRevision=snapshot.revision;db=snapshot.state;storageFault=false;return snapshot}
async function initializeBand(){
 if(location.protocol==='file:')return;
 let session;
 try{
  if(localStorage.getItem('louvor.offline.logoutPending')){
   const logout=await fetch('/api/band/logout',{method:'POST',credentials:'same-origin'});
   if(!logout.ok&&logout.status!==401)return;
   localStorage.removeItem('louvor.offline.logoutPending');
  }
  const response=await fetch('/api/band/session');
  if(response.status===401){
   if(typeof setlistStore!=='undefined')setlistStore.clearOfflineAccount();
   await offlineForget().catch(()=>{});
   return;
  }
  if(!response.ok)throw Error('Servidor indisponível.');
  session=await response.json();
  if(!session.user)return;
 }catch(error){
  if(!bandSession){
   try{if(await offlineRestore()){notice('Ensaio offline: usando as músicas baixadas neste aparelho.');return}}catch{}
   if(typeof setlistStore!=='undefined'&&setlistStore.restoreOfflineAccount())return;
   notice('Não foi possível confirmar a sessão. '+error.message);
  }
  return;
 }
 if(bandSession?.user.id!==session.user.id||bandSession.offline){
  bandSnapshot=null;
  bandRevision=0;
  db=emptyState();
 }
 bandSession=session;
 await offlineBindIdentity(session).catch(()=>{});
 try{
  await loadBand();
 }catch(error){
  if(bandSession===session)notice('Conta conectada. Não foi possível carregar a biblioteca da banda. '+error.message);
  return session;
 }
 await offlineRefreshAccess(session).catch(()=>{});
 return session;
}
async function bandCommit(change,active=()=>true){
 try{if(!active())return false;if(!bandSnapshot)throw Error('Atualize a biblioteca da banda antes de editar.');if(bandSession.role!=='leader')throw Error('Somente o líder edita músicas, equipe e escalas compartilhadas.');const next=structuredClone(db);change(next);validate(next);const result=await bandApi('/state',{method:'PUT',body:{state:next,revision:bandRevision}});db=validate(result.state);bandRevision=result.revision;return true}catch(e){notice(e.message);return false}
}
function stopCommunity(){bandPageGeneration++;clearInterval(bandTimer);bandTimer=undefined}
function importLocalSongs(){
 let local;try{local=validate(JSON.parse(localStorage.getItem(storageKey)))}catch{notice('Não há uma biblioteca local válida para importar.');return}
 confirmAction('Trazer cifras locais?',`Adicionar ${local.songs.filter(s=>!db.songs.some(x=>x.id===s.id)).length} música(s) à banda? Os áudios locais permanecem neste navegador.`,()=>finish(n=>{for(const song of local.songs)if(!n.songs.some(s=>s.id===song.id))n.songs.push(song)}), 'Adicionar músicas');
}
function monthlyPlans(){
 form('Programar o mês',field('Mês','month',nowDate().slice(0,7),'type="month" required')+field('Nome dos encontros','title','Culto de domingo','required maxlength="150"')+picker('Dia da semana','weekday',['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'].map((s,i)=>opt(i,s,0)).join(''))+field('Horário','time','19:00','type="time" required')+'<p>Os encontros começam com o repertório vazio. Integrantes indisponíveis ficam fora da escala daquele dia.</p>'+db.people.map(p=>`<label class="check"><input type="checkbox" name="member" value="${p.id}">${esc(p.name)}</label>`).join(''),async(f,el)=>{const selected=new FormData(el).getAll('member');await finish(n=>{const [year,month]=f.month.split('-').map(Number);for(let day=1;day<=31;day++){const date=new Date(year,month-1,day,12);if(date.getMonth()!==month-1)break;if(date.getDay()!==Number(f.weekday))continue;const iso=f.month+'-'+String(day).padStart(2,'0');if(n.plans.some(p=>p.date===iso&&p.time===f.time))continue;n.plans.push({id:uid(),title:f.title.trim(),type:'Culto',date:iso,time:f.time,notes:'',items:[],team:selected.filter(id=>!bandSnapshot.availability.some(a=>a.userId===id&&a.date===iso))})}},'cultos')},'Criar encontros');
}
function reaperQuote(value){return '"'+String(value).replace(/["\\\r\n]/g,'_')+'"'}
function makeReaperProject(entries){
 let offset=0;const lines=['<REAPER_PROJECT 0.1 7.0 1','  SAMPLERATE 48000'];
 for(const entry of entries){
  for(const section of entry.sections||[]){const id=lines.length+1;lines.push('  MARKER '+id+' '+(offset+section.start)+' '+reaperQuote(section.name)+' 1','  MARKER '+id+' '+(offset+section.end)+' "" 0')}
  for(const track of entry.tracks){
   lines.push('  <TRACK','    NAME '+reaperQuote(entry.title+' · '+track.name));
   for(const clip of track.clips||[{start:0,offset:0,duration:entry.duration,gain:1}])lines.push('    <ITEM','      POSITION '+(offset+clip.start),'      SOFFS '+clip.offset,'      LENGTH '+clip.duration,'      VOLPAN '+clip.gain+' 0 1 -1','      <SOURCE '+(track.file.endsWith('.wav')?'WAVE':'MP3'),'        FILE '+reaperQuote(track.file),'      >','    >');
   lines.push('  >');
  }
  offset+=entry.duration+12;
 }
 lines.push('>');return lines.join('\n');
}
async function exportReaper(program){
 if(!program?.items.length)throw Error('Adicione músicas ao repertório primeiro.');const entries=[];
 notice('Preparando o projeto. Permita vários downloads neste navegador.');
 const context=new AudioContext();try{for(let i=0;i<program.items.length;i++){const song=forItem(program.items[i]),records=await studioTracks(song.id),entry={title:song.title,tracks:[],duration:0,sections:song.studio?.sections||[]};for(let j=0;j<records.length;j++){const record=records[j];if(record.purpose==='guide-sample'||(record.purpose==='guide-render'&&!voiceGuideState(song,records).valid))continue;const blob=await studioBlob(record),buffer=await context.decodeAudioData(await blob.arrayBuffer());const clips=record.edits?.clips||[{start:0,offset:0,duration:buffer.duration,gain:1}];entry.duration=Math.max(entry.duration,...clips.map(c=>c.start+c.duration));const file='musica-'+(i+1)+'-faixa-'+(j+1)+'.wav';saveBlob(studioWav(buffer),file);entry.tracks.push({name:record.name,file,clips})}if(!entry.tracks.length)throw Error('A música '+song.title+' não tem faixas acessíveis.');entries.push(entry)}saveBlob(new Blob([makeReaperProject(entries)],{type:'text/plain'}),'Louvor-Livre.rpp');notice('Guarde o RPP e os arquivos WAV na mesma pasta. O projeto usa os tons originais dos áudios.')}finally{await context.close()}
}
function studioWav(buffer,scale=1){const channels=buffer.numberOfChannels,length=buffer.length,bytes=new ArrayBuffer(44+length*channels*2),view=new DataView(bytes),word=(at,s)=>[...s].forEach((c,i)=>view.setUint8(at+i,c.charCodeAt(0)));word(0,'RIFF');view.setUint32(4,bytes.byteLength-8,true);word(8,'WAVE');word(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,channels,true);view.setUint32(24,buffer.sampleRate,true);view.setUint32(28,buffer.sampleRate*channels*2,true);view.setUint16(32,channels*2,true);view.setUint16(34,16,true);word(36,'data');view.setUint32(40,length*channels*2,true);for(let ch=0;ch<channels;ch++){const data=buffer.getChannelData(ch);for(let i=0;i<length;i++){const n=Math.max(-1,Math.min(1,data[i]*scale));view.setInt16(44+(i*channels+ch)*2,n<0?n*32768:n*32767,true)}}return new Blob([bytes],{type:'audio/wav'})}
