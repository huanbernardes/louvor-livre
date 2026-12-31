const storageKey='louvor.ministerio.v3';
const backupByteLimit=16_000_000;
function checkBackupSize(bytes){
 if(bytes>backupByteLimit)throw Error('Arquivo grande demais. O limite do backup é 16.000.000 bytes.');
}
function serializeBackup(data){
 const raw=JSON.stringify(data);
 checkBackupSize(new Blob([raw]).size);
 return raw;
}
const uid=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const chordPattern=/^[A-G][#b]?(?:(?:maj|min|sus|dim|aug|add|omit|maj7|m|M|º|°|ø|[0-9#b+()\-]|\/(?=\d))*)(?:\/[A-G][#b]?)?$/;
function encodeChart(raw,marks=[],editing=false){
 let offset=0,markIndex=0;
 const text=raw.replace(/[\u200b-\u200d\ufeff]/g,'').replace(/\r/g,'');
 const html=text.split('\n').map(line=>{
   const section=line.match(/^\s*\[[^\]]+\]\s*/)?.[0]||'';
   const parts=line.slice(section.length).trim().split(/\s+/);
   const chordLine=parts.some(p=>chordPattern.test(p))&&parts.every(p=>chordPattern.test(p)||/^[()|:%·-]+$/.test(p));
   const spans=[];
   if(chordLine)for(const m of line.slice(section.length).matchAll(/\S+/g)){if(chordPattern.test(m[0]))spans.push([section.length+m.index,section.length+m.index+m[0].length])}
   while(markIndex<marks.length&&marks[markIndex][0]<offset+line.length){
    const [a,b]=marks[markIndex++];if(a>=offset&&b<=offset+line.length&&chordPattern.test(line.slice(a-offset,b-offset)))spans.push([a-offset,b-offset]);
   }
   offset+=line.length+1;let end=0,result='';
   for(const [a,b] of spans.sort((x,y)=>x[0]-y[0])){if(a<end)continue;result+=esc(line.slice(end,a))+'<b>'+esc(line.slice(a,b))+'</b>';end=b}
   return result+esc(line.slice(end));
 }).join('\n');
 return editing?html:html.replace(/\t/g,'    ').trimEnd();
}
const keys=['C','Db','D','Eb','E','F','F#','G','Ab','A','Bb','B','C#','D#','Gb','G#','A#'];
const allKeys=keys.concat(keys.map(k=>k+'m'));
const keyOK=k=>/^[A-G][#b]?m?$/.test(k);
function demo(id,title,key,style,body){return {id,path:'',title,artist:'Louvor em Partes · Exemplo',tag:style,version:'main',target:key,versions:{main:{key,pre:encodeChart(body)}}}}
function initialState(){
 let prior=[];
 try{prior=JSON.parse(localStorage.getItem('louvor.score.v2'))||[]}catch{}
 const songs=Array.isArray(prior)?prior.filter(s=>s?.versions?.[s.version]?.pre&&s.path).map(s=>({...s,id:uid(),tag:''})):[];
 if(!songs.length)songs.push(
 demo('ex-chegada','Canto de chegada','G','Abertura','[Introdução]\nG    D    Em    C\n\n[Verso]\nG                      D\nTrazemos nossas vozes para este lugar\nEm                     C\nReunidos em Teu nome, vamos Te louvar\n\n[Refrão]\nC              G\nRecebe o nosso canto\nD                G\nRecebe o nosso louvor'),
 demo('ex-mesa','À mesma mesa','D','Comunhão','[Verso]\nD                   G\nÀ mesma mesa há espaço para nós\nBm                  A\nO pão que repartimos une a nossa voz\n\n[Refrão]\nG             D\nEm cada gesto de amor\nA                D\nLembramos de Ti, Senhor'),
 demo('ex-envio','Passos de paz','C','Encerramento','[Refrão]\nC                    F\nGuia nossos passos ao sairmos daqui\nAm                    G\nQue a paz desta casa caminhe conosco\nF              G      C\nE o nosso canto fale de Ti'));
 return {format:3,songs,plans:[],people:[]};
}
function validate(data){
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const str=(v,max)=>typeof v==='string'&&v.length<=max;
 const id=v=>typeof v==='string'&&/^[\w-]{1,100}$/.test(v);
 const unique=a=>Array.isArray(a)&&a.every(x=>obj(x)&&id(x.id))&&new Set(a.map(x=>x.id)).size===a.length;
 if(!obj(data)||data.format!==3||![data.songs,data.plans,data.people].every(unique))throw Error('Escolha um backup do Louvor em Partes.');
 const songIds=new Set(data.songs.map(s=>s.id)), peopleIds=new Set(data.people.map(s=>s.id));
 const goodKey=v=>typeof v==='string'&&(v===''||keyOK(v));
 const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().startsWith(v+'T');
 for(const s of data.songs){
   if(s.privateChartSource!==undefined){const source=s.privateChartSource;if(!obj(source)||source.provider!=='cifralize'||source.scope!=='church-private'||!str(source.url,1000)||!/^https:\/\/www\.cifralize\.com\.br\/[a-z0-9-]+\/[a-z0-9-]+\/?$/.test(source.url))throw Error('Fonte privada da cifra inválida.');}
   if(s.albumTitle!==undefined&&(!str(s.albumTitle,250)))throw Error('Álbum inválido no arquivo.');
   if(s.cover!==undefined&&(!str(s.cover,180000)||s.cover&&!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s.cover)))throw Error('Capa da música inválida.');
   if(s.studio!==undefined&&(!obj(s.studio)||!Array.isArray(s.studio.sections)||s.studio.sections.length>100||s.studio.sections.some((p,i)=>!obj(p)||!Number.isFinite(p.start)||!Number.isFinite(p.end)||p.start<0||p.end<=p.start||p.end>86400||!str(p.name,100)||!str(p.text||'',5000)||(i&&p.start<s.studio.sections[i-1].end))))throw Error('Partes do estúdio inválidas.');
   if(!str(s.title,250)||!s.title.trim()||!str(s.artist,250)||!str(s.tag,100)||s.category!==undefined&&!['','Louvor','Adoração'].includes(s.category)||!str(s.path,500)||(s.path&&!/^\/[\w-]+\/[\w-]+\/$/.test(s.path))||!goodKey(s.target)||!Object.hasOwn(clubViews,s.version)||!obj(s.versions)||!Object.hasOwn(s.versions,s.version))throw Error('Há uma música inválida no arquivo.');
   if(s.studio?.guide!==undefined)validateVoiceGuide(s.studio.guide);
   if(s.studio?.package!==undefined)validatePackageInfo(s.studio.package);
   if(s.studio?.grid!==undefined){const g=s.studio.grid;if(!obj(g)||!Number.isInteger(g.beats)||g.beats<1||g.beats>12||!Number.isFinite(g.offset)||g.offset<0||g.offset>3600)throw Error('Grade de tempo inválida.');if(g.pulses!==undefined&&(!Array.isArray(g.pulses)||g.pulses.length<2||g.pulses.length>24001||g.pulses.some((t,i)=>!Number.isFinite(t)||t<0||t>3600||(i&&t-g.pulses[i-1]<.1199))))throw Error('Batidas da grade inválidas.');if(g.source!==undefined&&(!id(g.source)||!Number.isInteger(g.revision)||g.revision<0))throw Error('Fonte da grade inválida.');}
   if(s.bpm!=null&&(!Number.isInteger(s.bpm)||s.bpm<1||s.bpm>400))throw Error('BPM inválido no arquivo.');
   if(s.capo!=null&&(!Number.isInteger(s.capo)||s.capo<0||s.capo>11))throw Error('Capotraste inválido no arquivo.');
   if(s.youtube!=null&&!str(s.youtube,2000))throw Error('Referência de vídeo inválida no arquivo.');
   if(s.clubView!==undefined&&!Object.hasOwn(clubViews,s.clubView))throw Error('Versão do vínculo inválida.');
   if(s.clubLinks!==undefined&&(!obj(s.clubLinks)||!s.path||Object.entries(s.clubLinks).some(([k,url])=>!Object.hasOwn(clubViews,k)||!str(url,2000)||clubAddress(url)?.base!==s.path||clubAddress(url)?.address!==url)))throw Error('Vínculo do Cifra Club inválido.');
   for(const v of Object.values(s.versions)){
     if(v?.bandNotes!==undefined&&(!unique(v.bandNotes)||v.bandNotes.some(note=>!str(note.label,250)||!note.label.trim()||!Number.isInteger(note.occurrence)||note.occurrence<1||!str(note.text,800)||!note.text.trim())))throw Error('Combinado da banda inválido.');
   }
   for(const [k,v] of Object.entries(s.versions))if(!Object.hasOwn(clubViews,k)||!obj(v)||!str(v.pre,700000)||(!v.pre.trim()&&!s.path&&!s.studio?.package)||!goodKey(v.key))throw Error('Há uma cifra inválida no arquivo.');
 }
 for(const p of data.people)if(!str(p.name,160)||!p.name.trim()||!str(p.role,120))throw Error('Há um integrante inválido.');
 for(const p of data.plans){
   if(p.rehearsed!==undefined&&(!Array.isArray(p.rehearsed)||p.rehearsed.some(value=>!id(value))))throw Error('Preparação do repertório inválida.');
   if(!str(p.title,200)||!p.title.trim()||!['Culto','Ensaio'].includes(p.type)||!validDate(p.date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time)||!str(p.notes,5000)||!unique(p.items)||!Array.isArray(p.team)||!p.team.every(i=>peopleIds.has(i)))throw Error('Há uma programação inválida.');
   if(p.medley!==undefined){
    const m=p.medley;
    if(!obj(m)||!Number.isInteger(m.revision)||m.revision<0||!str(m.title,200)||!m.title.trim()||
      !goodKey(m.key)||!['charts','youtube'].includes(m.source)||!str(m.youtube,2000)||
      !Number.isFinite(m.start)||!Number.isFinite(m.end)||m.start<0||m.end<0||
      m.start>86400||m.end>86400||m.end>0&&m.end<=m.start||!unique(m.entries)||m.entries.length>100)
     throw Error('Dados do medley inválidos.');
    if(m.source==='youtube'){
     let video;
     try{video=new URL(m.youtube)}catch{throw Error('Referência do medley inválida.')}
     if(!['http:','https:'].includes(video.protocol)||!['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','youtu.be'].includes(video.hostname))
      throw Error('Use um vídeo do YouTube no medley.');
    }
    for(const entry of m.entries){
     const song=data.songs.find(song=>song.id===entry.songId);
     if(!song?.versions[entry.version]||!goodKey(entry.key)||!Array.isArray(entry.sections)||entry.sections.length>64||
       entry.sections.some(part=>!str(part,300)||!part.trim())||new Set(entry.sections).size!==entry.sections.length||
       !str(entry.transition,500)||entry.bpm!==null&&(!Number.isInteger(entry.bpm)||entry.bpm<30||entry.bpm>300))
      throw Error('Confira as músicas e os trechos do medley.');
    }
   }
   for(const i of p.items)if(!songIds.has(i.songId)||!goodKey(i.key)||!str(i.note,500)||!Object.hasOwn(clubViews,i.version)||!data.songs.find(s=>s.id===i.songId).versions[i.version])throw Error('Confira as músicas da programação.');
 }
 return data;
}
let db,stored,storageFault=false,storageRead=false,storageWriteError='',storageClosed=false;
const emptyState=()=>({format:3,songs:[],plans:[],people:[]});
window.addEventListener('pagehide',()=>{storageClosed=true});
window.addEventListener('pageshow',()=>{storageClosed=false});
// All writers of storageKey must use this lock. The callback is synchronous:
// comparison, validation and setItem stay in one exclusive critical section.
async function withStorageLock(write){
 if(storageClosed)throw Error('A página foi fechada. Reabra antes de salvar.');
 if(!globalThis.isSecureContext||!globalThis.navigator?.locks?.request)throw Error('Gravação bloqueada: este navegador não oferece coordenação segura. Abra pelo servidor local ou HTTPS em um navegador com Web Locks. Você ainda pode exportar seus dados.');
 return navigator.locks.request(storageKey,{mode:'exclusive',ifAvailable:true},lock=>{
  if(!lock)throw Error('Outra aba está salvando. Tente novamente após ela terminar.');
  if(storageClosed)throw Error('A página foi fechada. Reabra antes de salvar.');
  return write();
 });
}
try{
 stored=localStorage.getItem(storageKey);storageRead=true;
 db=stored!==null?validate(JSON.parse(stored)):emptyState();
}catch{db=emptyState();storageFault=true}
const storageReady=(async()=>{
 try{
  if(storageRead&&stored===null)await withStorageLock(()=>{
   // A different tab may have initialized while this request was dispatched.
   const current=localStorage.getItem(storageKey);
   if(current!==null){stored=current;db=validate(JSON.parse(current));return}
   const next=validate(initialState()),raw=serializeBackup(next);
   localStorage.setItem(storageKey,raw);db=next;stored=raw;
  });
  else if(!globalThis.isSecureContext||!globalThis.navigator?.locks?.request)storageWriteError='Gravação bloqueada: abra pelo servidor local ou HTTPS em um navegador com Web Locks. Seus dados continuam disponíveis para exportação.';
 }catch(e){db=emptyState();storageFault=true;storageWriteError=e.message}
})();
async function restoreBackup(imported,expected,active=()=>true){
 if(typeof bandSession!=='undefined'&&bandSession){notice('Saia da banda para restaurar um backup local. Depois, use Trazer cifras locais para compartilhar as músicas.');return false}
 try{
 const next=structuredClone(validate(imported)),raw=serializeBackup(next);
 return await withStorageLock(()=>{
 if(!active())return false;
 if(!storageRead)throw Error('Não foi possível ler os dados locais. Reabra a página antes de restaurar.');
 if(localStorage.getItem(storageKey)!==expected)throw Error('Outra aba mudou os dados. Reabra esta tela antes de restaurar.');
 localStorage.setItem(storageKey,raw);db=next;stored=raw;storageFault=false;return true;
 });
 }catch(e){notice(e.name==='QuotaExceededError'?'Espaço cheio. O original foi preservado; libere espaço antes de restaurar.':e.message);return false}
}
async function commit(change,active=()=>true){
 if(typeof bandSession!=='undefined'&&bandSession)return bandCommit(change,active);
 const expected=stored;
 try{
 return await withStorageLock(()=>{
 if(!active())return false;
 if(storageFault)throw Error('Armazenamento indisponível. Exporte uma cópia antes de fechar.');
 if(stored!==expected||localStorage.getItem(storageKey)!==expected)throw Error('Outra aba mudou os dados. Reabra esta tela antes de salvar.');
 const next=structuredClone(db);change(next);validate(next);const raw=serializeBackup(next);localStorage.setItem(storageKey,raw);db=next;stored=raw;return true;
 });
 }catch(e){notice(e.name==='QuotaExceededError'?'Espaço cheio. Exporte um backup antes de continuar.':e.message);return false}
}
const music=id=>db.songs.find(s=>s.id===id),plan=id=>db.plans.find(s=>s.id===id);
const nowDate=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const dateText=(date,options)=>new Intl.DateTimeFormat('pt-BR',options).format(new Date(date+'T12:00:00'));
const sortedPlans=()=>[...db.plans].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
function forItem(item){const s=music(item.songId);return {...s,version:item.version,target:item.key||s.versions[item.version].key}}
