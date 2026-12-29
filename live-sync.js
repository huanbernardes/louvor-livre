// Spec 005 — um atualiza, todos veem.
(function(){
 let signature=null;
 async function check(){
  if(document.hidden||!navigator.onLine)return;
  try{
   const response=await fetch('/api/band/church/home',{headers:{accept:'application/json'}});
   if(!response.ok)return;
   const data=await response.json();
   const songs=data.songs||data.data?.songs||[];
   const next=songs.map(song=>[song.id,song.title,song.key,song.category,song.audioCount].join(':')).join('|');
   if(signature!==null&&next!==signature){
    invalidateSharedLists();
    try{localStorage.removeItem('louvor.shared-list.v1./church/home')}catch{}
    if(typeof notice==='function')notice('Acervo atualizado pela equipe.');
    if(typeof render==='function'&&!document.querySelector('dialog[open]'))render();
   }
   signature=next;
  }catch{}
 }
 setInterval(check,15000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
 addEventListener('online',check);
 setTimeout(check,4000);
})();
