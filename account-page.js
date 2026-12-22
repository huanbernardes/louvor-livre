let accountRecoveryToken='';
async function consumeAccountRedirect(){
 const params=new URLSearchParams(location.hash.slice(1)),token=params.get('access_token');if(!token){if(params.has('error')){history.replaceState(null,'',location.pathname+'#conta');notice('O link de acesso expirou ou é inválido. Solicite outro na página Conta.')}return;}
 const type=new URLSearchParams(location.search).get('auth')||params.get('type');history.replaceState(null,'',location.pathname+'#conta');
 if(type==='recovery'){accountRecoveryToken=token;return}
 try{await bandApi('/account/exchange',{method:'POST',body:{accessToken:token}});localStorage.removeItem('louvor.offline.logoutPending')}catch(error){notice(error.message)}
}
function accountPage(){
 const page=node('section','','accountPage');main.replaceChildren(page);page.append(node('h1','Conta'),node('p','Entre para organizar seu repertório.'));
 if(accountRecoveryToken){const el=document.createElement('form');el.innerHTML=field('Nova senha','password','','type="password" minlength="10" required autocomplete="new-password"')+'<button class="primary">Salvar nova senha</button><p role="status"></p>';page.append(el);el.onsubmit=async event=>{event.preventDefault();const button=el.querySelector('button'),status=el.querySelector('p');button.disabled=true;try{const result=await bandApi('/account/password',{method:'POST',body:{accessToken:accountRecoveryToken,password:el.elements.password.value}});accountRecoveryToken='';accountPage();notice(result.message)}catch(error){status.textContent=error.message}finally{button.disabled=false}};return}
 if(bandSession){const card=node('section','','accountIdentity');card.append(node('h2',bandSession.user.name),node('p',bandSession.user.email),node('strong',canEditShared()?'Administrador do acervo':'Conta de músico'));page.append(card);setlistStore.mountStatus(page);const settings=node('a','Preferências e ferramentas','button');settings.href='#ajustes';const home=node('a','Ir para o Início','button');home.href='#inicio';const out=node('button','Sair da conta');out.onclick=async()=>{try{await logoutBandSession();location.hash='conta';render()}catch(error){notice(error.message)}};page.append(settings,home,out);return}
 const tabs=node('div','','accountTabs'),host=node('div');page.append(tabs,host);let mode='login';
 function draw(){host.replaceChildren();for(const button of tabs.children)button.setAttribute('aria-pressed',String(button.dataset.mode===mode));const el=document.createElement('form');el.className='accountForm';el.innerHTML=(mode==='signup'?field('Seu nome','name','','required maxlength="160" autocomplete="name"'):'')+field('E-mail','email','','type="email" required autocomplete="email"')+(mode==='recover'?'':field('Senha','password','','type="password" required '+(mode==='signup'?'minlength="10" autocomplete="new-password"':'autocomplete="current-password"')))+'<button class="primary">'+({login:'Entrar',admin:'Entrar como administrador',signup:'Criar conta',recover:'Recuperar senha'}[mode])+'</button><p role="status"></p>';host.append(el);if(mode==='login'||mode==='admin'){const forgot=node('button','Esqueci minha senha');forgot.type='button';forgot.onclick=()=>{mode='recover';draw()};host.append(forgot)}if(mode==='admin')host.append(node('p','O acesso de administrador é liberado apenas para a conta responsável pelo acervo.','accountHint'));
  el.onsubmit=async event=>{
   event.preventDefault();
   const submittedMode=mode;
   const button=el.querySelector('button');
   const status=el.querySelector('[role=status]');
   const route=submittedMode==='signup'?'/account/signup':submittedMode==='recover'?'/account/recover':'/login';
   button.disabled=true;
   for(const tab of tabs.children)tab.disabled=true;
   try{
    const values=Object.fromEntries(new FormData(el));
    const result=await bandApi(route,{method:'POST',body:values});
    if(result.confirmationRequired||submittedMode==='recover'){
     status.textContent=result.message;
     return;
    }
    localStorage.removeItem('louvor.offline.logoutPending');
    if(!await initializeBand())throw Error('Não foi possível confirmar a sessão. Tente entrar novamente.');
    void setlistStore.connect();
    if(page.isConnected)render();
    if(submittedMode==='admin'&&!canEditShared())notice('Conta conectada como músico. Para administrar o acervo, entre com a conta responsável.');
    else if(bandSnapshot)notice('Conta conectada.');
   }catch(error){status.textContent=error.message}
   finally{
    button.disabled=false;
    for(const tab of tabs.children)tab.disabled=false;
   }
  };

 }
 for(const [id,label] of [['login','Entrar'],['signup','Criar conta'],['admin','Administrador']]){const button=node('button',label);button.type='button';button.dataset.mode=id;button.onclick=()=>{mode=id;draw()};tabs.append(button)}draw();document.title='Conta · Louvor Livre';
}
