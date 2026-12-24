function mountRepertoireSections(host,section){
 const nav=node('nav','','repertoireSections');
 nav.setAttribute('aria-label','Seções de repertórios');
 for(const [id,title,href] of [['church','Da igreja','#cultos'],['folders','Minhas pastas','#cultos/pastas']]){
  const link=node('a',title);
  link.href=href;
  if(id===section)link.setAttribute('aria-current','page');
  nav.append(link);
 }
 host.append(nav);
}

async function sharedPlansPage(id,itemId){
 const owner=node('section','','sharedPlans');owner.innerHTML='<div class="churchSkeleton" aria-label="Carregando repertórios" role="status"><div></div><div></div><div></div></div>';main.replaceChildren(owner);

 try{
  const access=await sharedList('/open-plans'+(id?'/'+encodeURIComponent(id):'')),data=access.data;if(!owner.isConnected)return;churchUploadsAvailable=!access.offline;
  if(id&&itemId){
   const index=data.plan.items.findIndex(i=>i.id===itemId);if(index<0)throw Error('Esta música saiu do repertório.');
   await sharedStudioPage(data.plan.items[index].songId,null,{planId:id,itemId,performance:true,plan:data.plan});return;
  }
  const selected=data.plan;
  owner.innerHTML='<header class="sharedPlanHero">'+(id?'<a href="#cultos" class="sharedPlanBack">← Repertórios</a>':'')+'<div class="sharedPlanHeading"><div><h1>'+esc(selected?.title||'Repertórios')+'</h1><p>'+esc(selected?dateText(selected.date)+' · '+selected.time+' · '+selected.items.length+' músicas':'Uma sequência compartilhada, pronta para ensaiar e tocar.')+'</p></div><button class="primary" id="sharedPlanEdit">'+(id?'Editar repertório':'+ Novo repertório')+'</button></div></header><div id="sharedPlanBody"></div>';
  owner.querySelector('#sharedPlanEdit').onclick=()=>openSharedPlanEditor(selected,data.songs);
  const body=owner.querySelector('#sharedPlanBody');
  if(!id)mountRepertoireSections(body,'church');
  if(access.offline){const info=node('p','Sem conexão agora. Exibindo a última versão guardada neste aparelho. Reconecte ao Wi-Fi para atualizar o repertório e carregar os áudios.','offlineBanner');info.setAttribute('role','status');owner.prepend(info);}
  if(selected){
   const actions=node('div','','sharedPlanMainActions'),addSong=node('button','+ Adicionar música','primary');addSong.type='button';addSong.onclick=()=>openSharedPlanEditor(selected,data.songs,{focusSearch:true});actions.append(addSong);body.append(actions);

   const print=node('a','Preparar impressão','button sharedPlanStart');print.href='#imprimir/'+selected.id;if(!access.offline&&!selected.localEditToken)body.append(print);
   const history=node('button','Histórico e restaurar','sharedPlanStart');history.type='button';history.onclick=()=>openSharedHistory('plans',selected.id);history.hidden=!canEditShared();history.disabled=access.offline||Boolean(selected.localEditToken);body.append(history);
   const first=selected.items[0];
   if(first){const begin=node('a','Abrir cifra e multitrack','button primary sharedPlanStart');begin.href='#cultos/'+selected.id+'/musica/'+first.id;body.append(begin);}
   const list=node('ol','','sharedPlanOrder');body.append(list);
   for(const [index,item] of selected.items.entries()){
    const link=node('a','','sharedPlanSong');link.href='#cultos/'+selected.id+'/musica/'+item.id;
    const identity=node('span','','sharedPlanIdentity');identity.append(node('strong',item.title),node('small',item.artist||'Artista não informado'));
    link.append(node('span',String(index+1).padStart(2,'0'),'sharedPlanNumber'),identity,node('span',[item.key||'Tom a definir',item.capo?'Capo '+item.capo+'ª casa':'Sem capo'].join(' · '),'sharedPlanTuning'));
    const row=node('li');row.append(link);
    if(item.audioCount>0){const studio=node('a','Cifra e multitrack','button sharedPlanStudio');studio.href=link.href;studio.setAttribute('aria-label','Abrir cifra e multitrack de '+item.title+' · posição '+(index+1));row.append(studio);}
    const checks=node('ul','','sharedPlanChecks');checks.setAttribute('aria-label','Materiais de '+item.title);
    for(const kind of ['chart','key','capo','audio']){
     const check=item.materials[kind],entry=node('li','','materialCheck '+(check.ready?'isReady':'needsAttention'));
     const action=node('a',(check.ready?'✓ ':'! ')+check.label);
     action.href=link.href;
     entry.append(action);checks.append(entry);
    }
    row.append(checks);list.append(row);songOrderHandle(list,row,index,item.title,async(from,to)=>{if(!requestSharedEditor())return;const items=selected.items.map(item=>({id:item.id,songId:item.songId}));if(!moveSongEntry(items,from,to))return;await cultPlanSync.queue(selected,{...selected,items},data.songs);invalidateSharedLists();await sharedPlansPage(id)});
   }
   if(!selected.items.length)body.append(node('p',canEditShared()?'Este repertório está vazio. Toque em Editar repertório para escolher as músicas.':'Este repertório ainda não tem músicas. Peça ao responsável para organizar a sequência.','churchEmpty'));
  }else{
   const search=node('input');search.type='search';search.placeholder='Buscar repertório';search.setAttribute('aria-label','Buscar repertório');search.className='sharedPlanSearch';
   const count=node('p','','sharedPlanCount'),list=node('div','','sharedPlanList');count.setAttribute('role','status');body.append(search,count,list);
   function draw(){
    const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
    const plans=data.plans.filter(p=>norm(p.title).includes(norm(search.value))).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
    list.replaceChildren();count.textContent=plans.length+(plans.length===1?' repertório':' repertórios');
    for(const plan of plans){const row=node('article','','sharedPlanCard'),link=node('a');link.href='#cultos/'+plan.id;link.append(node('small',dateText(plan.date)+' · '+plan.time),node('h2',plan.title),node('span',plan.items.length+' músicas · '+plan.type));const edit=node('button','Editar');edit.setAttribute('aria-label','Editar '+plan.title);edit.onclick=()=>openSharedPlanEditor(plan,data.songs);row.append(link);if(canEditShared())row.append(edit);list.append(row);}
    if(!plans.length)list.append(node('p',search.value?'Nenhum repertório corresponde à busca.':canEditShared()?'Crie o primeiro repertório e escolha a sequência das músicas.':'Ainda não há repertórios compartilhados. Peça ao responsável para preparar o próximo encontro.','churchEmpty'));
   }
   search.oninput=draw;draw();
  }
  document.title=(selected?.title||'Repertórios')+' · Louvor Livre';
 }catch(error){if(owner.isConnected){owner.replaceChildren(node('h1','Repertórios'));if(!id)mountRepertoireSections(owner,'church');owner.append(node('p',error.message));}}
}

function openSharedPlanEditor(plan,songs,options={}){
 if(!requestSharedEditor())return;
 let saving=false;
 const items=(plan?.items||[]).map(i=>({id:i.id,songId:i.songId})),lookup=new Map(songs.map(s=>[s.id,s]));
 if(options.songId&&!items.some(item=>item.songId===options.songId)){
  if(!lookup.has(options.songId))throw Error('Esta música saiu do acervo. Atualize a busca e tente novamente.');
  if(items.length>=200)throw Error('Este repertório já tem 200 músicas.');
  items.push({id:uid(),songId:options.songId});
 }
 const el=form(plan?'Editar repertório':'Novo repertório',
  '<p class="churchEditorIntro">Escolha as músicas e organize a ordem. As alterações são salvas e compartilhadas pelo site. Abra o repertório com conexão para acompanhar a cifra e tocar as multitracks.</p>'+field('Nome do repertório','title',plan?.title||'','required maxlength="200"')+'<div class="churchEditorGrid">'+field('Data','date',plan?.date||nowDate(),'type="date" required')+field('Horário','time',plan?.time||'19:00','type="time" required')+'</div>'+picker('Tipo de encontro','type',opt('Culto','Culto',plan?.type||'Culto')+opt('Ensaio','Ensaio',plan?.type||'Culto'))+'<section id="sharedPlanAdd"></section><p id="sharedPlanDraftCount" role="status"></p><ol id="sharedPlanDraft" class="sharedPlanDraft"></ol>',
  async values=>{
   await save(values,false);
  },'Salvar repertório',plan?'<button type="button" id="sharedPlanSaveCopy">Salvar como novo</button>':'');
 async function save(values,copy){
  if(saving)return;saving=true;
  try{const response=await cultPlanSync.queue(copy?null:plan,{...values,items:items.map(i=>({...i,title:lookup.get(i.songId)?.title||i.songId}))},songs);
   if(!el.isConnected||!dialog.open)return;invalidateSharedLists();await cultSync.sync();if(bandSession&&!bandSession.offline&&navigator.onLine)await loadBand();dialog.close();location.hash='cultos/'+response.id;render();notice('Repertório salvo no aparelho. Acompanhe a sincronização no botão de ajustes.');
  }finally{saving=false;}
 }
 if(plan)el.querySelector('#sharedPlanSaveCopy').onclick=async()=>{if(!el.reportValidity())return;try{await save(Object.fromEntries(new FormData(el)),true)}catch(error){el.querySelector('#formError').textContent=error.message;}};
 el.classList.add('sharedPlanEditor');
 function draw(){
  const list=el.querySelector('#sharedPlanDraft');list.replaceChildren();el.querySelector('#sharedPlanDraftCount').textContent=items.length+' músicas na sequência';
  for(const [index,item] of items.entries()){
   const row=node('li'),song=lookup.get(item.songId);row.append(node('span',String(index+1).padStart(2,'0'),'sharedPlanNumber'),node('strong',song?.title||'Música indisponível'));
   const remove=node('button','×','songRemove');remove.type='button';remove.setAttribute('aria-label','Retirar '+(song?.title||'música'));remove.onclick=()=>{items.splice(index,1);draw()};row.append(remove);list.append(row);songOrderHandle(list,row,index,song?.title||'música',(from,to)=>{if(moveSongEntry(items,from,to)){draw();el.querySelector('#sharedPlanDraftCount').textContent=items.length+' músicas na sequência · Ordem atualizada.'}});
  }
  if(!items.length)list.append(node('li','Adicione uma música para começar.','sharedPlanDraftEmpty'));
 }
 const search=mountSongPicker(el.querySelector('#sharedPlanAdd'),songs,song=>{if(items.length>=200)throw Error('Use até 200 músicas por repertório.');items.push({id:uid(),songId:song.id});draw()});draw();
 if(options.focusSearch)requestAnimationFrame(()=>{search.focus();search.scrollIntoView({block:'center'})});

}

window.addEventListener('louvor-plan-synced',event=>{const [page,id,item]=query();if(page==='cultos'&&id===event.detail.id&&!item&&!dialog.open&&!document.activeElement?.matches('input,textarea,select'))render();});
