export async function searchHistoryRequest({method,body,database,transaction,json,rateLimit,request}){
 const band=database.bands.find(b=>b.id===database.churchHomeBandId),songs=band?.state.songs||[];
 const visible=()=>({songs:(database.searchHistory||[]).map(entry=>{const song=songs.find(s=>s.id===entry.songId);return song?{id:song.id,title:song.title,artist:song.artist,at:entry.at}:null}).filter(Boolean).slice(0,30)});
 if(method==='GET')return json(visible());
 if(method!=='POST')return json({error:'Método inválido.'},405);
 const data=await body();if(typeof data.songId!=='string'||!songs.some(s=>s.id===data.songId))return json({error:'Escolha uma música do acervo.'},400);
 const recent=database.searchHistory?.find(h=>h.songId===data.songId);if(recent&&Date.now()-recent.at<30000)return json({ok:true});
 await rateLimit('search-history:'+request.headers.get('x-client-ip'));
 await transaction(next=>{next.searchHistory=[{songId:data.songId,at:Date.now()},...(next.searchHistory||[]).filter(h=>h.songId!==data.songId)].slice(0,30)});return json({ok:true});
}
