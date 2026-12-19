async function sharedPlansPage(id,itemId){
 const owner=node('section','Carregando repertórios…','sharedPlans');main.replaceChildren(owner);
 try{
  const data=await bandApi('/open-plans'+(id?'/'+encodeURIComponent(id):''),{cache:'no-store'});if(!owner.isConnected)return;churchUploadsAvailable=true;
  if(id&&itemId){
   const index=data.plan.items.findIndex(i=>i.id===itemId);if(index<0)throw Error('Esta música saiu do repertório.');
   await churchPage('home',data.plan.items[index].songId,{back:{href:'#cultos/'+id,label:'Voltar ao repertório'},sharedPlan:{plan:data.plan,index}});return;
  }
  const selected=data.plan;
  owner.innerHTML='<header class="sharedPlanHero">'+(id?'<a href="#cultos" class="sharedPlanBack">← Repertórios</a>':'')+'<span class="churchEyebrow">REPERTÓRIOS DA IGREJA</span><div class="sharedPlanHeading"><div><h1>'+esc(selected?.title||'Prepare o próximo encontro.')+'</h1><p>'+esc(selected?dateText(selected.date)+' · '+selected.time+' · '+selected.items.length+' músicas':'Uma sequência compartilhada, pronta para ensaiar e tocar.')+'</p></div><button class="primary" id="sharedPlanEdit">'+(id?'Editar repertório':'+ Novo repertório')+'</button></div></header><div id="sharedPlanBody"></div>';
  owner.querySelector('#sharedPlanEdit').onclick=()=>openSharedPlanEditor(selected,data.songs);
  const body=owner.querySelector('#sharedPlanBody');
  if(selected){
   const first=selected.items.find(item=>item.audioCount>0);
   if(first){const begin=node('a','Abrir sequência de multitracks','button sharedPlanStart');begin.href='#estudio/'+first.songId+'/'+selected.id+'/'+first.id;body.append(begin);}
   const list=node('ol','','sharedPlanOrder');body.append(list);
   for(const [index,item] of selected.items.entries()){
    const link=node('a','','sharedPlanSong');link.href='#cultos/'+selected.id+'/musica/'+item.id;
    const identity=node('span','','sharedPlanIdentity');identity.append(node('strong',item.title),node('small',item.artist||'Artista não informado'));
    link.append(node('span',String(index+1).padStart(2,'0'),'sharedPlanNumber'),identity,node('span',[item.key||'Tom a definir',item.capo?'Capo '+item.capo+'ª casa':'Sem capo'].join(' · '),'sharedPlanTuning'));
    const row=node('li');row.append(link);
    if(item.audioCount>0){const studio=node('a','Abrir estúdio','button sharedPlanStudio');studio.href='#estudio/'+item.songId+'/'+selected.id+'/'+item.id;studio.setAttribute('aria-label','Abrir estúdio de '+item.title+' · posição '+(index+1));row.append(studio);}
    list.append(row);
   }
   if(!selected.items.length)body.append(node('p','Este repertório está vazio. Toque em Editar repertório para escolher as músicas.','churchEmpty'));
  }else{
   const search=node('input');search.type='search';search.placeholder='Buscar repertório';search.setAttribute('aria-label','Buscar repertório');search.className='sharedPlanSearch';
   const count=node('p','','sharedPlanCount'),list=node('div','','sharedPlanList');count.setAttribute('role','status');body.append(search,count,list);
   function draw(){
    const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
    const plans=data.plans.filter(p=>norm(p.title).includes(norm(search.value))).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
    list.replaceChildren();count.textContent=plans.length+(plans.length===1?' repertório':' repertórios');
    for(const plan of plans){const row=node('article','','sharedPlanCard'),link=node('a');link.href='#cultos/'+plan.id;link.append(node('small',dateText(plan.date)+' · '+plan.time),node('h2',plan.title),node('span',plan.items.length+' músicas · '+plan.type));const edit=node('button','Editar');edit.setAttribute('aria-label','Editar '+plan.title);edit.onclick=()=>openSharedPlanEditor(plan,data.songs);row.append(link,edit);list.append(row);}
    if(!plans.length)list.append(node('p',search.value?'Nenhum repertório corresponde à busca.':'Crie o primeiro repertório e escolha a sequência das músicas.','churchEmpty'));
   }
   search.oninput=draw;draw();
  }
  document.title=(selected?.title||'Repertórios')+' · Louvor Livre';
 }catch(error){if(owner.isConnected)owner.replaceChildren(node('h1','Repertórios'),node('p',error.message));}
}

function openSharedPlanEditor(plan,songs){
 const items=(plan?.items||[]).map(i=>({id:i.id,songId:i.songId})),lookup=new Map(songs.map(s=>[s.id,s]));
 const options=songs.slice().sort((a,b)=>a.title.localeCompare(b.title,'pt-BR')).map(s=>opt(s.id,s.title+(s.artist?' · '+s.artist:''),'')).join('');
 const el=form(plan?'Editar repertório':'Novo repertório',
  '<p class="churchEditorIntro">Escolha as músicas e organize a ordem. Ao salvar, a sequência ficará disponível para todos no Louvor.</p>'+field('Nome do repertório','title',plan?.title||'','required maxlength="200"')+'<div class="churchEditorGrid">'+field('Data','date',plan?.date||nowDate(),'type="date" required')+field('Horário','time',plan?.time||'19:00','type="time" required')+'</div>'+picker('Tipo de encontro','type',opt('Culto','Culto',plan?.type||'Culto')+opt('Ensaio','Ensaio',plan?.type||'Culto'))+'<div class="sharedPlanAdd"><label>Música<select id="sharedPlanPicker" '+(!songs.length?'disabled':'')+'>'+options+'</select></label><button type="button" id="sharedPlanAdd" '+(!songs.length?'disabled':'')+'>Adicionar música</button></div><p id="sharedPlanDraftCount" role="status"></p><ol id="sharedPlanDraft" class="sharedPlanDraft"></ol>',
  async values=>{
   const response=await bandApi('/open-plans'+(plan?'/'+plan.id:''),{method:plan?'PATCH':'POST',body:{...values,revision:plan?.revision,items:items.map(i=>({...i}))}});
   if(!el.isConnected||!dialog.open)return;dialog.close();location.hash='cultos/'+response.id;render();notice('Repertório salvo para todos no Louvor.');
  },'Salvar repertório');
 el.classList.add('sharedPlanEditor');
 function draw(){
  const list=el.querySelector('#sharedPlanDraft');list.replaceChildren();el.querySelector('#sharedPlanDraftCount').textContent=items.length+' músicas na sequência';
  for(const [index,item] of items.entries()){
   const row=node('li'),song=lookup.get(item.songId);row.append(node('span',String(index+1).padStart(2,'0'),'sharedPlanNumber'),node('strong',song?.title||'Música indisponível'));
   for(const [label,symbol,delta] of [['Subir','↑',-1],['Descer','↓',1],['Retirar','×',0]]){
    const button=node('button',symbol);button.type='button';button.setAttribute('aria-label',label+' '+(song?.title||'música')+' · posição '+(index+1));button.disabled=delta!==0&&!items[index+delta];button.onclick=()=>{if(delta)[items[index],items[index+delta]]=[items[index+delta],items[index]];else items.splice(index,1);draw()};row.append(button);
   }
   list.append(row);
  }
  if(!items.length)list.append(node('li','Adicione uma música para começar.','sharedPlanDraftEmpty'));
 }
 el.querySelector('#sharedPlanAdd').onclick=()=>{const songId=el.querySelector('#sharedPlanPicker').value;if(!songId)return;if(items.length>=200){notice('Use até 200 músicas por repertório.');return;}items.push({id:uid(),songId});draw()};draw();
}
