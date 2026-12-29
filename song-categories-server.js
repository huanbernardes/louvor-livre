import {songCategory} from './song-identity.js';
import {recordRecovery,chartSnapshot} from './recovery-history.js';

const fail=(status,message)=>Object.assign(Error(message),{status});
export const songCategories=['','Louvor','Adoração'];

function listSongs(band){
 return (band?.state?.songs||[]).map(song=>({
  id:song.id,title:song.title,artist:song.artist||'',
  category:songCategory(song.category??song.tag)
 })).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR',{numeric:true}));
}

function counts(songs){
 return {
  total:songs.length,
  louvor:songs.filter(song=>song.category==='Louvor').length,
  adoracao:songs.filter(song=>song.category==='Adoração').length,
  semCategoria:songs.filter(song=>!song.category).length
 };
}

export async function songCategoriesRequest({method,body,database,transaction,json,authorize}){
 if(method==='GET'){
  const band=authorize(database),songs=listSongs(band);
  return json({songs,counts:counts(songs)});
 }
 if(method!=='PUT')throw fail(405,'Operação indisponível.');
 authorize(database);
 const {category,ids}=await body()||{};
 if(!songCategories.includes(category))throw fail(400,'Escolha uma categoria válida.');
 if(!Array.isArray(ids)||!ids.length||ids.length>1000||
    ids.some(id=>typeof id!=='string'||!/^[\w-]{1,100}$/.test(id))||
    new Set(ids).size!==ids.length){
  throw fail(400,'Selecione as músicas que serão categorizadas.');
 }
 const result=await transaction(next=>{
  const band=authorize(next),songs=band.state?.songs||[];
  const byId=new Map(songs.map(song=>[song.id,song]));
  if(ids.some(id=>!byId.has(id))){
   throw fail(409,'Uma das músicas saiu do acervo. Atualize a lista antes de aplicar.');
  }
  let updated=0;
  for(const id of ids){
   const song=byId.get(id);
   if(songCategory(song.category??song.tag)===category)continue;
   recordRecovery(band,'songs',id,chartSnapshot(song),'Antes de categorizar em lote');
   song.category=category;
   updated++;
  }
  if(updated)band.revision=(band.revision||0)+1;
  const listed=listSongs(band);
  return {updated,unchanged:ids.length-updated,category,songs:listed,counts:counts(listed)};
 });
 return json(result);
}
