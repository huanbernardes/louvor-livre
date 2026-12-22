function bandAccessForm(mode){
 if(mode==='Entrar'&&location.protocol!=='file:'){location.hash='conta';render();return;}
 const registering=mode!=='Entrar';
 const fields=(registering?field('Seu nome','name','','required maxlength="160"'):'')+
 field('E-mail','email','','type="email" required autocomplete="email"')+
 field('Senha','password','',registering?'type="password" required minlength="10" autocomplete="new-password"':'type="password" required autocomplete="current-password"')+
 (mode==='Criar banda'?field('Nome da banda','bandName','','required maxlength="160"'):mode==='Usar convite'?field('Código de convite','invite','','required'):'');
 form(mode,fields,async values=>{
  await bandApi(registering?'/register':'/login',{method:'POST',body:values});
  localStorage.removeItem('louvor.offline.logoutPending');location.reload();
 },mode);
}
function bandDashboard(page,selected){
 const panel=node('section','','panel bandSchedule'),head=main.querySelector('.head')||main.querySelector('.musicHero');
 if(!head)return;
 head.after(panel);
 const action=(parent,name,run)=>{
  const button=node('button',name);parent.append(button);
  button.onclick=async()=>{button.disabled=true;try{await run()}catch(e){notice(e.message)}finally{button.disabled=false}};return button;
 };
 if(!bandSession){
  if(page!=='equipe'){panel.remove();return}
  panel.append(node('h2','Banda online'));
  if(location.protocol==='file:'){panel.append(node('p','Abra a versão online para compartilhar escalas e substituições.'));return}
  const buttons=node('div','','tools');panel.append(buttons);
  for(const mode of ['Entrar','Usar convite','Criar banda'])action(buttons,mode,()=>bandAccessForm(mode));
  return;
 }
 const session=bandSession;
 panel.append(node('h2',selected?'Presença e substituições':'Minha escala'));
 if(!selected&&page==='equipe'){
  panel.append(node('p',session.band.name+' · '+session.user.name));
  if(session.band.invite)panel.append(node('p','Convite da banda: '+session.band.invite));
  action(panel,'Sair da conta',()=>confirmAction('Sair da conta?', 'Os repertórios baixados para ensaio offline serão removidos deste aparelho.',logoutBandSession,'Sair'));
 }
 if(session.offline){panel.append(node('p','Conecte-se para responder à escala.'));return}
 if(page==='equipe'&&session.role==='leader')action(panel,'Link das músicas sem login',openChurchLink);
 const dates=selected?[selected]:sortedPlans().filter(p=>p.date>=nowDate());
 const labels={confirmed:'Confirmado',declined:'Não pode participar',swap:'Precisa de substituição'};
 async function refresh(){
  if(await loadBand()&&panel.isConnected)render();
 }
 async function respond(route,body){
  await bandApi(route,{method:'POST',body});await refresh();
 }
 let count=0;
 for(const p of dates){
  const responses=bandSnapshot.responses.filter(r=>r.planId===p.id);
  for(const id of p.team){
   const mine=session.user.id===id,reply=responses.find(r=>r.userId===id);
   if(!selected&&!mine&&reply?.status!=='swap')continue;
   const person=db.people.find(v=>v.id===id),row=node('article','','bandSlot');
   const title=node('a',p.title);title.href='#cultos/'+p.id;row.append(title,node('small',dateText(p.date)+' · '+p.time));
   row.append(node('strong',(person?.name||'Integrante')+' · '+(reply?.role||person?.role||'Função em aberto')),node('span',labels[reply?.status]||'Aguardando confirmação'));
   if(mine){
    const buttons=node('div','','tools');row.append(buttons);
    for(const [status,name] of [['confirmed','Confirmar'],['declined','Não posso'],['swap','Pedir substituição']]){
     if(reply?.status!==status)action(buttons,name,()=>respond('/responses',{planId:p.id,status}));
    }
   }else if(reply?.status==='swap'&&!p.team.includes(session.user.id)&&!bandSnapshot.availability.some(a=>a.userId===session.user.id&&a.date===p.date)){
    action(row,'Posso substituir',()=>respond('/substitutions',{planId:p.id,memberId:id}));
   }
   panel.append(row);count++;
  }
 }
 if(!count)panel.append(node('p','Nenhuma escala ou pedido de substituição por aqui.'));
 action(panel,'Atualizar escala',refresh);
 if(page==='equipe'||selected){
  const scope=selected?.id||'band',chat=node('details','','panel');chat.append(node('summary',selected?'Conversa do encontro':'Conversa da banda'));
  for(const msg of bandSnapshot.messages.filter(m=>m.scope===scope))chat.append(node('p',msg.author+' · '+msg.text));
  action(chat,'Escrever mensagem',()=>form('Mensagem para a banda',area('Mensagem','text','',5000),async values=>{
   await bandApi('/messages',{method:'POST',body:{text:values.text,scope}});dialog.close();await refresh();
  },'Enviar'));panel.append(chat);
 }
}
