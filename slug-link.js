(function(){
 async function catalog(){
  let songs=[];try{songs=(typeof db!=='undefined'&&db.songs)||[]}catch(e){}
  try{const r=await fetch('/api/band/church/home');if(r.ok){const d=await r.json();const list=d.songs||d.items||[];const ids=new Set(songs.map(s=>s.id));songs=songs.concat(list.filter(s=>!ids.has(s.id)))}}catch(e){}
  return songs;
 }
 function notFound(){
  const main=document.querySelector('main');if(main)main.innerHTML='<section class="appSection"><h1>Música não encontrada</h1><p>Confira o endereço ou volte para a biblioteca.</p><p><a href="/#musicas">Abrir a biblioteca</a></p></section>';
 }
 let booted=false;
 async function sync(){
  const m=location.hash.match(/^#musicas\/(.+)$/);
  if(m){
   const songs=await catalog();const song=songs.find(s=>s.id===decodeURIComponent(m[1]));
   if(song&&location.hash==='#musicas/'+m[1]){booted=true;history.replaceState(null,'',songSlug(song,songs))}
   return;
  }
  if(location.hash){
   if(location.pathname!=='/')history.replaceState(null,'','/'+location.hash);
   return;
  }
  if(parseSongPath(location.pathname)&&!booted){booted=true;
   const songs=await catalog();const song=resolveSongPath(location.pathname,songs);
   if(song){location.hash='#musicas/'+song.id}
   else if(songs.length)notFound();
  }
 }
 window.addEventListener('hashchange',sync);
 window.addEventListener('popstate',()=>setTimeout(async()=>{await sync();window.dispatchEvent(new HashChangeEvent('hashchange'))},50));
 let tries=0;setTimeout(()=>{const iv=setInterval(async()=>{tries++;await sync();if(tries>10)clearInterval(iv)},600)},1500);
})();
