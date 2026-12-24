function setlistSnapshot(song){
 const version=song.versions?.[song.version],other=version?Object.entries(song.versions).find(([id])=>id!==song.version):null;
 const plain=arrangement=>parse(arrangement).join('\n').replace(/[\x01\x02]/g,'');
 return {id:song.id,title:song.title,artist:song.artist||'',key:version?.key??song.key??'',chart:version?plain(version):song.chart||'',target:song.target||version?.key||song.key||'',capo:song.capo||0,versionName:song.version==='simple'?'Simplificada':song.versionName||'Principal',...(other?{alternative:{name:other[0]==='simple'?'Simplificada':'Principal',key:other[1].key,chart:plain(other[1])}}:song.alternative?{alternative:structuredClone(song.alternative)}:{}),tracks:structuredClone(song.tracks||[]),video:song.video||youtubeId(song.youtube||''),...(song.bpm?{bpm:song.bpm}:{})};
}
function setlistCopyFolders(songId){return personalPlaylists().filter(folder=>folder.songs.some(song=>song.id===songId))}
function validateSetlistSnapshot(snapshot,id){return validateAccountSnapshot(snapshot,id)}
function mountSetlistCopyChoices(el,songId,{currentId}={}){
 const folders=setlistCopyFolders(songId);if(!folders.length)return ()=>[];
 const section=node('section','','setlistCopyChoices');section.append(node('h3','Atualizar cópias nas setlists?'),node('p',currentId?'Selecione as pastas que receberão esta edição.':'A cifra do acervo será salva. Escolha também quais pastas recebem a atualização; as demais mantêm a cópia atual.'));
 for(const folder of folders){const label=node('label','','check'),check=node('input');check.type='checkbox';check.value=folder.id;check.checked=folder.id===currentId;label.append(check,node('span',playlistPath(folder)));section.append(label)}
 el.querySelector('.formfoot').before(section);return ()=>[...section.querySelectorAll('input:checked')].map(input=>input.value);
}
async function preserveSetlistCopies(snapshot){for(const folder of setlistCopyFolders(snapshot.id))await changePlaylist(folder.id,next=>{for(const song of next.songs)if(song.id===snapshot.id&&!song.snapshot)song.snapshot=structuredClone(snapshot)})}
async function updateSetlistCopies(snapshot,folderIds){
 for(const id of folderIds){
  await changePlaylist(id,folder=>{
   const song=folder.songs.find(entry=>entry.id===snapshot.id);
   if(song)Object.assign(song,{title:snapshot.title,artist:snapshot.artist,snapshot:structuredClone(snapshot)});
  });
 }
}

async function loadSetlistSnapshot(entry){
 if(entry.snapshot)return structuredClone(entry.snapshot);
 const id=encodeURIComponent(entry.id);
 if(entry.route?.startsWith('publicada/'))return setlistSnapshot(await catalogApi('/song/'+id));
 const [,token]=entry.route?.split('/')||[];
 if(entry.route?.startsWith('igreja/')&&token){
  const response=await fetch('/api/band/church/'+encodeURIComponent(token)+'/song/'+id);
  if(!response.ok)throw Error('Cifra da igreja indisponível.');
  return setlistSnapshot(await response.json());
 }
 const local=music(entry.id);
 if(local)return setlistSnapshot(local);
 try{
  const library=JSON.parse(localStorage.getItem(storageKey));
  const legacy=library?.songs?.find(song=>song.id===entry.id);
  if(legacy)return setlistSnapshot(legacy);
 }catch{}
 return setlistSnapshot((await cultRead('/church/home/song/'+id)).data);
}

function setlistSequence(folder,songId){
 const index=folder.songs.findIndex(song=>song.id===songId);
 if(index<0||folder.songs.length<2)return null;
 const link=song=>song?{title:song.title,href:setlistSongHref(folder.id,song.id)}:null;
 return {title:folder.title,position:index+1,total:folder.songs.length,previous:link(folder.songs[index-1]),next:link(folder.songs[index+1])};
}

async function openSetlistSong(folderId,songId){
 const host=node('div','Abrindo cifra…');
 main.replaceChildren(host);
 const session=bandSession;
 const owner=setlistStore.ownerId;
 const isCurrent=()=>host.isConnected&&bandSession===session&&setlistStore.ownerId===owner;
 try{
  folderId=decodeURIComponent(folderId);
  songId=decodeURIComponent(songId);
  if(session&&!readPlaylist(folderId))await setlistStore.connect();
  if(!isCurrent())return;
  const folder=readPlaylist(folderId);
  const entry=folder?.songs.find(song=>song.id===songId);
  if(!entry)throw Error('Esta música não está nesta setlist.');
  const snapshot=await loadSetlistSnapshot(entry);
  if(!isCurrent())return;
  if(!entry.snapshot){
   try{
    await changePlaylist(folderId,next=>{
     const item=next.songs.find(song=>song.id===songId);
     if(item&&!item.snapshot)item.snapshot=structuredClone(snapshot);
    });
   }catch(error){if(isCurrent())notice(error.message)}
  }
  if(!isCurrent())return;
  const scope='setlist-'+folderId;
  const tuningScope=scope+'.'+snapshot.key+'.'+snapshot.target+'.'+snapshot.capo;
  mountSongScreen(snapshot,true,{host,scope,tuningScope,setlistSequence:setlistSequence(readPlaylist(folderId)||folder,songId),back:{href:'#sequencia/'+encodeURIComponent(folderId),label:'Voltar à pasta'},audioBase:'/api/band/church/home/audio/',editChart:displayed=>editSetlistSong(folderId,snapshot,displayed)});
 }catch(error){if(isCurrent())host.replaceChildren(node('p',error.message))}
}
function editSetlistSong(folderId,snapshot,displayed){
 const el=form('Editar cifra da setlist',field('Título','title',snapshot.title,'required maxlength="250"')+field('Artista','artist',snapshot.artist,'maxlength="250"')+picker('Tom escrito na cifra','key',selectKeys(snapshot.key,true))+picker('Tom que soa','target',selectKeys(displayed?.target||snapshot.target,true))+field('Capotraste','capo',displayed?.capo??snapshot.capo,'type="number" min="0" max="11" required')+area('Letra e acordes','chart',snapshot.chart,680000,12),async values=>{
  const folders=choices();if(!folders.length)throw Error('Escolha ao menos uma setlist para salvar a edição.');
  const next={...snapshot,title:requiredText(values.title,'o título'),artist:values.artist.trim(),key:values.key,target:values.target||soundingSongKey(values.key,Number(values.capo)),capo:Number(values.capo),chart:values.chart};if(!next.chart.trim())throw Error('Preencha a letra e os acordes.');
  await preserveSetlistCopies(snapshot);await updateSetlistCopies(next,folders);dialog.close();render();notice('Cifra atualizada nas '+folders.length+' setlist(s) escolhida(s).');
 },'Salvar nas setlists');el.classList.add('setlistChartEditor');const choices=mountSetlistCopyChoices(el,snapshot.id,{currentId:folderId});
}
