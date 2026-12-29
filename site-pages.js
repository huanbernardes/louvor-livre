function sitePageInline(parent,text){
 const pattern=/(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https:\/\/[^\s)]+\))/g;
 let last=0,match;
 while((match=pattern.exec(text))){
  if(match.index>last)parent.append(document.createTextNode(text.slice(last,match.index)));
  const token=match[0];
  if(token.startsWith('**'))parent.append(node('strong',token.slice(2,-2)));
  else if(token.startsWith('*'))parent.append(node('em',token.slice(1,-1)));
  else{
   const split=token.indexOf('](');
   const link=node('a',token.slice(1,split));
   link.href=token.slice(split+2,-1);
   link.target='_blank';link.rel='noopener noreferrer';
   parent.append(link);
  }
  last=match.index+token.length;
 }
 if(last<text.length)parent.append(document.createTextNode(text.slice(last)));
}

function sitePageContent(content){
 const box=node('div','','panel sitePageContent');
 let list=null;
 for(const rawLine of String(content||'').split(/\r?\n/)){
  const line=rawLine.trim();
  if(!line){list=null;continue}
  const heading=/^(#{1,3})\s+(.+)$/.exec(line);
  const item=/^[-*]\s+(.+)$/.exec(line);
  const numbered=/^\d+[.)]\s+(.+)$/.exec(line);
  if(heading){
   list=null;
   const element=node('h'+(heading[1].length+1));
   sitePageInline(element,heading[2]);
   box.append(element);
  }else if(item||numbered){
   const tag=item?'ul':'ol';
   if(!list||list.tagName.toLowerCase()!==tag){list=node(tag);box.append(list)}
   const entry=node('li');
   sitePageInline(entry,(item||numbered)[1]);
   list.append(entry);
  }else{
   list=null;
   const paragraph=node('p');
   sitePageInline(paragraph,line);
   box.append(paragraph);
  }
 }
 return box;
}

const sitePagesCacheKey='louvor.site-pages.v1';
function cacheSitePages(data){
 try{localStorage.setItem(sitePagesCacheKey,JSON.stringify({...data,savedAt:Date.now()}))}catch{}
}
function cachedSitePages(){
 try{return JSON.parse(localStorage.getItem(sitePagesCacheKey))}catch{return null}
}

async function sitePagesPage(slug){
 const page=node('section','','accountPage sitePages');
 const back=node('a',slug?'Voltar a Páginas':'Voltar ao Início','back');
 back.href=slug?'#paginas':'#inicio';
 const status=node('p','Carregando…');status.setAttribute('role','status');
 page.append(back,node('h1',slug?'Página':'Páginas'),status);
 main.replaceChildren(page);
 const draw=(data,offline)=>{
  if(!page.isConnected)return;
  status.remove();
  if(offline)page.append(node('p','Sem conexão agora. Mostrando a última cópia salva neste aparelho.','offlineBanner'));
  if(slug){
   page.querySelector('h1').textContent=data.title;
   page.append(sitePageContent(data.content));
   document.title=data.title+' · Louvor Livre';
   return;
  }
  if(!data.pages.length){page.append(node('p','Ainda não há páginas publicadas.'));return}
  const list=node('ul','','sitePageList');
  for(const item of data.pages){
   const row=node('li','','panel'),link=node('a',item.title);
   link.href='#paginas/'+item.slug;
   row.append(link);list.append(row);
  }
  page.append(list);
 };
 try{
  const data=await cultOnline('/site-pages'+(slug?'/'+encodeURIComponent(slug):''));
  const cached=cachedSitePages()||{pages:[],contents:{}};
  if(slug)cached.contents={...(cached.contents||{}),[slug]:data};
  else cached.pages=data.pages;
  cacheSitePages(cached);
  draw(data,false);
 }catch(error){
  if(!page.isConnected)return;
  const cached=cachedSitePages();
  const data=slug?cached?.contents?.[slug]:(cached?{pages:cached.pages||[]}:null);
  if(data)draw(data,true);
  else status.textContent=error.message;
 }
}

async function siteAdminPage(){
 const page=node('section','','accountPage siteAdminPage');
 const back=node('a','Voltar à Conta','back');back.href='#conta';
 main.replaceChildren(page);
 page.append(back,node('h1','Administração'));
 if(!canEditShared()){page.append(node('p','Entre com a conta que administra o acervo para abrir este painel.'));return}
 const session=bandSession;
 const active=()=>page.isConnected&&bandSession===session&&canEditShared();
 const tools=node('nav','','siteAdminTools');
 tools.setAttribute('aria-label','Gerenciar acervo');
 for(const [title,href] of [['Cifras','#igreja/home'],['Categorizar músicas','#admin/categorias'],['Buscar cifra nova','#admin/buscar-cifra'],['Conciliar cifras','#admin/conciliar'],['Importar cifra colada','#admin/importar'],['Escala da equipe','#escala'],['Estatísticas','#admin/estatisticas'],['Repertórios','#cultos'],['Multitracks','#estudio'],['Equipe','#equipe']]){
  const link=node('a',title,'button');link.href=href;tools.append(link);
 }
 const header=node('div','','siteAdminHeader'),create=node('button','Nova página','primary');
 const navigation=node('button','Barra inferior');
 const undoNavigation=node('button','Desfazer alteração da barra');
 const exportBackup=node('button','Exportar páginas e barra');
 const importBackup=node('button','Importar backup');
 const templatePage=node('button','Criar página de avisos (modelo)');
 const suggestedBar=node('button','Usar barra sugerida');
 const importFile=node('input');importFile.type='file';
 importFile.accept='application/json,.json';importFile.hidden=true;
 importFile.setAttribute('aria-label','Arquivo de backup de páginas');
 for(const button of [navigation,undoNavigation,exportBackup,importBackup,templatePage,suggestedBar]){
  button.type='button';button.disabled=true;
 }
 create.type='button';create.disabled=true;header.append(node('h2','Páginas do site'),create);
 const siteTools=node('div','','siteAdminTools');
 siteTools.append(navigation,suggestedBar,undoNavigation,exportBackup,importBackup,templatePage,importFile);
 const status=node('p','Carregando páginas…');status.setAttribute('role','status');
 const list=node('ul','','sitePageList');
 const trashHeader=node('h2','Páginas excluídas');
 const trashList=node('ul','','sitePageList');
 trashHeader.hidden=true;
 page.append(tools,siteTools,header,status,list,trashHeader,trashList);
 const edit=item=>{
  const fields=field('Título','title',item?.title||'','required maxlength="100"')
   +area('Conteúdo (aceita # título, **negrito**, *itálico*, - lista e [texto](https://…))','content',item?.content||'',12000,10)
   +'<label class="sitePageVisibility"><input type="checkbox" name="published" value="yes" '+(item?.published?'checked':'')+'> Publicada em Páginas</label>';
  const editor=form(item?'Editar página':'Criar página',fields,async values=>{
   const isOpen=saveContext();
   if(!active())throw Error('A sessão mudou. Reabra a administração.');
   const data={title:values.title,content:values.content,published:values.published==='yes',revision:item?.revision};
   await bandApi('/site-pages'+(item?'/'+item.slug:''),{method:item?'PUT':'POST',body:data});
   window.dispatchEvent(new Event('louvor-site-navigation-refresh'));
   if(!active()||!isOpen())return;
   dialog.close();
   await siteAdminPage();
   notice(data.published?'Página publicada.':'Rascunho salvo.');
  },'Salvar página');
  editor.classList.add('sitePageEditor');
 };
 create.onclick=()=>edit();
 undoNavigation.onclick=async()=>{
  undoNavigation.disabled=true;
  try{
   const saved=await bandApi('/site-navigation/undo',{method:'POST',body:{}});
   window.dispatchEvent(new CustomEvent('louvor-site-navigation-refresh',{detail:saved}));
   if(!active())return;
   await siteAdminPage();
   notice('Barra inferior restaurada para a configuração anterior.');
  }catch(error){if(active()){notice(error.message);undoNavigation.disabled=false}}
 };
 templatePage.onclick=async()=>{
  templatePage.disabled=true;
  try{
   await bandApi('/site-pages',{method:'POST',body:{title:'Avisos',published:false,
    content:'# Avisos da equipe\n\n## Próximo culto\n- Chegada da equipe: **1 hora antes**\n- Passagem de som antes do culto\n\n## Escala\n- Vocal: \n- Violão: \n- Teclado: \n- Bateria: \n- Baixo: \n\n## Lembretes\n- Confira o repertório e o tom das músicas durante a semana.\n- Avise o líder com antecedência se não puder servir.'}});
   if(!active())return;
   await siteAdminPage();
   notice('Modelo de avisos criado como rascunho. Edite e publique quando estiver pronto.');
  }catch(error){if(active()){notice(error.message);templatePage.disabled=false}}
 };
 suggestedBar.onclick=async()=>{
  suggestedBar.disabled=true;
  try{
   const current=await bandApi('/site-navigation/manage');
   const saved=await bandApi('/site-navigation',{method:'PUT',body:{
    ids:['inicio','buscar','cultos','paginas','conta'],revision:current.revision,appearance:[]}});
   window.dispatchEvent(new CustomEvent('louvor-site-navigation-refresh',{detail:saved}));
   if(!active())return;
   await siteAdminPage();
   notice('Barra sugerida aplicada: Início, Buscar, Repertórios, Páginas e Conta. Dá para desfazer no painel.');
  }catch(error){if(active()){notice(error.message);suggestedBar.disabled=false}}
 };
 exportBackup.onclick=async()=>{
  exportBackup.disabled=true;
  try{
   const data=await bandApi('/site-pages/export');
   const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
   const link=document.createElement('a');
   link.href=url;link.download='louvor-paginas-e-barra.json';link.click();
   setTimeout(()=>URL.revokeObjectURL(url),5000);
  }catch(error){if(active())notice(error.message)}
  finally{if(active())exportBackup.disabled=false}
 };
 importBackup.onclick=()=>importFile.click();
 importFile.onchange=async()=>{
  const file=importFile.files?.[0];
  importFile.value='';
  if(!file||!active())return;
  let data;
  try{data=JSON.parse(await file.text())}
  catch{notice('Escolha um arquivo de backup válido.');return}
  confirmAction('Importar backup?',
   'As páginas, a lixeira e a barra inferior atuais serão substituídas pelo conteúdo do arquivo. A barra atual poderá ser recuperada com “Desfazer alteração da barra”.',
   async()=>{
    const isOpen=saveContext();
    if(!active())throw Error('A sessão mudou. Reabra a administração.');
    await bandApi('/site-pages/import',{method:'POST',body:data});
    window.dispatchEvent(new Event('louvor-site-navigation-refresh'));
    if(!active()||!isOpen())return;
    dialog.close();
    await siteAdminPage();
    notice('Backup de páginas e barra importado.');
   },'Importar');
 };
 try{
  const [{pages,trash=[]},bar]=await Promise.all([
   bandApi('/site-pages/manage'),
   bandApi('/site-navigation/manage').catch(()=>({canUndo:false}))
  ]);
  if(!active())return;
  create.disabled=false;
  navigation.disabled=false;
  exportBackup.disabled=false;
  importBackup.disabled=false;
  undoNavigation.disabled=!bar.canUndo;
  templatePage.disabled=pages.some(item=>item.slug==='avisos');
  suggestedBar.disabled=false;
  navigation.onclick=()=>openSiteNavigationEditor(pages,active).catch(error=>notice(error.message));
  status.textContent=pages.length?'':'Crie páginas para avisos, orientações ou informações da igreja.';
  for(const item of pages){
   const row=node('li','','panel'),details=node('div'),controls=node('div','','sitePageControls');
   details.append(node('strong',item.title),node('small',item.published?'Publicada':'Rascunho'));
   const change=node('button','Editar'),remove=node('button','Excluir');
   change.type=remove.type='button';
   change.setAttribute('aria-label','Editar '+item.title);
   remove.setAttribute('aria-label','Excluir '+item.title);
   change.onclick=()=>edit(item);
   remove.onclick=()=>confirmAction('Excluir página?', '“'+item.title+'” sairá do site e ficará na lixeira deste painel, de onde pode ser restaurada como rascunho.',async()=>{
    const isOpen=saveContext();
    if(!active())throw Error('A sessão mudou. Reabra a administração.');
    await bandApi('/site-pages/'+item.slug,{method:'DELETE',body:{revision:item.revision}});
    window.dispatchEvent(new Event('louvor-site-navigation-refresh'));
    if(!active()||!isOpen())return;
    dialog.close();
    await siteAdminPage();
    notice('Página movida para a lixeira.');
   });
   if(item.published){
    const view=node('a','Abrir','button');view.href='#paginas/'+item.slug;controls.append(view);
   }
   controls.append(change,remove);
   row.append(details,controls);list.append(row);
  }
  trashHeader.hidden=!trash.length;
  for(const item of trash){
   const row=node('li','','panel'),details=node('div'),controls=node('div','','sitePageControls');
   details.append(node('strong',item.title),node('small','Excluída · volta como rascunho'));
   const restore=node('button','Restaurar'),erase=node('button','Apagar de vez');
   restore.type=erase.type='button';
   restore.onclick=async()=>{
    restore.disabled=true;
    try{
     await bandApi('/site-pages/restore',{method:'POST',body:{slug:item.slug}});
     if(!active())return;
     await siteAdminPage();
     notice('Página restaurada como rascunho.');
    }catch(error){if(active()){notice(error.message);restore.disabled=false}}
   };
   erase.onclick=()=>confirmAction('Apagar de vez?',
    '“'+item.title+'” será apagada definitivamente e não poderá ser restaurada.',async()=>{
     const isOpen=saveContext();
     if(!active())throw Error('A sessão mudou. Reabra a administração.');
     await bandApi('/site-pages/trash',{method:'DELETE',body:{slug:item.slug}});
     if(!active()||!isOpen())return;
     dialog.close();
     await siteAdminPage();
     notice('Página apagada definitivamente.');
    },'Apagar');
   controls.append(restore,erase);
   row.append(details,controls);trashList.append(row);
  }
 }catch(error){if(active())status.textContent=error.message}
}
