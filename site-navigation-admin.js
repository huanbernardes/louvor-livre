async function openSiteNavigationEditor(pages,active){
 const config=await bandApi('/site-navigation/manage');
 if(!active()||dialog.open)return;
 const options=siteNavigationOptions(pages),destinations=new Map(options.map(item=>[item.id,item]));
 const selected=config.items.map(item=>item.id);
 const appearance=new Map((config.appearance||[]).map(item=>[item.id,item]));
 for(const item of config.items)if(!destinations.has(item.id)){
  options.push(item);
  destinations.set(item.id,item);
 }
 const editor=form('Barra inferior',
  '<p>Escolha as telas que aparecem para todos. Arraste os itens para ordenar ou use as setas do teclado.</p>'+
  '<ol class="siteNavigationOrder"></ol><p class="siteNavigationEmpty" hidden>Nenhuma tela selecionada. O menu Mais mantém o acesso à Conta e ao Início.</p>'+
  '<div class="siteNavigationPicker">'+picker('Tela ou página','navigationItem','')+
  '<button type="button" class="siteNavigationAdd">Adicionar</button></div>',
  async()=>{
   if(!active())throw Error('A sessão mudou. Reabra a administração.');
   const isOpen=saveContext();
   const saved=await bandApi('/site-navigation',{method:'PUT',body:{ids:selected,revision:config.revision,appearance:[...appearance.values()]}});
   window.dispatchEvent(new CustomEvent('louvor-site-navigation-refresh',{detail:saved}));
   if(!active()||!isOpen())return;
   dialog.close();
   notice('Barra inferior atualizada para todos.');
  },'Salvar barra');
 editor.classList.add('siteNavigationEditor');
 const list=editor.querySelector('.siteNavigationOrder');
 const pickerInput=editor.elements.navigationItem,add=editor.querySelector('.siteNavigationAdd');
 const iconOptions=Object.entries(siteNavigationIcons);
 function appearanceFields(item){
  const custom=appearance.get(item.id);
  const fields=node('div','','siteNavigationAppearance');
  const nameLabel=node('label','Nome na barra'),name=node('input');
  name.type='text';name.value=custom?.label||'';name.maxLength=siteNavigationLabelMax;
  name.placeholder=item.label;
  name.setAttribute('aria-label','Nome na barra para '+item.label);
  nameLabel.append(name);
  const iconLabel=node('label','Ícone'),iconChoice=node('select');
  iconChoice.setAttribute('aria-label','Ícone para '+item.label);
  iconChoice.append(new Option('Padrão', ''),...iconOptions.map(([id,icon])=>new Option(icon.label,id)));
  iconChoice.value=custom?.icon||'';
  const iconField=node('span','','siteNavigationIconField'),preview=node('span','','siteNavigationIconPreview');
  preview.setAttribute('aria-hidden','true');
  const update=()=>{
   const icon=siteNavigationIcons[iconChoice.value||item.icon]||siteNavigationIcons.page;
   preview.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icon.path+'"/></svg>';
  };
  function change(){
   const id=item.id,label=name.value.trim(),icon=iconChoice.value;
   if(label||icon)appearance.set(id,{id,label,icon});
   else appearance.delete(id);
  }
  name.oninput=change;
  iconChoice.onchange=()=>{change();update()};
  update();
  iconField.append(iconChoice,preview);iconLabel.append(iconField);
  fields.append(nameLabel,iconLabel);
  return fields;
 }
 function draw(){
  list.replaceChildren();
  for(const [index,id] of selected.entries()){
   const item=destinations.get(id),label=item.label,row=node('li','','panel'),hide=node('button','Ocultar');
   hide.type='button';hide.setAttribute('aria-label','Ocultar '+label);
   hide.onclick=()=>{
    selected.splice(index,1);
    draw();
    (list.children[index]||list.children[index-1])?.querySelector('.songDragHandle')?.focus();
    if(!list.children.length)pickerInput.focus();
   };
   row.append(node('strong',label),hide,appearanceFields(item));list.append(row);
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
