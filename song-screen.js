function mountSongScreen(original, published = false, context = {}) {
 const scope=context.churchToken?'igreja-'+context.churchToken:published?'publica':musicScope();
 const arrangements=published?{
  principal:{key:original.key||'',pre:encodeChart(original.chart||'')},
  ...(original.alternative?{alternativa:{key:original.alternative.key||'',pre:encodeChart(original.alternative.chart||'')}}:{})
 }:structuredClone(original.versions);
 const initial=published?'principal':context.item?.version||original.version;
 const normalVersion=published?(original.versionName==='Simplificada'&&arrangements.alternativa?'alternativa':'principal'):(arrangements.main?'main':initial);
 const simplifiedVersion=published?(original.versionName==='Simplificada'?'principal':original.alternative?.name==='Simplificada'?'alternativa':'simple'):'simple';
 const baseArrangement=arrangements[normalVersion];
 if(!arrangements[simplifiedVersion]&&baseArrangement?.pre.trim()&&!chartReferences(parse(baseArrangement).join('\n')))arrangements[simplifiedVersion]=simplifiedArrangement(baseArrangement);
 const preference=version=>personalToneKey(original.id,version,scope);
 const sharedTone=Boolean(context.churchToken);
 const getTone=version=>sharedTone?(original.target||original.key||arrangements[version].key):readPersonalTone(preference(version),arrangements[version].key)||
  (version===initial?(context.item?.key||original.target):'')||arrangements[version].key;
 function savedCapo(version){
  if(sharedTone)return original.capo||0;
  if(published||bandSession){
   try{const value=localStorage.getItem(preference(version)+'.capo');if(/^(?:[0-9]|1[01])$/.test(value||''))return Number(value)}catch{}
  }
  return current.capo||0;
 }
 const current=published?{...original,version:initial,versions:arrangements}:practiceSong(context.item?forItem(context.item):original);
 let displayed=current;
 const favoriteKey=favoriteStorageKey(original,scope);
 function chart(version,tone,capo){
  displayed={...current,version,versions:arrangements,target:tone||arrangements[version].key,capo};return displayed;
 }
 function favorite(){try{return localStorage.getItem(favoriteKey)==='1'}catch{return false}}
 function toggleFavorite(){
  try{const next=!favorite();if(next)localStorage.setItem(favoriteKey,'1');else localStorage.removeItem(favoriteKey);return next}
  catch{notice('Não foi possível salvar o favorito.');return null}
 }
 function references(song){return chartReferences(parse(song.versions[song.version]).join('\n'))}
 const host=context.host||node('div');if(!context.host)main.replaceChildren(host);
 const video=published?original.video:youtubeId(original.youtube);
 const makeLink=(element,text,href)=>{
  const a=node('a',text,'button');a.href=href;element.append(a);return a;
 };

 const model={
  title:original.title,artist:original.artist,bpm:original.bpm,version:initial,sharedTone,queuedSettings:context.churchToken==='home',performance:Boolean(context.performance),
  normalVersion,simplifiedVersion:arrangements[simplifiedVersion]?simplifiedVersion:null,
  rehearsalNote:context.item?.note||'',
  tone:getTone(initial),capo:savedCapo(initial),
  openHistory:context.churchToken==='home'&&!context.offline?()=>openSharedHistory('songs',original.id):null,
  lyrics:requestedSongTab?.id===original.id&&requestedSongTab.tab==='lyrics',
  back:context.back||(context.program?{href:'#cultos/'+context.program.id,label:'Voltar ao repertório'}:published?{href:'#louvores',label:'Voltar à busca'}:{href:'#musicas',label:'Voltar à biblioteca'}),
  versions:Object.keys(arrangements).map(id=>({id,name:published?(id==='principal'?(original.versionName||(original.alternative?.name==='Principal'?'Simplificada':'Principal')):(original.alternative?.name||(id==='simple'?'Simplificada':'Alternativa'))):(clubViews[id]||id)})),
  allKeys,chart,favorite,toggleFavorite,hasChart,references,playingKey,
  readerPreferences:readerPreferences(),saveReaderPreferences,
  scrollSpeeds:readerScrollSpeeds,startScroll:startReaderScroll,
  mountZoom:mountReaderZoom,
  toggleTheme(){document.getElementById('themeSwitch').click()},
  mountChord:mountReaderChord,
  mountAudio(element){const cleanup=mountReaderAudio(element,original,{scope,video,autoplay:true,tracks:published?original.tracks:[],audioBase:context.audioBase||catalogBase+'/audio/'});if(!published||context.churchToken==='home'&&original.tracks?.length)makeLink(element,'Abrir estúdio multitrack','#estudio/'+original.id);return cleanup},
  mountPractice(element){const anchor=node('div');element.append(anchor);mountPracticeTools(anchor,()=>displayed,original.bpm);return ()=>stopMusicPractice()},
  addToSetlist(){addReaderToPlaylist(original,published,context)},
  editChart:context.churchToken==='home'?()=>openChurchEditor(original.id):!published?()=>editSong(music(original.id),displayed.version):null,
  pitch:idx,
  chromaticKeys:base=>sharp.map(key=>key+(base.endsWith('m')?'m':'')),
  noteName(key){const match=/^([A-G])([#b]?)(m?)$/.exec(key||'');if(!match)return '';const names={C:'Dó',D:'Ré',E:'Mi',F:'Fá',G:'Sol',A:'Lá',B:'Si'};return names[match[1]]+(match[2]==='#'?' sustenido':match[2]==='b'?' bemol':'')+(match[3]?' menor':'')},
  duration:songDuration(original)?studioTime(songDuration(original)):'',
  playbackRoute:context.churchToken==='home'&&original.tracks?.length?'#estudio/'+original.id+(context.sharedPlan?'/'+context.sharedPlan.plan.id+'/'+context.sharedPlan.plan.items[context.sharedPlan.index].id:''):!published&&!video?('#estudio/'+original.id):'',
  openPlayback(){location.hash='estudio/'+original.id+(context.sharedPlan?'/'+context.sharedPlan.plan.id+'/'+context.sharedPlan.plan.items[context.sharedPlan.index].id:'')},
  async share(){
   const url=published?location.href:original.youtube||location.href;
   if(navigator.share){await navigator.share({title:original.title,url});return}
   if(!navigator.clipboard)throw Error('O navegador não permitiu copiar o link.');
   await navigator.clipboard.writeText(url);
  },
  mountPlayback(element){
   if(context.churchToken==='home'&&original.tracks?.length)makeLink(element,'Abrir estúdio multitrack','#estudio/'+original.id+(context.sharedPlan?'/'+context.sharedPlan.plan.id+'/'+context.sharedPlan.plan.items[context.sharedPlan.index].id:''));
   if(video&&!(published&&(original.tracks||[]).length)){
    const frame=document.createElement('iframe');frame.src='https://www.youtube-nocookie.com/embed/'+video+'?autoplay=1';
    frame.title='Ouvir '+original.title;frame.allow='autoplay; encrypted-media; picture-in-picture';frame.allowFullscreen=true;
    frame.className='songVideoPlayer';element.append(frame);
   }else if(published&&(original.tracks||[]).length){
    for(const track of original.tracks){const label=node('label',track.name),audio=document.createElement('audio');audio.controls=true;audio.preload='metadata';audio.src=(context.audioBase||catalogBase+'/audio/')+track.hash;label.append(audio);element.append(label)}
   }else{
    element.append(node('p','Esta música ainda não tem áudio ou referência do YouTube.'));
    if(!published){const edit=node('button','Vincular vídeo');edit.onclick=()=>editSong(music(original.id),displayed.version);element.append(edit)}
   }
   return ()=>{
    element.querySelectorAll('audio').forEach(audio=>{audio.pause();audio.removeAttribute('src');audio.load()});
    element.querySelectorAll('iframe').forEach(frame=>{frame.src='about:blank'});
   };
  },
  mountMedleyChoices(element,close,activeSong){
   const text=node('p','Escolha um repertório para montar seu medley.');element.append(text);
   for(const plan of sortedPlans()){
    const button=node('button',plan.title);element.append(button);
    button.onclick=async()=>{
     try{
      let selected=music(original.id);
      if(!selected&&published){
       const imported=await commit(next=>{
        if(next.songs.some(song=>song.id===original.id))return;
        const versions={main:{key:arrangements.principal.key,pre:arrangements.principal.pre}};
        if(arrangements.alternativa)versions.simple={key:arrangements.alternativa.key,pre:arrangements.alternativa.pre};
        if(arrangements.simple)versions.simple=structuredClone(arrangements.simple);
        next.songs.push({id:original.id,title:original.title,artist:original.artist||'',tag:'',path:'',version:'main',target:arrangements.principal.key,versions,youtube:video?'https://www.youtube.com/watch?v='+video:'',...(original.privateChartSource?{privateChartSource:structuredClone(original.privateChartSource)}:{})});
       },()=>host.isConnected);
       if(!imported)return;
       selected=music(original.id);
      }
      const medleyModel=createMedleyModel(plan),draft=structuredClone(medleyModel.initial);
      if(!draft.entries.some(entry=>entry.songId===selected.id)){
       const entry=medleyModel.newEntry(selected.id,draft.key);
       if(activeSong){entry.version=published?(['alternativa','simple'].includes(activeSong.version)?'simple':'main'):activeSong.version;entry.key=activeSong.target||entry.key}
       if(!selected.versions[entry.version]&&arrangements[activeSong?.version]){
        const version=entry.version;await commit(next=>{next.songs.find(song=>song.id===selected.id).versions[version]=structuredClone(arrangements[activeSong.version])},()=>host.isConnected);
       }
       draft.entries.push(entry);
       await medleyModel.save(draft);
      }
      close();location.hash='medley/'+plan.id;
     }catch(error){notice(error.message)}
    };
   }
   if(!db.plans.length)element.append(node('p','Crie um repertório na tela inicial.'));
   makeLink(element,'Abrir repertórios','#cultos');
   if(published){
    const add=node('button','Adicionar ao repertório deste aparelho');add.onclick=()=>{close();addPublicToPlaylist(original)};element.append(add);
   }
  },
  originalKey:version=>arrangements[version].key,
  keys:base=>allKeys.filter(k=>k.endsWith('m')===base.endsWith('m')),
  remembered:version=>sharedTone?'':readPersonalTone(preference(version)+'.saved',arrangements[version].key),
  async saveTone(version,tone){
   if(context.churchToken==='home'){await cultSync.queue({songId:original.id,title:original.title,kind:'tone',base:original.target||original.key||arrangements[version].key,value:tone});original.target=tone;current.target=tone;notice('Tom salvo no aparelho. Acompanhe a sincronização no botão de ajustes.');return true;}
   if(sharedTone){const result=await bandApi('/open-songs/'+encodeURIComponent(original.id)+'/tone',{method:'PATCH',body:{tone,expectedTone:original.target||original.key||''}});original.target=result.tone;current.target=result.tone;return true;}
   const previous=readPersonalTone(preference(version),arrangements[version].key);
   if(tone===arrangements[version].key&&previous&&previous!==tone){
    if(!savePersonalTone(preference(version)+'.saved',previous))return false;
   }
   return savePersonalTone(preference(version),tone);
  },
  async saveCapo(version,value){
   if(context.churchToken==='home'){await cultSync.queue({songId:original.id,title:original.title,kind:'capo',base:original.capo||0,value});original.capo=value;current.capo=value;notice('Capotraste salvo no aparelho. Acompanhe a sincronização no botão de ajustes.');return true;}
   if(sharedTone){const result=await bandApi('/open-songs/'+encodeURIComponent(original.id)+'/capo',{method:'PATCH',body:{capo:value,expectedCapo:original.capo||0}});original.capo=result.capo;current.capo=result.capo;return true;}
   const saved=published||bandSession?savePersonalTone(preference(version)+'.capo',String(value)):
    await commit(next=>next.songs.find(s=>s.id===original.id).capo=value,()=>host.isConnected);
   if(saved)current.capo=value;
   return saved;
  },
  async changeVersion(version){
   if(!published&&(!bandSession||bandSession.role==='leader')){
    const saved=await commit(next=>{
     const song=next.songs.find(s=>s.id===original.id);
     song.versions[version]||=structuredClone(arrangements[version]);
     if(context.program){const item=next.plans.find(p=>p.id===context.program.id)?.items.find(i=>i.id===context.item.id);if(!item)throw Error('A música saiu do repertório.');item.version=version;if(!item.key)item.key=song.versions[version].key||''}
     else{song.version=version;if(song.path)song.clubView=version;song.target=song.versions[version].key||''}
    },()=>host.isConnected);
    if(!saved)return null;
   }
   return {tone:getTone(version),capo:savedCapo(version)};
  },
  async defineKey(version,key){
   if(!published){
    const saved=await commit(next=>{
     next.songs.find(song=>song.id===original.id).versions[version].key=key;
    },()=>host.isConnected);
    if(!saved)return false;
   }
   arrangements[version].key=key;return true;
  },
  renderChart(song,element,lyrics,degrees,onChord){
   if(lyrics){element.replaceChildren(node('div',parse(song.versions[song.version]).map(line=>line.replace(/\x01[^\x02]*\x02/g,'').trimEnd()).join('\n'),'lyricsText'))}
   else{
    renderChart(song,element,degrees?name=>readerDegree(name,playingKey(song)):undefined,{sectionHeadings:true});
    element.querySelectorAll('.section').forEach(section=>section.textContent=section.textContent.replace(/^\s*\[|\]\s*$/g,''));
    for(const chord of element.querySelectorAll('b.chord')){const button=node('button',chord.textContent,'readerChordButton');button.type='button';button.setAttribute('aria-label','Ver acorde '+chord.dataset.chord);button.onclick=()=>onChord(chord.dataset.chord);chord.replaceChildren(button)}
   }
  },
  sections:song=>parse(song.versions[song.version]).filter(line=>/^\s*\[/.test(line)).map(line=>line.trim()),
  mountChords(element,song,onChord){
   const key=playingKey(song),base=song.versions[song.version].key;
   const names=new Set([...parse(song.versions[song.version]).join('\n').matchAll(/\x01([^\x02\n]+)\x02/g)].map(m=>shift(m[1],key&&base?idx(key)-idx(base):0,key)));
   for(const name of names){const button=node('button',name,'readerChordChip');button.type='button';button.setAttribute('aria-label','Ver acorde '+name);button.onclick=()=>onChord(name);element.append(button)}
  },
  stopAudio(){stopMusicPractice();stopLessonAudio()},
  mountReferences(element,song){
   const refs=references(song);
   if(refs){for(const ref of refs){const a=node('a',ref.label,'button');a.href=ref.url;a.target='_blank';a.rel='noopener noreferrer';element.append(a)}}
   else if(!published){const button=node('button','Adicionar cifra');button.onclick=()=>editSong(music(original.id),displayed.version);element.append(button)}
  },
  mountExtras(element,song){
   if(!published){
    const notes=node('details'),title=node('summary','Orientações da banda'),body=node('div');
    notes.append(title,body);element.append(notes);bandNotes(song,body);
    const guide=node('details','','guitarGuide');element.append(guide);bindGuitarGuide(song,guide);

    if(song.path){const club=node('details'),summary=node('summary','Referências da música'),content=node('div');club.append(summary,content);element.append(club);clubPanel(song,content)}
   }
  },
  mountNavigation(element){
   if(context.performance)return;
   if(context.sharedPlan){
    const {plan,index}=context.sharedPlan,nav=node('nav','','songSequence');nav.setAttribute('aria-label','Sequência do repertório');
    if(index>0)makeLink(nav,'Anterior','#cultos/'+plan.id+'/musica/'+plan.items[index-1].id);
    nav.append(node('span',(index+1)+' / '+plan.items.length+' · '+plan.title));
    if(index+1<plan.items.length)makeLink(nav,'Próxima','#cultos/'+plan.id+'/musica/'+plan.items[index+1].id);
    element.append(nav);return;
   }
   if(context.program){
    const {program,index}=context;const navigation=node('nav','','songSequence');navigation.setAttribute('aria-label','Sequência do repertório');
    if(index>0)makeLink(navigation,'Anterior','#palco/'+program.id+'/'+(index-1));
    navigation.append(node('span',program.title+' · '+(index+1)+' / '+program.items.length));
    if(index+1<program.items.length)makeLink(navigation,'Próxima','#palco/'+program.id+'/'+(index+1));
    element.append(navigation);return;
   }
   if(!published||context.churchToken)return;
   const marker=node('span');element.append(marker);publicPlaylistNav(marker,original);marker.remove();
  },
  mountActions(element){
   element.className='songActionList';
   if(published){
   if(context.churchToken){if(context.churchToken==='home'){const edit=node('button','Editar música e cifra');edit.onclick=()=>openChurchEditor(original.id);element.append(edit);}const print=node('button','Imprimir cifra');print.onclick=()=>printOptions([displayed]);element.append(print);}
   else{const add=node('button','Adicionar ao repertório');add.onclick=()=>addPublicToPlaylist(original);element.append(add);}
    const audio=context.performance?[]:(original.tracks||[]);for(const track of audio){const label=node('label',track.name),player=document.createElement('audio');player.controls=true;player.preload='none';player.src=(context.audioBase||catalogBase+'/audio/')+track.hash;label.append(player);element.append(label)}
   }else{
    const edit=node('button','Editar cifra');edit.onclick=()=>editSong(music(original.id),displayed.version);element.append(edit);
    const print=node('button','Imprimir cifra');print.onclick=()=>printOptions([displayed],context.program);element.append(print);
    element.insertAdjacentHTML('beforeend',link('Abrir estúdio','estudio/'+original.id,'button'));
    if(location.protocol!=='file:')element.append(publishSongButton(original));
    const details=node('button','Versões e arquivos');details.dataset.songDetails=original.id;element.append(details);
    if(!context.program){const remove=node('button','Excluir música','danger');remove.dataset.act='delSong';element.append(remove)}
   }
   if(!published){
    const term=encodeURIComponent(original.title+' '+(original.artist||''));
    for(const [label,url] of [['Buscar no Cifra Club','https://www.cifraclub.com.br/?q='],['Buscar no Songsterr','https://www.songsterr.com/?pattern='],['Buscar no Ultimate Guitar','https://www.ultimate-guitar.com/search.php?search_type=title&value=']]){
     const a=node('a',label,'button');a.href=url+term;a.target='_blank';a.rel='noopener noreferrer';element.append(a);
    }
   }
   if(published&&original.club){
    const a=node('a','Abrir referência no Cifra Club','button');a.href=original.club;a.target='_blank';a.rel='noopener noreferrer';element.append(a);
   }
   const video=published?original.video:youtubeId(original.youtube);
   if(video){const a=node('a','Ouvir no YouTube','button');a.href='https://www.youtube.com/watch?v='+video;a.target='_blank';a.rel='noopener noreferrer';element.append(a)}
  }
 };
 try{
  const storedCapo=localStorage.getItem(preference(initial)+'.capo');
  if(!sharedTone&&(published||bandSession)&&/^(?:[0-9]|1[01])$/.test(storedCapo||''))model.capo=Number(storedCapo);
 }catch{}
 requestedSongTab=null;
 document.title=original.title+' · Louvor Livre';
 globalThis.LouvorSongUI.mount(host,model);
}
