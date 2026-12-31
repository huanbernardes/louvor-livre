(function(){
 async function catalog(){
  let songs=[];try{songs=(typeof db!=='undefined'&&db.songs)||[]}catch(e){}
  try{const r=await fetch('/api/band/church/home');if(r.ok){const d=await r.json();const list=d.songs||d.items||[];const ids=new Set(songs.map(s=>s.id));songs=songs.concat(list.filter(s=>!ids.has(s.id)))}}catch(e){}
  return songs;
 }
 async function boot(){
  const parsed=window.parseSongPath&&parseSongPath(location.pathname);
  if(parsed&&!location.hash){
   const songs=await catalog();const song=resolveSongPath(location.pathname,songs);
   if(song){location.hash='#musicas/'+song.id;setTimeout(()=>history.replaceState(null,'',songSlug(song,songs)),300)}
  }
 }
 async function convert(){
  const m=location.hash.match(/^#musicas\/(.+)$/);if(!m)return;
  const songs=await catalog();const song=songs.find(s=>s.id===decodeURIComponent(m[1]));
  if(song)setTimeout(()=>{if(location.hash==='#musicas/'+m[1])history.replaceState(null,'',songSlug(song,songs))},400);
 }
 window.addEventListener('hashchange',convert);
 let tries=0;const iv=setInterval(async()=>{tries++;await boot();await convert();if(location.hash||tries>10)clearInterval(iv)},600);
})();
