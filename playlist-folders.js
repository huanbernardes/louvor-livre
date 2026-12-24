function playlistPath(plan,plans=personalPlaylists()){
 const names=[plan.title],seen=new Set([plan.id]);let parent=plan.parentId;
 while(parent&&!seen.has(parent)){seen.add(parent);const p=plans.find(p=>p.id===parent);if(!p)break;names.unshift(p.title);parent=p.parentId}return names.join(' / ');
}
function setlistSongHref(folderId,songId){
 return '#setlist-song/'+encodeURIComponent(folderId)+'/'+encodeURIComponent(songId);
}

function setlistMoveDestinations(id,folders){
 const byId=new Map(folders.map(folder=>[folder.id,folder]));
 return folders.filter(folder=>{
  const visited=new Set();
  for(let current=folder;current;current=byId.get(current.parentId)){
   if(current.id===id||visited.has(current.id))return false;
   visited.add(current.id);
  }
  return true;
 });
}

function editSetlistFolder(folder){
 const accountId=bandSession?.user.id;
 const folders=personalPlaylists();
 const currentParent=folder.parentId||'';
 const destinations=setlistMoveDestinations(folder.id,folders)
  .map(destination=>({id:destination.id,path:playlistPath(destination,folders)}))
  .sort((a,b)=>a.path.localeCompare(b.path,'pt-BR'));
 const unavailableParent=currentParent&&!destinations.some(destination=>destination.id===currentParent);
 const options=opt('','Minhas pastas (nível principal)',currentParent)
  +(unavailableParent?opt(currentParent,'Manter destino atual',currentParent):'')
  +destinations.map(destination=>opt(destination.id,destination.path,currentParent)).join('');
 const fields=field('Nome da pasta','title',folder.title,'required maxlength="150"')
  +picker('Mover para','parentId',options);

 form('Editar pasta',fields,async values=>{
  if(bandSession?.user.id!==accountId)throw Error('A conta mudou. Reabra a pasta antes de salvar.');
  const title=requiredText(values.title,'o nome da pasta');
  const rename=title!==folder.title;
  const move=values.parentId!==currentParent;
  if(!rename&&!move){dialog.close();return}
  await changePlaylist(folder.id,current=>{
   if(move&&values.parentId&&!setlistMoveDestinations(current.id,personalPlaylists()).some(destination=>destination.id===values.parentId)){
    throw Error('Escolha outra pasta de destino. A organização das suas pastas mudou.');
   }
   if(rename)current.title=title;
   if(move)current.parentId=values.parentId||null;
  });
  dialog.close();
  render();
  notice('Alterações da pasta guardadas.');
 });
}

function openSetlistSongMove(sourceId,song){
 const accountId=setlistStore.ownerId;
 const folders=personalPlaylists();
 const destinations=folders.filter(folder=>folder.id!==sourceId)
  .map(folder=>({folder,path:playlistPath(folder,folders)}))
  .sort((a,b)=>a.path.localeCompare(b.path,'pt-BR'));
 if(!destinations.length){notice('Crie outra pasta para poder mover a música.');return}
 const first='<option value="" disabled selected>Escolha a pasta de destino</option>';
 const options=destinations.map(({folder,path})=>{
  const exists=folder.songs.some(entry=>entry.id===song.id);
  if(exists)return '<option disabled>'+esc(path)+' (já contém a música)</option>';
  return opt(folder.id,path);
 }).join('');
 const fields='<p>'+esc(song.title)+'</p>'+picker('Mover para','toId',first+options);
 const editor=form('Mover música',fields,async ({toId})=>{
  if(setlistStore.ownerId!==accountId)throw Error('A conta mudou. Reabra a pasta.');
  const pending=await setlistStore.moveSong(sourceId,toId,song.id);
  dialog.close();
  render();
  notice('Música movida para '+(readPlaylist(toId)?.title||'a pasta escolhida')+'.'+(pending?' Aguardando sincronização com a conta.':''));
 },'Mover');
 editor.elements.toId.required=true;
}

function findSetlistEntries(folders,query){
 const terms=songSearchText(query).split(/\s+/).filter(Boolean);
 if(!terms.length)return [];
 const matches=(...values)=>{
  const text=songSearchText(values.filter(Boolean).join(' '));
  return terms.every(term=>text.includes(term));
 };
 const results=[];
 for(const folder of folders){
  const path=playlistPath(folder,folders);
  if(matches(path))results.push({folder,path});
  for(const song of folder.songs){
   if(matches(song.title,song.artist,path))results.push({folder,path,song});
  }
 }
 return results;
}

function mountSetlistSearch(folders,tree){
 const controls=node('label','Buscar em minhas pastas','setlistSearchField');
 const input=node('input'),status=node('p','','setlistSearchStatus');
 const results=node('div','','readerFolderList setlistSearchResults');
 input.type='search';
 input.placeholder='Nome da pasta, música ou artista';
 input.autocomplete='off';
 status.setAttribute('role','status');
 controls.append(input);
 tree.before(controls,status,results);
 const pageSize=40;
 let visible=pageSize;
 function draw(){
  const searching=Boolean(input.value.trim());
  tree.hidden=searching;
  results.hidden=!searching;
  status.textContent='';
  results.replaceChildren();
  if(!searching)return;
  const entries=findSetlistEntries(folders,input.value);
  status.textContent=entries.length
   ?entries.length+(entries.length===1?' resultado':' resultados')
   :'Nenhuma pasta ou cifra encontrada.';
  for(const {folder,path,song} of entries.slice(0,visible)){
   const row=node('a','','readerFolderRow');
   const folderId=encodeURIComponent(folder.id);
   row.href=song?setlistSongHref(folder.id,song.id):'#sequencia/'+folderId;
   const icon=node('span',song?'♫':'▱','readerFolderIcon');
   icon.setAttribute('aria-hidden','true');
   const identity=node('span');
   identity.append(node('strong',song?.title||folder.title));
   identity.append(node('small',song?[song.artist,path].filter(Boolean).join(' · '):path));
   const arrow=node('span','›');arrow.setAttribute('aria-hidden','true');
   row.append(icon,identity,arrow);
   results.append(row);
  }
  if(entries.length>visible){
   const more=node('button','Mostrar mais resultados');
   more.type='button';
   more.onclick=()=>{visible+=pageSize;draw();results.children[visible-pageSize]?.focus()};
   results.append(more);
  }
 }
 input.oninput=()=>{visible=pageSize;draw()};
 draw();
}

async function addReaderToPlaylist(song,published,context){
 const owner=setlistStore.ownerId;
 const route=context.route||location.hash.slice(1);
 if(owner&&!personalPlaylists().length)await setlistStore.connect();
 if(owner!==setlistStore.ownerId||context.active?.()===false)return;
 const choices=personalPlaylists(),content='<p class="readerSetlistHint">Escolha uma ou mais setlists para <strong>'+esc(song.title)+'</strong>.</p><div class="readerSetlistSelectTools"><button type="button" data-new-setlist>Criar setlist +</button><label class="check"><input type="checkbox" data-select-all>Selecionar todas</label></div><div class="readerNewSetlist" '+(choices.length?'hidden':'')+'>'+field('Nome da nova setlist','title','','maxlength="150"')+'</div><div class="readerSetlistChoices">'+choices.map(p=>{const added=p.songs.some(s=>s.id===song.id);return '<label class="readerSetlistChoice"><input type="checkbox" name="playlist" value="'+esc(p.id)+'" '+(added?'checked disabled':'')+'><span><strong>'+esc(p.title)+'</strong><small>'+esc(p.parentId?playlistPath(p,choices):p.songs.length+' músicas')+(added?' · Já adicionada':'')+'</small></span></label>'}).join('')+'</div>';
 const el=form(context.title||'Adicionar a outras setlists',content,async(f,formElement)=>{
  if(owner!==setlistStore.ownerId)throw Error('A conta mudou. Abra o seletor novamente.');
  const entry={id:song.id,title:song.title,artist:song.artist||'',snapshot:setlistSnapshot(song),route:/^(musicas|publicada|igreja|cultos|palco)\//.test(route)?route:(published?'publicada/':'musicas/')+song.id};
  const selected=new FormData(formElement).getAll('playlist'),title=f.title.trim();if(!selected.length&&!title)throw Error('Selecione uma setlist ou crie uma nova.');
  for(const id of selected)await changePlaylist(id,p=>{if(!p.songs.some(s=>s.id===song.id))p.songs.push(entry)});
  if(title){const id=uid();await savePlaylist({id,title,songs:[entry]})}
  dialog.close();notice('Música adicionada a '+(selected.length+(title?1:0))+' setlist(s).');
 },'✓ Adicionar');el.classList.add('readerSetlistPicker');
 const update=()=>{const checkboxes=[...el.querySelectorAll('input[name=playlist]:not(:disabled)')],count=checkboxes.filter(input=>input.checked).length,all=el.querySelector('[data-select-all]');all.checked=Boolean(checkboxes.length)&&count===checkboxes.length;all.indeterminate=count>0&&count<checkboxes.length;el.querySelector('.formfoot .primary').disabled=!count&&!el.elements.title.value.trim()};
 el.querySelector('[data-select-all]').onchange=e=>{el.querySelectorAll('input[name=playlist]:not(:disabled)').forEach(input=>input.checked=e.target.checked);update()};
 el.querySelectorAll('input[name=playlist]').forEach(input=>input.onchange=update);el.elements.title.oninput=update;
 el.querySelector('[data-new-setlist]').onclick=()=>{const area=el.querySelector('.readerNewSetlist');area.hidden=!area.hidden;if(!area.hidden)el.elements.title.focus();else el.elements.title.value='';update()};update();
}
function validatePlaylistPackage(data){
 if(data?.format!=='louvor-setlists-1'||!Array.isArray(data.folders)||!data.folders.length||data.folders.length>200)throw Error('Arquivo de setlists inválido.');
 const ids=new Set();let count=0;
 for(const f of data.folders){if(typeof f.id!=='string'||f.id.length>100||ids.has(f.id)||typeof f.title!=='string'||!f.title.trim()||f.title.length>150||!Array.isArray(f.songs))throw Error('Pasta inválida.');ids.add(f.id);count+=f.songs.length;
  for(const s of f.songs){if(s.snapshot)validateSetlistSnapshot(s.snapshot,s.id);if(typeof s.id!=='string'||s.id.length>150||typeof s.title!=='string'||s.title.length>300||s.artist!=null&&(typeof s.artist!=='string'||s.artist.length>300)||s.route!=null&&(typeof s.route!=='string'||s.route.length>500||!/^(musicas|publicada|igreja|cultos|palco)\/[A-Za-z0-9_%./-]+$/.test(s.route)))throw Error('Referência de música inválida.');}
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
 if(!file||file.size>10000000)throw Error('Escolha um arquivo de setlists de até 10 MB.');
 const data=validatePlaylistPackage(JSON.parse(await file.text())),mapping=new Map(data.folders.map(p=>[p.id,uid()]));
 const folders=data.folders.map(p=>({id:mapping.get(p.id),title:p.title,parentId:p.parentId?mapping.get(p.parentId):null,songs:p.songs.map(s=>({id:s.id,title:s.title,artist:s.artist||'',...(s.route?{route:s.route}:{}),...(s.snapshot?{snapshot:setlistSnapshot(s.snapshot)}:{})}))}));
 await savePlaylistBatch(folders);return mapping.get(data.folders[0].id);

}
function playlistFoldersPage(id){
 if(id)try{id=decodeURIComponent(id)}catch{}
 const plans=personalPlaylists(),selected=id?readPlaylist(id):null,page=node('section','','readerSetlistPage');main.replaceChildren(page);
 if(id&&!selected){page.append(node('h1','Setlist ainda não disponível. Aguarde a sincronização ou confira a conta conectada.'));setlistStore.mountStatus(page);return}
 const back=node('a',selected?(selected.parentId?'Pasta anterior':'Minhas pastas'):'Repertórios','back');back.href=selected?(selected.parentId?'#sequencia/'+encodeURIComponent(selected.parentId):'#cultos/pastas'):'#cultos';const hero=node('header','','readerSetlistHero'),identity=node('div');identity.append(node('h1',selected?selected.title:'Repertórios'),node('p',selected?selected.songs.length+(selected.songs.length===1?' música':' músicas'):'Guarde e organize suas cifras em pastas.'));if(selected)hero.append(back);hero.append(identity);page.append(hero);if(!selected)mountRepertoireSections(page,'folders');setlistStore.mountStatus(page);
 const tools=node('div','','tools'),create=node('button',selected?'+ Subpasta':'+ Pasta','primary'),share=node('button','Compartilhar pastas'),load=node('input'),loadLabel=node('label','Importar setlists');load.type='file';load.accept='.json,application/json';loadLabel.append(load);const sharing=node('details','','readerSetlistSharing');sharing.append(node('summary','Compartilhar / importar'),share,loadLabel,node('p','O arquivo leva as pastas e a ordem. As músicas precisam estar no acervo dos outros músicos.'));tools.append(create,sharing);page.append(tools);
 if(selected){
  if(selected.songs.length){
   const start=node('a','Começar pela primeira','button primary');
   start.href=setlistSongHref(id,selected.songs[0].id);
   create.classList.remove('primary');
   tools.prepend(start);
  }
  const edit=node('button','Editar pasta');
  edit.type='button';
  edit.onclick=()=>editSetlistFolder(readPlaylist(id)||selected);
  tools.insertBefore(edit,sharing);
 }
 create.onclick=()=>form(selected?'Criar subpasta':'Criar pasta',field('Nome da pasta','title','','required maxlength="150"'),async f=>{const title=requiredText(f.title,'o nome'),folderId=uid();await savePlaylist({id:folderId,title,parentId:id||null,songs:[]});dialog.close();render()},'Criar');
 share.onclick=async()=>{try{const data=exportPlaylistTree(id),file=new File([JSON.stringify(data,null,2)],'louvor-setlists.json',{type:'application/json'});if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:selected?.title||'Setlists'});return}const url=URL.createObjectURL(file),a=node('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notice('Arquivo de setlists baixado para compartilhar.')}catch(error){if(error.name!=='AbortError')notice(error.message)}};
 load.onchange=async()=>{try{const first=await importPlaylistFile(load.files[0]);location.hash='sequencia/'+first}catch(error){notice(error.message)}};
 const folders=node('div','','readerFolderList');page.append(folders);
 for(const p of plans.filter(p=>id?p.parentId===id:!p.parentId)){const a=node('a','','readerFolderRow'),identity=node('span');a.href='#sequencia/'+encodeURIComponent(p.id);identity.append(node('strong',p.title),node('small',p.songs.length+' músicas'));a.append(node('span','▱','readerFolderIcon'),identity,node('span','›'));folders.append(a)}
 if(folders.children.length)folders.prepend(node('h2',selected?'Subpastas':'Pastas'));if(!selected){if(plans.length)mountSetlistSearch(plans,folders);if(!plans.length){const empty=node('section','','readerSetlistEmpty'),first=node('button','Criar primeira pasta','primary');empty.append(node('h2','Organize seu primeiro repertório'),node('p','Crie uma pasta e adicione as músicas pelo ícone de pasta no leitor.'),first);first.onclick=()=>create.click();page.append(empty)}return;}
 const search=node('input');search.type='search';search.placeholder='Buscar cifra na setlist…';search.setAttribute('aria-label','Buscar nesta setlist');page.insertBefore(search,folders);const list=node('div','','readerSetlistSongs');page.append(list);
 function draw(){list.replaceChildren();for(const [index,song] of selected.songs.entries()){
  if(!songSearchText([song.title,song.artist].join(' ')).includes(songSearchText(search.value)))continue;
  const row=node('div','','readerSetlistSong'),a=node('a','','readerSetlistSongLink'),identity=node('span');a.href=setlistSongHref(id,song.id);identity.append(node('strong',song.title),node('small',song.artist||''));a.append(node('span',String(index+1),'readerSongPosition'),identity);row.append(a);
  songOrderHandle(list,row,index,song.title,async(from,to)=>{await changePlaylist(id,p=>{const current=p.songs.findIndex(entry=>entry.id===song.id),target=p.songs.findIndex(entry=>entry.id===selected.songs[to]?.id);if(current<0||target<0)throw Error('A pasta mudou. Atualize a lista antes de reordenar.');moveSongEntry(p.songs,current,target)});render()});
  const move=node('button','Mover','setlistSongMove');
  move.type='button';
  move.setAttribute('aria-label','Mover '+song.title);
  move.onclick=()=>openSetlistSongMove(id,song);
  row.append(move);
  const remove=node('button','×','readerOrderControl');remove.setAttribute('aria-label','Retirar '+song.title);remove.onclick=async()=>{try{await changePlaylist(id,p=>{const current=p.songs.findIndex(entry=>entry.id===song.id);if(current>=0)p.songs.splice(current,1)});render()}catch(error){notice(error.message)}};row.append(remove);list.append(row)
 }}search.oninput=draw;draw();
 const add=node('button','+ Adicionar música','primary');add.onclick=async()=>{try{const songs=bandSession?.role==='leader'?db.songs:(await sharedList('/church/home')).data.songs;modal('Adicionar música à setlist','<section id="folderSongPicker"></section><button type="button" data-act="close">Fechar</button>');mountSongPicker($('folderSongPicker'),songs,async song=>{await changePlaylist(id,p=>{if(p.songs.some(s=>s.id===song.id))throw Error('Esta música já está na setlist.');p.songs.push({id:song.id,title:song.title,artist:song.artist||'',route:'musicas/'+song.id})});dialog.close();render();notice('Música adicionada à setlist.')}).focus()}catch(error){notice(error.message)}};page.append(add);
}
