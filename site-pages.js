async function sitePagesPage(slug){
 const page=node('section','','accountPage sitePages');
 const back=node('a',slug?'Voltar a Páginas':'Voltar ao Início','back');
 back.href=slug?'#paginas':'#inicio';
 const status=node('p','Carregando…');status.setAttribute('role','status');
 page.append(back,node('h1',slug?'Página':'Páginas'),status);
 main.replaceChildren(page);
 try{
  const data=await cultOnline('/site-pages'+(slug?'/'+encodeURIComponent(slug):''));
  if(!page.isConnected)return;
  status.remove();
  if(slug){
   page.querySelector('h1').textContent=data.title;
   page.append(node('div',data.content,'panel sitePageContent'));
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
 }catch(error){if(page.isConnected)status.textContent=error.message}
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
 for(const [title,href] of [['Cifras','#igreja/home'],['Repertórios','#cultos'],['Multitracks','#estudio'],['Equipe','#equipe']]){
  const link=node('a',title,'button');link.href=href;tools.append(link);
 }
 const header=node('div','','siteAdminHeader'),create=node('button','Nova página','primary');
 const navigation=node('button','Barra inferior');
 navigation.type='button';navigation.disabled=true;
 create.type='button';create.disabled=true;header.append(node('h2','Páginas do site'),create);
 const status=node('p','Carregando páginas…');status.setAttribute('role','status');
 const list=node('ul','','sitePageList');
 page.append(tools,navigation,header,status,list);
 const edit=item=>{
  const fields=field('Título','title',item?.title||'','required maxlength="100"')
   +area('Conteúdo','content',item?.content||'',12000,10)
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
 try{
  const {pages}=await bandApi('/site-pages/manage');
  if(!active())return;
  create.disabled=false;
  navigation.disabled=false;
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
   remove.onclick=()=>confirmAction('Excluir página?', '“'+item.title+'” será removida do site. Desmarque a publicação na edição se quiser guardar o conteúdo como rascunho.',async()=>{
    const isOpen=saveContext();
    if(!active())throw Error('A sessão mudou. Reabra a administração.');
    await bandApi('/site-pages/'+item.slug,{method:'DELETE',body:{revision:item.revision}});
    window.dispatchEvent(new Event('louvor-site-navigation-refresh'));
    if(!active()||!isOpen())return;
    dialog.close();
    await siteAdminPage();
    notice('Página excluída.');
   });
   if(item.published){
    const view=node('a','Abrir','button');view.href='#paginas/'+item.slug;controls.append(view);
   }
   controls.append(change,remove);
   row.append(details,controls);list.append(row);
  }
 }catch(error){if(active())status.textContent=error.message}
}
