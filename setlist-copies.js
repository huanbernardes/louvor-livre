function setlistSnapshot(song){
 const version=song.versions?.[song.version],other=version?Object.entries(song.versions).find(([id])=>id!==song.version):null;
 const plain=arrangement=>parse(arrangement).join('\n').replace(/[\x01\x02]/g,'');
 return {id:song.id,title:song.title,artist:song.artist||'',key:version?.key??song.key??'',chart:version?plain(version):song.chart||'',target:song.target||version?.key||song.key||'',capo:song.capo||0,versionName:song.version==='simple'?'Simplificada':song.versionName||'Principal',...(other?{alternative:{name:other[0]==='simple'?'Simplificada':'Principal',key:other[1].key,chart:plain(other[1])}}:song.alternative?{alternative:structuredClone(song.alternative)}:{}),tracks:structuredClone(song.tracks||[]),video:song.video||youtubeId(song.youtube||''),...(song.bpm?{bpm:song.bpm}:{})};
}
function setlistCopyFolders(songId){return personalPlaylists().filter(folder=>folder.songs.some(song=>song.id===songId))}
function validateSetlistSnapshot(snapshot,id){
 const text=(value,max)=>typeof value==='string'&&value.length<=max,key=value=>typeof value==='string'&&/^(?:[A-G][#b]?m?)?$/.test(value);
 if(!snapshot||snapshot.id!==id||!text(snapshot.title,300)||!text(snapshot.artist,300)||!text(snapshot.chart,680000)||!key(snapshot.key)||!key(snapshot.target)||!Number.isInteger(snapshot.capo)||snapshot.capo<0||snapshot.capo>11||snapshot.alternative&&(!text(snapshot.alternative.chart,680000)||!key(snapshot.alternative.key))||snapshot.video&&!/^[\w-]{11}$/.test(snapshot.video)||!Array.isArray(snapshot.tracks)||snapshot.tracks.length>100||snapshot.tracks.some(track=>!text(track.name,300)||typeof track.hash!=='string'||!/^[\w-]{1,150}$/.test(track.hash)))throw Error('Cópia da cifra inválida na setlist.');
 return snapshot;
}
function mountSetlistCopyChoices(el,songId,{currentId}={}){
 const folders=setlistCopyFolders(songId);if(!folders.length)return ()=>[];
 const section=node('section','','setlistCopyChoices');section.append(node('h3','Atualizar cópias nas setlists?'),node('p',currentId?'Selecione as pastas que receberão esta edição.':'A cifra do acervo será salva. Escolha também quais pastas recebem a atualização; as demais mantêm a cópia atual.'));
 for(const folder of folders){const label=node('label','','check'),check=node('input');check.type='checkbox';check.value=folder.id;check.checked=folder.id===currentId;label.append(check,node('span',playlistPath(folder)));section.append(label)}
 el.querySelector('.formfoot').before(section);return ()=>[...section.querySelectorAll('input:checked')].map(input=>input.value);
}
async function preserveSetlistCopies(snapshot){for(const folder of setlistCopyFolders(snapshot.id))await changePlaylist(folder.id,next=>{for(const song of next.songs)if(song.id===snapshot.id&&!song.snapshot)song.snapshot=structuredClone(snapshot)})}
async function updateSetlistCopies(snapshot,folderIds){for(const id of folderIds){await changePlaylist(id,folder=>{for(const song of folder.songs)if(song.id===snapshot.id)Object.assign(song,{title:snapshot.title,artist:snapshot.artist,snapshot:structuredClone(snapshot)})});if(typeof localStorage!=='undefined'){const key=personalToneKey(snapshot.id,'principal','setlist-'+id);localStorage.setItem(key,snapshot.target);localStorage.setItem(key+'.capo',String(snapshot.capo))}}}

async function loadSetlistSnapshot(entry){
 if(entry.snapshot)return structuredClone(entry.snapshot);
 const local=music(entry.id);if(local)return setlistSnapshot(local);
 if(entry.route?.startsWith('publicada/'))return setlistSnapshot(await catalogApi('/song/'+encodeURIComponent(entry.id)));
 return setlistSnapshot((await cultRead('/church/home/song/'+encodeURIComponent(entry.id))).data);
}
async function openSetlistSong(folderId,songId){
 const folder=readPlaylist(folderId),entry=folder?.songs.find(song=>song.id===songId);if(!entry){main.replaceChildren(node('p','Esta música não está nesta setlist.'));return}
 try{const snapshot=await loadSetlistSnapshot(entry);if(!entry.snapshot)await changePlaylist(folderId,next=>{const item=next.songs.find(song=>song.id===songId);if(item&&!item.snapshot)item.snapshot=structuredClone(snapshot)});
  mountSongScreen(snapshot,true,{scope:'setlist-'+folderId,back:{href:'#sequencia/'+folderId,label:'Voltar à setlist'},audioBase:'/api/band/church/home/audio/',editChart:displayed=>editSetlistSong(folderId,snapshot,displayed)});
 }catch(error){main.replaceChildren(node('h1',entry.title),node('p',error.message));}
}
function editSetlistSong(folderId,snapshot,displayed){
 const el=form('Editar cifra da setlist',field('Título','title',snapshot.title,'required maxlength="250"')+field('Artista','artist',snapshot.artist,'maxlength="250"')+picker('Tom escrito na cifra','key',selectKeys(snapshot.key,true))+picker('Tom que soa','target',selectKeys(displayed?.target||snapshot.target,true))+field('Capotraste','capo',displayed?.capo??snapshot.capo,'type="number" min="0" max="11" required')+area('Letra e acordes','chart',snapshot.chart,680000,12),async values=>{
  const folders=choices();if(!folders.length)throw Error('Escolha ao menos uma setlist para salvar a edição.');
  const next={...snapshot,title:requiredText(values.title,'o título'),artist:values.artist.trim(),key:values.key,target:values.target||soundingSongKey(values.key,Number(values.capo)),capo:Number(values.capo),chart:values.chart};if(!next.chart.trim())throw Error('Preencha a letra e os acordes.');
  await preserveSetlistCopies(snapshot);await updateSetlistCopies(next,folders);dialog.close();render();notice('Cifra atualizada nas '+folders.length+' setlist(s) escolhida(s).');
 },'Salvar nas setlists');el.classList.add('setlistChartEditor');const choices=mountSetlistCopyChoices(el,snapshot.id,{currentId:folderId});
}
