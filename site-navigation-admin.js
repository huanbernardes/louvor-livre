async function openSiteNavigationEditor(pages,active){
 const config=await bandApi('/site-navigation');
 if(!active()||dialog.open)return;
 const options=siteNavigationOptions(pages),labels=new Map(options.map(item=>[item.id,item.label]));
 const selected=config.items.map(item=>item.id);
 for(const item of config.items)if(!labels.has(item.id)){
  options.push(item);
  labels.set(item.id,item.label);
 }
 const editor=form('Barra inferior',
  '<p>Escolha as telas que aparecem para todos. Arraste os itens para ordenar ou use as setas do teclado.</p>'+
  '<ol class="siteNavigationOrder"></ol><p class="siteNavigationEmpty" hidden>Nenhuma tela selecionada. O menu Mais mantém o acesso à Conta e ao Início.</p>'+
  '<div class="siteNavigationPicker">'+picker('Tela ou página','navigationItem','')+
  '<button type="button" class="siteNavigationAdd">Adicionar</button></div>',
  async()=>{
   if(!active())throw Error('A sessão mudou. Reabra a administração.');
   const isOpen=saveContext();
   const saved=await bandApi('/site-navigation',{method:'PUT',body:{ids:selected,revision:config.revision}});
   window.dispatchEvent(new CustomEvent('louvor-site-navigation-refresh',{detail:saved}));
   if(!active()||!isOpen())return;
   dialog.close();
   notice('Barra inferior atualizada para todos.');
  },'Salvar barra');
 editor.classList.add('siteNavigationEditor');
 const list=editor.querySelector('.siteNavigationOrder');
 const pickerInput=editor.elements.navigationItem,add=editor.querySelector('.siteNavigationAdd');
 function draw(){
  list.replaceChildren();
  for(const [index,id] of selected.entries()){
   const label=labels.get(id),row=node('li','','panel'),hide=node('button','Ocultar');
   hide.type='button';hide.setAttribute('aria-label','Ocultar '+label);
   hide.onclick=()=>{
    selected.splice(index,1);
    draw();
    (list.children[index]||list.children[index-1])?.querySelector('.songDragHandle')?.focus();
    if(!list.children.length)pickerInput.focus();
   };
   row.append(node('strong',label),hide);list.append(row);
   songOrderHandle(list,row,index,label,(from,to)=>{if(moveSongEntry(selected,from,to))draw()});
  }
  const available=options.filter(item=>!selected.includes(item.id));
  pickerInput.replaceChildren(...available.map(item=>new Option(item.label,item.id)));
  pickerInput.disabled=add.disabled=!available.length;
  editor.querySelector('.siteNavigationEmpty').hidden=Boolean(selected.length);
 }
 add.onclick=()=>{
  if(!pickerInput.value||selected.includes(pickerInput.value))return;
  selected.push(pickerInput.value);
  draw();
  list.lastElementChild?.querySelector('.songDragHandle')?.focus();
 };
 draw();
}
