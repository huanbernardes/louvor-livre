const setlistText=(value,max)=>typeof value==='string'&&value.length<=max;
export function validSetlistId(value,max=100){return typeof value==='string'&&value.length>0&&value.length<=max&&!/[\u0000-\u001f\u007f]/.test(value)&&!['__proto__','constructor','prototype'].includes(value)}
export function validateAccountSnapshot(snapshot,id){
 const key=value=>typeof value==='string'&&/^(?:[A-G][#b]?m?)?$/.test(value);
 if(!snapshot||snapshot.id!==id||!setlistText(snapshot.title,300)||!setlistText(snapshot.artist,300)||!setlistText(snapshot.chart,680000)||!key(snapshot.key)||!key(snapshot.target)||!Number.isInteger(snapshot.capo)||snapshot.capo<0||snapshot.capo>11||snapshot.alternative&&(!setlistText(snapshot.alternative.chart,680000)||!key(snapshot.alternative.key))||snapshot.video&&!/^[\w-]{11}$/.test(snapshot.video)||!Array.isArray(snapshot.tracks)||snapshot.tracks.length>100||snapshot.tracks.some(track=>!setlistText(track.name,300)||typeof track.hash!=='string'||!/^[\w-]{1,150}$/.test(track.hash)))throw Error('Cópia da cifra inválida na setlist.');
 return snapshot;
}
export function cleanAccountFolder(value){
 const id=value?.id;
 if(!validSetlistId(id)||!setlistText(value.title,150)||!value.title.trim()||value.parentId!=null&&!validSetlistId(value.parentId)||!Array.isArray(value.songs)||value.songs.length>2000)throw Error('Pasta de setlist inválida.');
 const songs=value.songs.map(song=>{
  if(!song||!validSetlistId(song.id,150)||!setlistText(song.title,300)||!song.title.trim()||song.artist!=null&&!setlistText(song.artist,300)||song.route!=null&&(!setlistText(song.route,500)||!/^(musicas|publicada|igreja|cultos|palco)\/[A-Za-z0-9_%./-]+$/.test(song.route)))throw Error('Música inválida na setlist.');
  if(song.snapshot)validateAccountSnapshot(song.snapshot,song.id);
  return {id:song.id,title:song.title,artist:song.artist||'',...(song.route?{route:song.route}:{}),...(song.snapshot?{snapshot:structuredClone(song.snapshot)}:{})};
 });
 return {id,title:value.title.trim(),parentId:value.parentId||null,songs};
}
export function validateAccountFolders(folders){
 if(folders.length>200||folders.reduce((sum,folder)=>sum+folder.songs.length,0)>2000||new TextEncoder().encode(JSON.stringify(folders)).byteLength>10000000)throw Error('As setlists excedem o limite de 200 pastas, 2.000 músicas ou 10 MB por conta.');
 const ids=new Set(folders.map(folder=>folder.id));if(ids.size!==folders.length)throw Error('Há pastas repetidas.');
 for(const folder of folders){const seen=new Set([folder.id]);let parent=folder.parentId;while(parent){if(!ids.has(parent)||seen.has(parent))throw Error('A hierarquia de pastas é inválida.');seen.add(parent);parent=folders.find(f=>f.id===parent).parentId}}
 return folders;
}

export function moveSetlistSong(source,destination,songId){
 if(!source||!destination||source.id===destination.id)throw Error('Escolha outra pasta de destino.');
 const matches=source.songs.filter(song=>song.id===songId);
 if(!matches.length)throw Error('A música já saiu da pasta de origem.');
 if(matches.length>1)throw Error('Há mais de uma cópia desta música na origem.');
 if(destination.songs.some(song=>song.id===songId))throw Error('A pasta de destino já contém esta música.');
 return [
  {...source,songs:source.songs.filter(song=>song.id!==songId)},
  {...destination,songs:[...destination.songs,matches[0]]}
 ];
}
