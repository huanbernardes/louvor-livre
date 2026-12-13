function medleySections(song, version) {
 const data=song.versions[version];
 if(!data?.pre)return [];
 const lines=parse(data);
 const sections=[];
 const occurrences=new Map();
 let current;
 for(const line of lines){
  const heading=line.match(/^\s*\[([^\]]+)\]/);
  if(heading||!current){
   const label=heading?heading[1].trim():'Início';
   const occurrence=(occurrences.get(label)||0)+1;
   occurrences.set(label,occurrence);
   current={id:label+'#'+occurrence,label,lines:[]};
   sections.push(current);
  }
  current.lines.push(line);
 }
 return sections.filter(section=>section.lines.some(line=>line.trim()));
}
function medleyMarkup(lines) {
 return lines.map(line=>line.split(/(\x01[^\x02]*\x02)/g).map(part=>{
  if(part.startsWith('\x01'))return '<b>'+esc(part.slice(1,-1))+'</b>';
  return esc(part);
 }).join('')).join('\n');
}
function medleyTone(root, original) {
 if(!root)return original||'';
 return root.replace(/m$/,'')+(original?.endsWith('m')?'m':'');
}
function medleySuggestedKey(entries, songs) {
 const roots=entries.map(entry=>{
  const song=songs.find(song=>song.id===entry.songId);
  return idx(song?.versions[entry.version]?.key||'');
 }).filter(root=>root>=0);
 if(!roots.length)return '';
 const cost=key=>roots.reduce((sum,root)=>sum+Math.min((idx(key)-root+12)%12,(root-idx(key)+12)%12),0);
 return sharp.reduce((best,key)=>cost(key)<cost(best)?key:best,sharp[0]);
}
function createMedleyModel(program) {
 const baseline=program.medley?.revision||0;
 const songs=db.songs.map(song=>structuredClone(song));
 const draftKey=['louvor.medley.draft.v1',bandSession?.band.id||'local',bandSession?.user.id||'local',program.id].join('.');
 const canEdit=!bandSession||bandSession.role==='leader'&&!bandSession.offline;
 const fallback={
  revision:0,title:program.title,key:'',source:'charts',youtube:'',start:0,end:0,
  entries:program.items.map(item=>({
   id:uid(),songId:item.songId,version:item.version,key:item.key||'',
   sections:[],transition:'',bpm:null
  }))
 };
 const initial=structuredClone(program.medley||fallback);
 let savedRevision=baseline;
 function songFor(entry){return songs.find(song=>song.id===entry.songId)}
 function entryChart(entry) {
  const original=songFor(entry);
  if(!original?.versions[entry.version])return null;
  const song={...original,version:entry.version,target:entry.key||original.versions[entry.version].key};
  if(entry.sections.length){
   const selected=new Set(entry.sections);
   const parts=medleySections(original,entry.version).filter(part=>selected.has(part.id));
   song.versions={...original.versions,[entry.version]:{
    ...original.versions[entry.version],pre:medleyMarkup(parts.flatMap(part=>part.lines))
   }};
  }
  return song;
 }
 return {
  planId:program.id,initial,songs,canEdit,hasSaved:Boolean(program.medley),keys:[...sharp],
  back:'#cultos/'+program.id,
  restoreDraft(){
   try{
    const raw=sessionStorage.getItem(draftKey);
    if(!raw)return structuredClone(initial);
    const cached=JSON.parse(raw);
    if(cached.baseline!==baseline)return structuredClone(initial);
    return this.validate(cached.draft);
   }catch{return structuredClone(initial)}
  },
  cacheDraft(draft){
   try{sessionStorage.setItem(draftKey,JSON.stringify({baseline:savedRevision,draft}))}catch{}
  },
  clearDraft(){try{sessionStorage.removeItem(draftKey)}catch{}},

  versionLabel:version=>clubViews[version]||version,
  songFor,
  sections:entry=>{const song=songFor(entry);return song?medleySections(song,entry.version):[]},
  originalKey:entry=>songFor(entry)?.versions[entry.version]?.key||'',
  transpose:(root,entry)=>medleyTone(root,songFor(entry)?.versions[entry.version]?.key),
  suggest:entries=>medleySuggestedKey(entries,songs),
  newEntry(songId,key=''){
   const song=songs.find(song=>song.id===songId);
   if(!song)return null;
   return {id:uid(),songId,version:song.version,key:medleyTone(key,song.versions[song.version].key),sections:[],transition:'',bpm:Number.isInteger(song.bpm)&&song.bpm>=30&&song.bpm<=300?song.bpm:null};
  },
  renderEntry(entry,element){
   const song=entryChart(entry);
   if(!song||!hasChart(song)){element.textContent='Cifra indisponível nesta versão.';return}
   const refs=chartReferences(parse(song.versions[song.version]).join('\n'));
   if(refs){
    element.replaceChildren();
    for(const ref of refs){const link=node('a',ref.label,'button');link.href=ref.url;link.target='_blank';link.rel='noopener noreferrer';element.append(link)}
    return;
   }
   renderChart(song,element);
  },
  embedUrl(draft){
   const id=youtubeId(draft.youtube);
   if(!id)return '';
   const params=new URLSearchParams({rel:'0',start:String(Math.floor(Number(draft.start)||0))});
   if(Number(draft.end)>0)params.set('end',String(Math.floor(Number(draft.end))));
   return 'https://www.youtube-nocookie.com/embed/'+id+'?'+params;
  },
  validate(draft){
   if(!draft.title.trim()||draft.title.length>200)throw Error('Informe um nome de até 200 caracteres.');
   if(!['charts','youtube'].includes(draft.source))throw Error('Escolha a fonte do medley.');
   if(draft.key&&!keyOK(draft.key))throw Error('Escolha um tom válido.');
   if(!Number.isFinite(Number(draft.start))||!Number.isFinite(Number(draft.end))||draft.start<0||draft.end<0||draft.start>86400||draft.end>86400||draft.end>0&&draft.end<=draft.start)throw Error('O fim do trecho precisa vir depois do início.');
   if(draft.source==='youtube'&&!youtubeId(draft.youtube))throw Error('Cole o link de um vídeo do YouTube.');
   if(draft.source==='charts'&&!draft.entries.length)throw Error('Adicione pelo menos uma música ao medley.');
   if(draft.entries.length>100)throw Error('Divida o medley em até 100 músicas.');
   for(const entry of draft.entries){
    const song=songFor(entry);
    if(!song?.versions[entry.version])throw Error('Uma música ficou indisponível. Revise a seleção.');
    if(entry.key&&!keyOK(entry.key))throw Error('Há um tom inválido no medley.');
    if(entry.transition.length>500)throw Error('Use até 500 caracteres nas ligações.');
    if(entry.bpm!==null&&(!Number.isInteger(entry.bpm)||entry.bpm<30||entry.bpm>300))throw Error('Use um andamento entre 30 e 300 BPM.');
    const available=new Set(medleySections(song,entry.version).map(section=>section.id));
    if(entry.sections.some(id=>!available.has(id)))throw Error('Uma parte da cifra mudou. Revise as partes selecionadas.');
   }
   return {...structuredClone(draft),title:draft.title.trim(),start:Number(draft.start),end:Number(draft.end)};
  },
  async save(draft){
   if(!canEdit)throw Error('Somente o líder pode alterar o medley compartilhado.');
   const validated=this.validate(draft);
   const nextRevision=savedRevision+1;
   const accepted=await commit(next=>{
    const current=next.plans.find(plan=>plan.id===program.id);
    if(!current)throw Error('O repertório foi removido. Reabra a programação.');
    if((current.medley?.revision||0)!==savedRevision)throw Error('O medley mudou em outra aba. Reabra esta tela antes de salvar.');
    for(const entry of validated.entries){
     const latest=next.songs.find(song=>song.id===entry.songId);
     if(!latest?.versions[entry.version])throw Error('Uma música mudou enquanto você editava. Reabra o medley.');
     const available=new Set(medleySections(latest,entry.version).map(section=>section.id));
     if(entry.sections.some(section=>!available.has(section)))throw Error('As partes de uma cifra mudaram enquanto você editava. Reabra o medley.');

    }
    current.medley={...validated,revision:nextRevision};
   });
   if(!accepted)throw Error('Não foi possível salvar. Confira o aviso e tente novamente.');
   savedRevision=nextRevision;
   return {...validated,revision:nextRevision};
  }
 };
}
