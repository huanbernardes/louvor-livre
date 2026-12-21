function playlistPath(plan,plans=personalPlaylists()){
 const names=[plan.title],seen=new Set([plan.id]);let parent=plan.parentId;
 while(parent&&!seen.has(parent)){seen.add(parent);const p=plans.find(p=>p.id===parent);if(!p)break;names.unshift(p.title);parent=p.parentId}return names.join(' / ');
}
function addReaderToPlaylist(song,published,context){
 const choices=personalPlaylists(),picker='<label>Pasta / setlist<select name="playlist"><option value="">Criar nova pasta</option>'+choices.map(p=>opt(p.id,playlistPath(p,choices),'')).join('')+'</select></label>';
 const el=form('Adicionar à setlist',picker+field('Nome da nova pasta','title','','maxlength="150"'),async f=>{
  const route=location.hash.slice(1),entry={id:song.id,title:song.title,artist:song.artist||'',route:/^(musicas|publicada|igreja|cultos|palco)\//.test(route)?route:(published?'publicada/':'musicas/')+song.id};
  if(f.playlist)await changePlaylist(f.playlist,p=>{if(p.songs.some(s=>s.id===song.id))throw Error('Esta música já está na pasta.');p.songs.push(entry)});
  else{const title=requiredText(f.title,'o nome da pasta'),id=uid();localStorage.setItem(playlistPrefix+id,JSON.stringify({id,title,songs:[entry]}))}
  dialog.close();notice('Música adicionada à setlist neste aparelho.');
 },'Adicionar');el.elements.playlist.onchange=()=>el.elements.title.closest('label').hidden=Boolean(el.elements.playlist.value);
}
function validatePlaylistPackage(data){
 if(data?.format!=='louvor-setlists-1'||!Array.isArray(data.folders)||!data.folders.length||data.folders.length>200)throw Error('Arquivo de setlists inválido.');
 const ids=new Set();let count=0;
 for(const f of data.folders){if(typeof f.id!=='string'||f.id.length>100||ids.has(f.id)||typeof f.title!=='string'||!f.title.trim()||f.title.length>150||!Array.isArray(f.songs))throw Error('Pasta inválida.');ids.add(f.id);count+=f.songs.length;
  for(const s of f.songs)if(typeof s.id!=='string'||s.id.length>150||typeof s.title!=='string'||s.title.length>300||s.artist!=null&&(typeof s.artist!=='string'||s.artist.length>300)||s.route!=null&&(typeof s.route!=='string'||s.route.length>500||!/^(musicas|publicada|igreja|cultos|palco)\/[A-Za-z0-9_%./-]+$/.test(s.route)))throw Error('Referência de música inválida.');
 }
 if(count>2000)throw Error('A setlist excede 2.000 músicas.');
 for(const f of data.folders){const seen=new Set([f.id]);let parent=f.parentId;while(parent){if(!ids.has(parent)||seen.has(parent))throw Error('Hierarquia de pastas inválida.');seen.add(parent);parent=data.folders.find(p=>p.id===parent).parentId}}
 return data;
}
function exportPlaylistTree(id,plans=personalPlaylists()){
 const folders=[],seen=new Set();function collect(parent){for(const p of plans.filter(p=>p.parentId===parent)){if(seen.has(p.id))continue;seen.add(p.id);folders.push(p);collect(p.id)}}
 if(id){const root=plans.find(p=>p.id===id);if(!root)throw Error('Pasta indisponível.');seen.add(id);folders.push({...root,parentId:null});collect(id)}else collect(undefined);
 // Older root records may explicitly use null.
 if(!id)for(const p of plans.filter(p=>p.parentId===null&&!seen.has(p.id))){folders.push(p);seen.add(p.id);collect(p.id)}
 return validatePlaylistPackage({format:'louvor-setlists-1',folders});
}
async function importPlaylistFile(file){
 if(!file||file.size>1000000)throw Error('Escolha um arquivo de setlists de até 1 MB.');
 const data=validatePlaylistPackage(JSON.parse(await file.text())),mapping=new Map(data.folders.map(p=>[p.id,uid()])),written=[];
 try{for(const p of data.folders){const id=mapping.get(p.id);localStorage.setItem(playlistPrefix+id,JSON.stringify({id,title:p.title,parentId:p.parentId?mapping.get(p.parentId):undefined,songs:p.songs.map(s=>({id:s.id,title:s.title,artist:s.artist||'',...(s.route?{route:s.route}:{})}))}));written.push(id)}}
 catch(error){for(const id of written)localStorage.removeItem(playlistPrefix+id);throw error}return mapping.get(data.folders[0].id);
}
function playlistFoldersPage(id){
 const plans=personalPlaylists(),selected=id?readPlaylist(id):null;main.replaceChildren();
 if(id&&!selected){main.append(node('h1','Setlist indisponível neste aparelho.'));return}
 const back=node('a',selected?'← '+(selected.parentId?'Pasta anterior':'Minhas setlists'):'← Repertórios','back');back.href=selected?(selected.parentId?'#sequencia/'+selected.parentId:'#setlists'):'#cultos';main.append(back,node('h1',selected?selected.title:'Minhas setlists'));
 const tools=node('div','','tools'),create=node('button',selected?'+ Subpasta':'+ Pasta'),share=node('button','Compartilhar pastas'),load=node('input'),loadLabel=node('label','Importar setlists');load.type='file';load.accept='.json,application/json';loadLabel.append(load);tools.append(create,share,loadLabel);main.append(tools,node('p','Pastas e ordem ficam neste aparelho. O arquivo compartilhado leva as referências; as músicas precisam estar disponíveis no acervo dos outros músicos.'));
 create.onclick=()=>form(selected?'Criar subpasta':'Criar pasta',field('Nome da pasta','title','','required maxlength="150"'),async f=>{const title=requiredText(f.title,'o nome'),folderId=uid();localStorage.setItem(playlistPrefix+folderId,JSON.stringify({id:folderId,title,parentId:id||undefined,songs:[]}));dialog.close();render()},'Criar');
 share.onclick=async()=>{try{const data=exportPlaylistTree(id),file=new File([JSON.stringify(data,null,2)],'louvor-setlists.json',{type:'application/json'});if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:selected?.title||'Setlists'});return}const url=URL.createObjectURL(file),a=node('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notice('Arquivo de setlists baixado para compartilhar.')}catch(error){if(error.name!=='AbortError')notice(error.message)}};
 load.onchange=async()=>{try{const first=await importPlaylistFile(load.files[0]);location.hash='sequencia/'+first}catch(error){notice(error.message)}};
 const folders=node('div','','musicianList');main.append(folders);
 for(const p of plans.filter(p=>id?p.parentId===id:!p.parentId)){const a=node('a','','musicianRow');a.href='#sequencia/'+p.id;a.append(node('strong','▱ '+p.title),node('small',p.songs.length+' músicas'));folders.append(a)}
 if(!selected)return;
 const search=node('input');search.type='search';search.placeholder='Buscar nesta setlist';search.setAttribute('aria-label','Buscar nesta setlist');main.append(search);const list=node('div','','musicianList');main.append(list);
 function draw(){list.replaceChildren();for(const [index,song] of selected.songs.entries()){
  if(![song.title,song.artist].join(' ').toLocaleLowerCase('pt-BR').includes(search.value.toLocaleLowerCase('pt-BR')))continue;
  const row=node('div','','musicianRow'),a=node('a',String(index+1)+'. '+song.title,'musicianSong');a.href='#'+(song.route||'publicada/'+song.id);row.append(a);
  for(const [delta,label] of [[-1,'Subir'],[1,'Descer'],[0,'Retirar']]){const button=node('button',delta<0?'↑':delta>0?'↓':'×');button.setAttribute('aria-label',label+' '+song.title);button.disabled=delta!==0&&!selected.songs[index+delta];button.onclick=async()=>{try{await changePlaylist(id,p=>{const i=p.songs.findIndex(s=>s.id===song.id);if(i<0)return;if(!delta)p.songs.splice(i,1);else if(p.songs[i+delta])[p.songs[i],p.songs[i+delta]]=[p.songs[i+delta],p.songs[i]]});render()}catch(error){notice(error.message)}};row.append(button)}list.append(row)
 }}search.oninput=draw;draw();
 const add=node('a','Buscar músicas para adicionar','button');add.href='#louvores';main.append(add);
}
