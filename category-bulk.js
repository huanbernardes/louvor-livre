async function categoryBulkPage(){
 const page=node('section','','accountPage categoryBulk');
 const back=node('a','Voltar à Administração','back');back.href='#admin';
 main.replaceChildren(page);
 page.append(back,node('h1','Categorizar músicas'));
 if(!canEditShared()){
  page.append(node('p','Entre com a conta que administra o acervo para categorizar as músicas.'));
  return;
 }
 const session=bandSession;
 const active=()=>page.isConnected&&bandSession===session&&canEditShared();
 const summary=node('p','','categoryBulkSummary');summary.setAttribute('role','status');
 const controls=node('div','','categoryBulkControls');
 const search=node('input');search.type='search';
 search.placeholder='Buscar por título ou artista';
 search.setAttribute('aria-label',search.placeholder);
 const filter=node('select');filter.setAttribute('aria-label','Mostrar músicas');
 for(const [value,label] of [['sem','Sem categoria'],['todas','Todas'],['Louvor','Louvor'],['Adoração','Adoração']]){
  filter.append(new Option(label,value));
 }
 const selectVisible=node('button','Selecionar visíveis');
 selectVisible.type='button';
 controls.append(search,filter,selectVisible);
 const actions=node('div','','categoryBulkActions');
 const selectedCount=node('span','Nenhuma música selecionada');
 selectedCount.setAttribute('role','status');
 const applyButtons=['Louvor','Adoração',''].map(category=>{
  const button=node('button',category?'Marcar como '+category:'Remover categoria',category?'primary':'');
  button.type='button';button.disabled=true;
  button.onclick=()=>apply(category,button);
  return button;
 });
 actions.append(selectedCount,...applyButtons);
 const list=node('ul','','categoryBulkList');
 const status=node('p','Carregando músicas…');status.setAttribute('role','status');
 page.append(summary,controls,actions,status,list);

 let songs=[],counts=null;
 const selected=new Set();
 const visible=()=>{
  const term=normalizedSongText(search.value),tokens=term.split(/\s+/).filter(Boolean);
  return songs.filter(song=>{
   if(filter.value==='sem'&&song.category)return false;
   if(filter.value!=='sem'&&filter.value!=='todas'&&song.category!==filter.value)return false;
   const text=normalizedSongText(song.title+' '+song.artist);
   return tokens.every(token=>text.includes(token));
  });
 };
 function drawSummary(){
  if(!counts)return;
  summary.textContent=counts.total+' músicas · '+counts.louvor+' de louvor · '+
   counts.adoracao+' de adoração · '+counts.semCategoria+' sem categoria';
 }
 function drawSelection(){
  selectedCount.textContent=selected.size
   ?selected.size+(selected.size===1?' música selecionada':' músicas selecionadas')
   :'Nenhuma música selecionada';
  for(const button of applyButtons)button.disabled=!selected.size;
 }
 function draw(){
  if(!page.isConnected)return;
  const rows=visible();
  list.replaceChildren();
  status.textContent=!counts?'Carregando músicas…'
   :rows.length?rows.length+(rows.length===1?' música na lista':' músicas na lista')
   :'Nenhuma música com esse filtro.';
  for(const song of rows){
   const row=node('li','','panel categoryBulkRow');
   const label=node('label','','categoryBulkChoice');
   const checkbox=node('input');checkbox.type='checkbox';
   checkbox.checked=selected.has(song.id);
   checkbox.setAttribute('aria-label','Selecionar '+song.title);
   checkbox.onchange=()=>{
    if(checkbox.checked)selected.add(song.id);else selected.delete(song.id);
    drawSelection();
   };
   const details=node('span','','categoryBulkDetails');
   details.append(node('strong',song.title),
    node('small',(song.artist||'Artista não informado')+' · '+(song.category||'Sem categoria')));
   label.append(checkbox,details);
   row.append(label);
   list.append(row);
  }
  drawSelection();
 }
 async function apply(category,button){
  if(!active()||!selected.size)return;
  const ids=[...selected];
  for(const item of applyButtons)item.disabled=true;
  button.textContent='Aplicando…';
  try{
   const result=await bandApi('/song-categories',{method:'PUT',body:{category,ids}});
   if(!active())return;
   songs=result.songs;counts=result.counts;
   selected.clear();
   drawSummary();draw();
   notice(result.updated
    ?result.updated+(result.updated===1?' música categorizada.':' músicas categorizadas.')
    :'As músicas selecionadas já estavam nessa categoria.');
  }catch(error){
   if(active())notice(error.message);
  }finally{
   button.textContent=category?'Marcar como '+category:'Remover categoria';
   if(active())drawSelection();
  }
 }
 search.oninput=draw;
 filter.onchange=draw;
 selectVisible.onclick=()=>{
  for(const song of visible())selected.add(song.id);
  draw();
 };
 try{
  const data=await bandApi('/song-categories');
  if(!active())return;
  songs=data.songs;counts=data.counts;
  drawSummary();draw();
 }catch(error){
  if(active())status.textContent=error.message;
 }
}
