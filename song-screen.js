function mountSongScreen(original, published = false) {
 const scope=published?'publica':musicScope();
 const arrangements=published?{
  principal:{key:original.key||'',pre:encodeChart(original.chart||'')},
  ...(original.alternative?{alternativa:{key:original.alternative.key||'',pre:encodeChart(original.alternative.chart||'')}}:{})
 }:structuredClone(original.versions);
 const initial=published?'principal':original.version;
 const preference=version=>personalToneKey(original.id,version,scope);
 const getTone=version=>readPersonalTone(preference(version),arrangements[version].key)||
  (version===initial?original.target:'')||arrangements[version].key;
 function savedCapo(version){
  if(published||bandSession){
   try{const value=localStorage.getItem(preference(version)+'.capo');if(/^(?:[0-9]|1[01])$/.test(value||''))return Number(value)}catch{}
  }
  return current.capo||0;
 }
 const current=published?{...original,version:initial,versions:arrangements}:practiceSong(original);
 const favoriteKey=favoriteStorageKey(original,scope);
 function chart(version,tone,capo){
  return {...current,version,versions:arrangements,target:tone||arrangements[version].key,capo};
 }
 function favorite(){try{return localStorage.getItem(favoriteKey)==='1'}catch{return false}}
 function toggleFavorite(){
  try{const next=!favorite();if(next)localStorage.setItem(favoriteKey,'1');else localStorage.removeItem(favoriteKey);return next}
  catch{notice('Não foi possível salvar o favorito.');return null}
 }
 function references(song){return chartReferences(parse(song.versions[song.version]).join('\n'))}
 const host=node('div');main.replaceChildren(host);
 const model={
  title:original.title,artist:original.artist,bpm:original.bpm,version:initial,
  tone:getTone(initial),capo:savedCapo(initial),
  lyrics:requestedSongTab?.id===original.id&&requestedSongTab.tab==='lyrics',
  back:published?{href:'#inicio',label:'Voltar à busca'}:{href:'#musicas',label:'Voltar à biblioteca'},
  versions:Object.keys(arrangements).map(id=>({id,name:published?(id==='principal'?(original.versionName||(original.alternative?.name==='Principal'?'Simplificada':'Principal')):(original.alternative.name||'Alternativa')):(clubViews[id]||id)})),
  allKeys,chart,favorite,toggleFavorite,hasChart,references,playingKey,
  originalKey:version=>arrangements[version].key,
  keys:base=>allKeys.filter(k=>k.endsWith('m')===base.endsWith('m')),
  remembered:version=>readPersonalTone(preference(version)+'.saved',arrangements[version].key),
  saveTone(version,tone){
   const previous=readPersonalTone(preference(version),arrangements[version].key);
   if(tone===arrangements[version].key&&previous&&previous!==tone){
    if(!savePersonalTone(preference(version)+'.saved',previous))return false;
   }
   return savePersonalTone(preference(version),tone);
  },
  async saveCapo(version,value){
   const saved=published||bandSession?savePersonalTone(preference(version)+'.capo',String(value)):
    await commit(next=>next.songs.find(s=>s.id===original.id).capo=value,()=>host.isConnected);
   if(saved)current.capo=value;
   return saved;
  },
  async changeVersion(version){
   if(!published){
    const saved=await commit(next=>{
     const song=next.songs.find(s=>s.id===original.id);
     song.version=version;if(song.path)song.clubView=version;
     song.target=song.versions[version].key||'';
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
  renderChart(song,element,lyrics){
   if(lyrics){element.replaceChildren(node('div',parse(song.versions[song.version]).map(line=>line.replace(/\x01[^\x02]*\x02/g,'').trimEnd()).join('\n'),'lyricsText'))}
   else renderChart(song,element);
  },
  sections:song=>parse(song.versions[song.version]).filter(line=>/^\s*\[/.test(line)).map(line=>line.trim()),
  mountChords:(element,song)=>renderPracticeChords(song,element),
  stopAudio(){stopMusicPractice();stopLessonAudio()},
  mountTools(element,song){
   const controls=node('div');element.append(controls);mountPracticeTools(controls,()=>song,original.bpm);
   return ()=>{stopMusicPractice();stopLessonAudio()};
  },
  mountReferences(element,song){
   const refs=references(song);
   if(refs){for(const ref of refs){const a=node('a',ref.label,'button');a.href=ref.url;a.target='_blank';a.rel='noopener noreferrer';element.append(a)}}
   else if(!published){const button=node('button','Adicionar cifra');button.dataset.act='editSong';element.append(button)}
  },
  mountExtras(element,song){
   if(!published){
    const notes=node('details'),title=node('summary','Orientações da banda'),body=node('div');
    notes.append(title,body);element.append(notes);bandNotes(song,body);
    const guide=node('details','','guitarGuide');element.append(guide);bindGuitarGuide(song,guide);
    if(!hasChart(song))guide.hidden=true;
    if(song.path){const club=node('details'),summary=node('summary','Referências da música'),content=node('div');club.append(summary,content);element.append(club);clubPanel(song,content)}
   }
  },
  mountNavigation(element){
   if(!published)return;
   const marker=node('span');element.append(marker);publicPlaylistNav(marker,original);marker.remove();
  },
  mountActions(element){
   element.className='songActionList';
   if(published){
    const add=node('button','Adicionar ao repertório');add.onclick=()=>addPublicToPlaylist(original);element.append(add);
    const audio=(original.tracks||[]);for(const track of audio){const label=node('label',track.name),player=document.createElement('audio');player.controls=true;player.preload='none';player.src=catalogBase+'/audio/'+track.hash;label.append(player);element.append(label)}
   }else{
    for(const [text,action] of [['Editar cifra','editSong'],['Imprimir cifra','printSong']]){const b=node('button',text);b.dataset.act=action;element.append(b)}
    element.insertAdjacentHTML('beforeend',link('Abrir modo palco','palco/'+original.id+'/0','button'));
    element.insertAdjacentHTML('beforeend',link('Abrir estúdio','estudio/'+original.id,'button'));
    if(location.protocol!=='file:')element.append(publishSongButton(original));
    const details=node('button','Versões e arquivos');details.dataset.songDetails=original.id;element.append(details);
    const remove=node('button','Excluir música','danger');remove.dataset.act='delSong';element.append(remove);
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
  if((published||bandSession)&&/^(?:[0-9]|1[01])$/.test(storedCapo||''))model.capo=Number(storedCapo);
 }catch{}
 requestedSongTab=null;
 document.title=original.title+' · Louvor Livre';
 globalThis.LouvorSongUI.mount(host,model);
}
