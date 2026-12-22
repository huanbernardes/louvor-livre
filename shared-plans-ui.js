async function sharedPlansPage(id,itemId){
 const owner=node('section','','sharedPlans');owner.innerHTML='<div class="churchSkeleton" aria-label="Carregando repertórios" role="status"><div></div><div></div><div></div></div>';main.replaceChildren(owner);
 const folders=node('a','Minhas pastas / setlists','button');folders.href='#setlists';main.prepend(folders);
 try{
  const access=await sharedList('/open-plans'+(id?'/'+encodeURIComponent(id):'')),data=access.data;if(!owner.isConnected)return;churchUploadsAvailable=!access.offline;
  if(id&&itemId){
   const index=data.plan.items.findIndex(i=>i.id===itemId);if(index<0)throw Error('Esta música saiu do repertório.');
   await sharedStudioPage(data.plan.items[index].songId,null,{planId:id,itemId,performance:true,plan:data.plan});return;
  }
  const selected=data.plan;
  owner.innerHTML='<header class="sharedPlanHero">'+(id?'<a href="#cultos" class="sharedPlanBack">← Repertórios</a>':'')+'<span class="churchEyebrow">REPERTÓRIOS DA IGREJA</span><div class="sharedPlanHeading"><div><h1>'+esc(selected?.title||'Prepare o próximo encontro.')+'</h1><p>'+esc(selected?dateText(selected.date)+' · '+selected.time+' · '+selected.items.length+' músicas':'Uma sequência compartilhada, pronta para ensaiar e tocar.')+'</p></div><button class="primary" id="sharedPlanEdit">'+(id?'Editar repertório':'+ Novo repertório')+'</button></div></header><div id="sharedPlanBody"></div>';
  owner.querySelector('#sharedPlanEdit').hidden=!canEditShared();owner.querySelector('#sharedPlanEdit').onclick=()=>openSharedPlanEditor(selected,data.songs);
  const body=owner.querySelector('#sharedPlanBody');
  if(access.offline){const info=node('p','Sem conexão agora. Exibindo a última versão guardada neste aparelho. Reconecte ao Wi-Fi para atualizar o repertório e carregar os áudios.','offlineBanner');info.setAttribute('role','status');owner.prepend(info);}
  if(selected){
   const preparation=mountPlanMaterials(body,selected,()=>sharedPlansPage(id));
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
    row.append(checks);list.append(row);preparation.rows.push({row,complete:item.materials.complete});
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
 }catch(error){if(owner.isConnected)owner.replaceChildren(node('h1','Repertórios'),node('p',error.message));}
}

function mountPlanMaterials(body,plan,refresh){
 const total=plan.items.length,complete=plan.items.filter(item=>item.materials.complete).length,panel=node('section','','planMaterials');
 panel.setAttribute('aria-labelledby','planMaterialsTitle');
 const header=node('div','','planMaterialsHeader'),identity=node('div');identity.append(node('span','ANTES DE TOCAR','churchEyebrow'));
 const title=node('h2','Materiais do repertório');title.id='planMaterialsTitle';identity.append(title,node('p',total?complete+' de '+total+' músicas com todos os materiais disponíveis.':'Adicione músicas para começar a conferência.'));
 const update=node('button','Atualizar conferência');update.type='button';update.onclick=()=>{update.disabled=true;update.textContent='Atualizando…';refresh()};header.append(identity,update);panel.append(header);
 const summary=node('ul','','planMaterialsSummary');summary.setAttribute('aria-label','Resumo dos materiais');
 for(const [kind,label] of [['chart','Cifras'],['key','Tons'],['capo','Capotraste'],['audio','Multitracks']]){
  const count=plan.items.filter(item=>item.materials[kind].ready).length,entry=node('li');entry.append(node('strong',count+' / '+total),node('span',label));summary.append(entry);
 }
 panel.append(summary,node('p','Conferência dos dados salvos no site. Sem multitrack, a música pode ser tocada ao vivo. Abra a cifra para ajustar tom e capo; no estúdio, confira o som e a mixagem.','planMaterialsHint'));
 const filter=node('button','Mostrar só pendências'),status=node('span',total-complete+' música(s) para conferir','planMaterialsStatus'),rows=[];
 filter.type='button';filter.setAttribute('aria-pressed','false');filter.disabled=!total;status.setAttribute('role','status');
 filter.onclick=()=>{const only=filter.getAttribute('aria-pressed')!=='true';filter.setAttribute('aria-pressed',String(only));filter.textContent=only?'Mostrar todas as músicas':'Mostrar só pendências';for(const item of rows)item.row.hidden=only&&item.complete;status.textContent=only?(total===complete?'Nenhuma pendência de material. Teste o som antes do culto.':(total-complete)+' música(s) para conferir'):total+' música(s) na ordem do repertório';};
 const tools=node('div','','planMaterialsTools');tools.append(filter,status);panel.append(tools);body.append(panel);return {rows};
}

function openSharedPlanEditor(plan,songs){
 if(!requestSharedEditor())return;
 let saving=false;
 const items=(plan?.items||[]).map(i=>({id:i.id,songId:i.songId})),lookup=new Map(songs.map(s=>[s.id,s]));
 const options=songs.slice().sort((a,b)=>a.title.localeCompare(b.title,'pt-BR')).map(s=>opt(s.id,s.title+(s.artist?' · '+s.artist:''),'')).join('');
 const el=form(plan?'Editar repertório':'Novo repertório',
  '<p class="churchEditorIntro">Escolha as músicas e organize a ordem. As alterações são salvas e compartilhadas pelo site. Abra o repertório com conexão para acompanhar a cifra e tocar as multitracks.</p>'+field('Nome do repertório','title',plan?.title||'','required maxlength="200"')+'<div class="churchEditorGrid">'+field('Data','date',plan?.date||nowDate(),'type="date" required')+field('Horário','time',plan?.time||'19:00','type="time" required')+'</div>'+picker('Tipo de encontro','type',opt('Culto','Culto',plan?.type||'Culto')+opt('Ensaio','Ensaio',plan?.type||'Culto'))+'<div class="sharedPlanAdd"><label>Música<select id="sharedPlanPicker" '+(!songs.length?'disabled':'')+'>'+options+'</select></label><button type="button" id="sharedPlanAdd" '+(!songs.length?'disabled':'')+'>Adicionar música</button></div><p id="sharedPlanDraftCount" role="status"></p><ol id="sharedPlanDraft" class="sharedPlanDraft"></ol>',
  async values=>{
   await save(values,false);
  },'Salvar repertório',plan?'<button type="button" id="sharedPlanSaveCopy">Salvar como novo</button>':'');
 async function save(values,copy){
  if(saving)return;saving=true;
  try{const response=await cultPlanSync.queue(copy?null:plan,{...values,items:items.map(i=>({...i,title:lookup.get(i.songId)?.title||i.songId}))},songs);
   if(!el.isConnected||!dialog.open)return;invalidateSharedLists();dialog.close();location.hash='cultos/'+response.id;render();notice('Repertório salvo no aparelho. Acompanhe a sincronização no botão de ajustes.');
  }finally{saving=false;}
 }
 if(plan)el.querySelector('#sharedPlanSaveCopy').onclick=async()=>{if(!el.reportValidity())return;try{await save(Object.fromEntries(new FormData(el)),true)}catch(error){el.querySelector('#formError').textContent=error.message;}};
 el.classList.add('sharedPlanEditor');
 function draw(){
  const list=el.querySelector('#sharedPlanDraft');list.replaceChildren();el.querySelector('#sharedPlanDraftCount').textContent=items.length+' músicas na sequência';
  for(const [index,item] of items.entries()){
   const row=node('li'),song=lookup.get(item.songId);row.append(node('span',String(index+1).padStart(2,'0'),'sharedPlanNumber'),node('strong',song?.title||'Música indisponível'));
   const actions=node('div','','sharedPlanDraftActions');actions.setAttribute('role','group');actions.setAttribute('aria-label','Organizar '+(song?.title||'música'));
   for(const [label,symbol,delta] of [['Subir','↑',-1],['Descer','↓',1],['Retirar','×',0]]){
    const button=node('button',symbol+' '+label);button.type='button';button.dataset.direction=String(delta);button.setAttribute('aria-label',label+' '+(song?.title||'música')+' · posição '+(index+1));button.disabled=delta!==0&&!items[index+delta];
    button.onclick=()=>{
     if(delta)[items[index],items[index+delta]]=[items[index+delta],items[index]];else items.splice(index,1);draw();
     const nextRow=list.children[delta?index+delta:Math.min(index,items.length-1)],same=nextRow?.querySelector('[data-direction="'+delta+'"]');
     const next=same&&!same.disabled?same:nextRow?.querySelector('button:not(:disabled)');(next||el.querySelector('#sharedPlanAdd')).focus({preventScroll:true});
     el.querySelector('#sharedPlanDraftCount').textContent=items.length+' músicas na sequência · '+(delta?'Ordem atualizada.':'Música retirada do repertório.');
    };actions.append(button);
   }
   row.append(actions);
   list.append(row);
  }
  if(!items.length)list.append(node('li','Adicione uma música para começar.','sharedPlanDraftEmpty'));
 }
 const add=el.querySelector('#sharedPlanAdd');add.onclick=()=>{const songId=el.querySelector('#sharedPlanPicker').value;if(!songId)return;if(items.length>=200){notice('Use até 200 músicas por repertório.');return;}items.push({id:uid(),songId});draw()};
 mountSongSearch(el.querySelector('#sharedPlanPicker'),songs,{button:add});draw();
}

window.addEventListener('louvor-plan-synced',event=>{const [page,id,item]=query();if(page==='cultos'&&id===event.detail.id&&!item&&!dialog.open&&!document.activeElement?.matches('input,textarea,select'))render();});
