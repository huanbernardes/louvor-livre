const favoritePrefix='louvor.favorita.v1.';
function musicScope(){return bandSession?'banda-'+bandSession.band.id:'local';}
function favoriteStorageKey(song,scope){return favoritePrefix+scope+'.'+song.id;}
function favoriteButton(song,scope,onChange){
 const button=node('button','','favoriteHeart');button.type='button';
 const key=favoriteStorageKey(song,scope);
 function update(){
  let saved=false;try{saved=localStorage.getItem(key)==='1';}catch{}
  button.innerHTML=icon('heart');button.setAttribute('aria-pressed',String(saved));
  button.setAttribute('aria-label',(saved?'Remover dos favoritos: ':'Favoritar: ')+song.title);
  button.title=button.getAttribute('aria-label');return saved;
 }
 button.onclick=()=>{
  try{if(update())localStorage.removeItem(key);else localStorage.setItem(key,'1');}
  catch{notice('O navegador não conseguiu salvar seus favoritos.');return;}
  update();onChange?.();
 };
 update();return button;
}
let catalogQuery='',favoriteQuery='',catalogFilter='all';
async function musicianPanel(onlyFavorites){
 main.innerHTML='';
 const panel=node('section','','musicianPanel');
 const header=node('header','',onlyFavorites?'musicHero favHero':'musicHero');
 header.append(node('h1',onlyFavorites?'Meus favoritos':'Buscar músicas'));
 const count=node('p','Carregando músicas…');header.append(count);
 const find=node('label','','musicSearch');
 const input=document.createElement('input');input.type='search';input.placeholder='Buscar música, artista ou tom';input.setAttribute('aria-label',input.placeholder);input.value=onlyFavorites?favoriteQuery:catalogQuery;
 find.innerHTML=icon('search');find.append(input);
 const filters=node('div','','catalogFilters');filters.setAttribute('role','group');filters.setAttribute('aria-label','Filtrar por conteúdo');
 for(const [value,label] of [['all','Todas'],['chart','Cifra no app'],['reference','Links externos']]){
  const button=node('button',label);button.type='button';button.dataset.filter=value;
  button.onclick=()=>{catalogFilter=value;draw()};filters.append(button);
 }
 const status=node('p','','musicStatus'),list=node('div','','musicianList');
 count.setAttribute('aria-live','polite');
 main.append(panel);panel.append(header,status,list);header.append(find);if(!onlyFavorites)header.append(filters);
 const localScope=musicScope();let published=[],ready=location.protocol==='file:';
 function draw(){
  if(!panel.isConnected)return;
  const collection=[...published,...bundledPsalms];
  const pubIds=new Set(collection.map(s=>s.id));
  const rows=[...collection.map(song=>({song,scope:'publica'})),...db.songs.filter(s=>onlyFavorites||!pubIds.has(s.id)).map(song=>({song,scope:localScope}))];
  const fold=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const term=fold(input.value.trim());
  const available=onlyFavorites?rows.filter(({song,scope})=>{try{return localStorage.getItem(favoriteStorageKey(song,scope))==='1';}catch{return false;}}):rows;
  available.sort((a,b)=>a.song.title.localeCompare(b.song.title,'pt-BR',{numeric:true}));
  for(const b of filters.children)b.setAttribute('aria-pressed',String(b.dataset.filter===catalogFilter));
  list.replaceChildren();let matches=0;
  for(const {song,scope} of available){
   const raw=song.versions?.[song.version]?.pre||'';
   const kind=song.kind||(song.chart?'chart':raw?(chartReferences(raw.replace(/<br\s*\/?>/gi,'\n'))?'reference':'chart'):'media');
   if(!onlyFavorites&&catalogFilter!=='all'&&catalogFilter!==kind)continue;
   if(term&&!fold([song.title,song.artist,song.target,song.key,song.chart,...Object.values(song.versions||{}).map(v=>v.pre.replace(/<[^>]*>/g,' '))].filter(Boolean).join(' ')).includes(term))continue;
   matches++;
   const row=node('div','','musicianRow'),a=node('a','','musicianSong');
   a.href='#'+(scope==='publica'?'publicada':'musicas')+'/'+encodeURIComponent(song.id);
   const badge=node('span',song.title.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase(),'musicInitial');
   badge.dataset.color=String(song.title.codePointAt(0)%5);badge.setAttribute('aria-hidden','true');
   const names=node('span','','musicianName');names.append(node('strong',song.title),node('small',[song.artist,kind==='chart'?'Cifra no app':kind==='reference'?'Link externo':'Sem cifra'].filter(Boolean).join(' · ')));
   a.append(badge,names);row.append(a,favoriteButton(song,scope,onlyFavorites?draw:null));list.append(row);
  }
  if(ready)count.textContent=matches+(matches===1?' música':' músicas')+(onlyFavorites?' nos favoritos':term?' na busca':'');
  if(ready&&!list.children.length)list.append(node('p',term?'Nenhuma música corresponde à busca.':onlyFavorites?'Toque no coração de uma música para salvá-la aqui.':'Nenhuma música disponível.'));
 }
 input.oninput=()=>{if(onlyFavorites)favoriteQuery=input.value;else catalogQuery=input.value;draw();};

 draw();
 if(!ready){
  try{published=await catalogApi('');}catch{status.textContent='Não foi possível carregar as músicas publicadas.';const retry=node('button','Tentar novamente');retry.onclick=()=>musicianPanel(onlyFavorites);status.append(' ',retry);}
  ready=true;draw();
 }
}
window.addEventListener('storage',e=>{if(e.key?.startsWith(favoritePrefix)&&['','inicio','favoritos'].includes(query()[0]))render();});
const playlistPrefix='louvor.repertorio.publico.v1.';
function readPlaylist(id){
 try{const raw=localStorage.getItem(playlistPrefix+id);if(!raw)return null;const plan=JSON.parse(raw);return plan?.id===id&&typeof plan.title==='string'&&Array.isArray(plan.songs)?plan:null;}catch{return null;}
}
function personalPlaylists(){
 const plans=[];
 for(let i=0;i<localStorage.length;i++){
  const key=localStorage.key(i);if(!key?.startsWith(playlistPrefix))continue;
  const plan=readPlaylist(key.slice(playlistPrefix.length));if(plan)plans.push(plan);
 }
 return plans.sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
}
async function changePlaylist(id,change){
 const write=()=>{const plan=readPlaylist(id);if(!plan)throw Error('Repertório indisponível.');change(plan);localStorage.setItem(playlistPrefix+id,JSON.stringify(plan));};
 if(navigator.locks)await navigator.locks.request(playlistPrefix+id,write);else write();
}
function addPublicToPlaylist(song){
 const choices=personalPlaylists();
 const picker=choices.length?'<label>Repertório<select name="playlist"><option value="">Criar novo</option>'+choices.map(p=>opt(p.id,p.title,'')).join('')+'</select></label>':'';
 const el=form('Adicionar ao repertório',picker+field('Nome do novo repertório','title','','maxlength="150"'),async f=>{
  const entry={id:song.id,title:song.title,artist:song.artist};
  if(f.playlist){
   await changePlaylist(f.playlist,p=>{if(p.songs.some(s=>s.id===song.id))throw Error('Esta música já está no repertório.');p.songs.push(entry);});
  }else{
   const title=requiredText(f.title,'o nome do repertório'),id=uid();
   localStorage.setItem(playlistPrefix+id,JSON.stringify({id,title,songs:[entry]}));
  }
  dialog.close();notice('Música adicionada ao repertório deste aparelho.');
 },'Adicionar');
 if(el.elements.playlist)el.elements.playlist.onchange=()=>el.elements.title.closest('label').hidden=Boolean(el.elements.playlist.value);
}
function showPersonalPlaylists(){
 const mount=node('section','','panel personalPlans');
 const head=node('div','','panelhead');head.append(node('h2','Repertórios deste aparelho'));mount.append(head);
 let plans;try{plans=personalPlaylists();}catch{mount.append(node('p','Os repertórios deste aparelho estão indisponíveis.'));main.querySelector('.head')?.after(mount);return;}
 for(const p of plans){
  const a=node('a','','songrow');a.href='#sequencia/'+p.id;a.append(node('strong',p.title),node('small',p.songs.length+' música(s)'));mount.append(a);
 }
 if(!plans.length)mount.append(node('p','Abra uma música publicada e toque em “Adicionar ao repertório”.'));
 main.querySelector('.head')?.after(mount);
}
function personalPlaylistPage(id){
 const p=readPlaylist(id);main.innerHTML=link('Meus repertórios','cultos','back');
 if(!p){main.append(node('p','Repertório indisponível neste aparelho.'));return;}
 const hero=node('header','','head repertoireHero');hero.append(node('h1',p.title));
 if(p.songs.length)hero.insertAdjacentHTML('beforeend',link('Iniciar repertório','publicada/'+p.songs[0].id+'/'+id,'button'));
 main.append(hero);const list=node('div','','musicianList');main.append(list);
 const change=async fn=>{try{await changePlaylist(id,fn);render();}catch(e){notice(e.message);}};
 for(const [index,song] of p.songs.entries()){
  const row=node('div','','musicianRow'),a=node('a','','musicianSong');
  a.href='#publicada/'+song.id+'/'+id;a.append(node('span',String(index+1),'position'),node('strong',song.title));row.append(a);
  for(const [delta,label] of [[-1,'Subir'],[1,'Descer'],[0,'Retirar']]){
   const button=node('button',delta<0?'↑':delta>0?'↓':'×');button.setAttribute('aria-label',label+' '+song.title);button.title=label;
   button.disabled=delta!==0&&!p.songs[index+delta];button.onclick=()=>change(plan=>{
    const i=plan.songs.findIndex(s=>s.id===song.id);if(i<0)return;
    if(!delta)plan.songs.splice(i,1);else if(plan.songs[i+delta])[plan.songs[i],plan.songs[i+delta]]=[plan.songs[i+delta],plan.songs[i]];
   });row.append(button);
  }
  list.append(row);
 }
 main.insertAdjacentHTML('beforeend',link('Buscar músicas para adicionar','inicio','button'));
}
function publicPlaylistNav(section,song){
 const id=query()[2],p=id&&readPlaylist(id),index=p?.songs.findIndex(s=>s.id===song.id);
 if(!p||index<0)return;
 const nav=node('nav','','tools');nav.setAttribute('aria-label','Ordem do repertório');
 nav.innerHTML=link(p.title,'sequencia/'+id,'button')+(index?link('Anterior','publicada/'+p.songs[index-1].id+'/'+id,'button'):'')+(p.songs[index+1]?link('Próxima','publicada/'+p.songs[index+1].id+'/'+id,'button'):'');
 section.before(nav);
}
