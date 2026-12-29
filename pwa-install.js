// Instalação como aplicativo (PWA) e registro do modo offline logo na abertura,
// para o repertório continuar abrindo sem internet no culto.
let installPrompt=null;
if('serviceWorker' in navigator&&location.protocol!=='file:'){
 addEventListener('load',()=>navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(()=>{}));
}
addEventListener('beforeinstallprompt',event=>{
 event.preventDefault();
 installPrompt=event;
 const button=document.getElementById('installApp');
 if(button)button.hidden=false;
});
addEventListener('appinstalled',()=>{
 installPrompt=null;
 const button=document.getElementById('installApp');
 if(button)button.hidden=true;
 notice('Louvor Livre instalado neste aparelho.');
});
document.addEventListener('DOMContentLoaded',()=>{
 const button=document.getElementById('installApp');
 if(!button)return;
 const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
 if(standalone){button.hidden=true;return}
 const ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
 if(ios)button.hidden=false;
 button.onclick=async()=>{
  if(installPrompt){
   installPrompt.prompt();
   const choice=await installPrompt.userChoice.catch(()=>null);
   if(choice?.outcome==='accepted')button.hidden=true;
   installPrompt=null;
   return;
  }
  modal('Instalar o Louvor Livre',
   '<p>No iPhone ou iPad: toque em <strong>Compartilhar</strong> no Safari e escolha <strong>Adicionar à Tela de Início</strong>.</p>'+
   '<p>No Android ou computador: abra o menu do navegador e escolha <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.</p>'+
   '<p>Depois de instalado, abra o app uma vez com internet e prepare o repertório do culto para ele continuar disponível sem conexão.</p>');
 };
});
