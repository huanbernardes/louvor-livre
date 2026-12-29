let searchPageQuery='';
const searchFavoriteScope='igreja-home';

async function openSearchSongDestination(song,active){
 const session=bandSession;
 const stillHere=()=>active()&&bandSession===session;
 async function openFolders(keepingDialog=()=>true){
  const isActive=()=>stillHere()&&keepingDialog();
  const route='igreja/home/'+encodeURIComponent(song.id);
  const snapshot=await loadSetlistSnapshot({id:song.id,route});
  if(!isActive())return;
  const preference=personalToneKey(song.id,'principal',searchFavoriteScope);
  snapshot.target=readPersonalTone(preference,snapshot.key)||snapshot.target;
  try{
   const capo=localStorage.getItem(preference+'.capo');
   if(/^(?:[0-9]|1[01])$/.test(capo||''))snapshot.capo=Number(capo);
  }catch{}
  await addReaderToPlaylist(snapshot,true,{route,active:isActive,title:'Adicionar a Minhas pastas'});
 }
 if(!canEditShared()){await openFolders();return}
 form('Adicionar música',
  '<p>'+esc(song.title)+'</p>'+picker('Destino', 'destination',opt('folders','Minhas pastas (setlists)','folders')+opt('church','Repertório da igreja','folders')),
  async({destination})=>{
   const choosing=saveContext();
   if(!stillHere())throw Error('A conta mudou. Abra o seletor novamente.');
   if(destination==='folders'){await openFolders(choosing);return}
   if(!canEditShared())throw Error('Entre como responsável para editar o repertório da igreja.');
   const {data}=await sharedList('/open-plans');
   if(!stillHere()||!choosing())return;
   const plans=data.plans.slice().sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
   const options=opt('','Novo repertório','')+plans.map(plan=>{
    const exists=plan.items.some(item=>item.songId===song.id);
    const label=plan.title+' · '+dateText(plan.date);
    return exists?'<option disabled>'+esc(label+' · Já adicionada')+'</option>':opt(plan.id,label,'');
   }).join('');
   form('Adicionar ao repertório da igreja',picker('Repertório','planId',options),({planId})=>{
    if(!stillHere())throw Error('A conta mudou. Abra o seletor novamente.');
    openSharedPlanEditor(plans.find(plan=>plan.id===planId),data.songs,{songId:song.id});
   },'Continuar');
  },'Continuar');
}

async function searchPage(){
 const page=node('section','','searchPage');
 const hero=node('header','','searchHero');
 const brand=node('h1','Buscar louvores');
 const form=node('form','','globalSongSearch');
 const input=node('input');
 const submit=node('button','','searchSubmit');
 const history=node('button','','searchHistoryToggle');
 const favorites=node('a','Favoritas','searchFavorites');
 const status=node('p','','searchPageStatus');
 const list=node('div','','searchSongList');

 input.type='search';
 input.placeholder='Música, artista ou trecho da letra';
 input.setAttribute('aria-label',input.placeholder);
 input.value=searchPageQuery;
 submit.type='submit';submit.title='Buscar';submit.setAttribute('aria-label','Buscar');submit.innerHTML=icon('search');
 history.type='button';history.title='Histórico';history.setAttribute('aria-label','Mostrar histórico de buscas');history.innerHTML=icon('clock');
 favorites.href='#favoritos';favorites.insertAdjacentHTML('afterbegin',icon('heart'));
 status.setAttribute('role','status');
 form.append(input,submit,history);
 hero.append(brand,form,favorites);
 page.append(hero,status,list);
 main.replaceChildren(page);

 let generation=0,timer,rows=[],historyMode=true;
 function songRow(song){
  const row=node('li','','searchSongRow');
  const link=node('a','','searchSongIdentity');
  link.href='#igreja/home/'+encodeURIComponent(song.id)+'/busca';
  link.append(node('strong',song.title),node('small',song.artist||'Artista não informado'));
  const term=normalizedSongText(searchPageQuery);
  if(term&&!normalizedSongText(song.title).includes(term)&&!normalizedSongText(song.artist).includes(term))
   link.append(node('small',' · trecho da letra','searchMatchReason'));
  link.onclick=()=>{
   void fetch('/api/band/search-history',{method:'POST',credentials:'same-origin',keepalive:true,
    headers:{'content-type':'application/json'},body:JSON.stringify({songId:song.id})}).catch(()=>{});
  };
  const add=node('button','','searchSongAdd');
  add.type='button';add.innerHTML=icon('plus');
  add.setAttribute('aria-label','Adicionar '+song.title+' ao repertório ou setlist');
  add.title='Adicionar ao repertório ou setlist';
  add.onclick=async()=>{
   add.disabled=true;
   try{await openSearchSongDestination(song,()=>page.isConnected&&add.isConnected)}
   catch(error){if(page.isConnected)notice(error.message)}
   finally{add.disabled=false}
  };
  row.append(link,add,favoriteButton(song,searchFavoriteScope));
  return row;
 }
 function draw(){
  if(!page.isConnected)return;
  list.replaceChildren();
  const grouped=!historyMode&&rows.some(song=>song.category);
  const sections=grouped?['Louvor','Adoração','Outras músicas'].map(label=>({
   label,songs:rows.filter(song=>(song.category||'Outras músicas')===label)
  })): [{label:'',songs:rows}];
  for(const {label,songs} of sections){
   if(!songs.length)continue;
   const group=node('section','','searchSongGroup');
   if(label){
    const header=node('header');
    header.append(node('h2',label),node('span',songs.length+(songs.length===1?' música':' músicas')));
    group.append(header);
   }
   const items=node('ul');
   const more=node('button',label?'Mostrar mais em '+label:'Mostrar mais músicas','searchMore');
   more.type='button';
   const showBatch=(focus=false)=>{
    const next=songs.slice(items.children.length,items.children.length+40).map(songRow);
    items.append(...next);
    if(focus)next[0]?.querySelector('a').focus();
    more.hidden=items.children.length>=songs.length;
   };
   more.onclick=()=>showBatch(true);
   showBatch();
   group.append(items,more);list.append(group);
  }
 }
 async function load(term){
  const current=++generation;
  clearTimeout(timer);
  historyMode=!term;
  rows=[];
  draw();
  status.textContent=term?'Buscando no acervo…':'Carregando histórico…';
  try{
   const route=term?'/church/home?search='+encodeURIComponent(term.slice(0,200)):'/search-history';
   const response=await fetch('/api/band'+route,{credentials:'same-origin'});
   if(!response.ok)throw Error(term?'Não foi possível pesquisar agora.':'Não foi possível abrir o histórico.');
   const data=await response.json();
   if(!page.isConnected||current!==generation)return;
   rows=data.songs;
   if(term){
    const artist=normalizedSongText(term);
    const score=song=>{const title=normalizedSongText(song.title),who=normalizedSongText(song.artist);
     if(title.startsWith(artist))return 0;if(title.includes(artist))return 1;
     if(who===artist)return 2;if(who.includes(artist))return 3;return 4};
    rows.sort((a,b)=>score(a)-score(b)||a.title.localeCompare(b.title,'pt-BR',{numeric:true}));
   }
   status.textContent=term
    ?(rows.length?rows.length+(rows.length===1?' música encontrada':' músicas encontradas'):'Nenhuma música encontrada. Tente outro nome ou artista.')
    :(rows.length?'Histórico de buscas · visível para todos':'As músicas abertas pela busca aparecerão aqui para todos.');
   draw();
  }catch(error){if(page.isConnected&&current===generation)status.textContent=error.message}
 }
 form.onsubmit=event=>{event.preventDefault();void load(searchPageQuery=input.value.trim())};
 input.oninput=()=>{
  searchPageQuery=input.value.trim();
  generation++;
  clearTimeout(timer);
  timer=setTimeout(()=>void load(searchPageQuery),200);
 };
 history.onclick=()=>{input.value=searchPageQuery='';void load('')};
 document.title='Buscar · Louvor Livre';
 await load(searchPageQuery);
}
