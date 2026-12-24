import {isDeepStrictEqual} from 'node:util';
import {cleanAccountFolder,moveSetlistSong,validateAccountFolders,validSetlistId} from './setlist-model.js';

async function moveAccountSong({data,ownerId,transaction,json}){
 const {fromId,toId,songId,fromRevision,toRevision,writeId}=data;
 if(!validSetlistId(fromId)||!validSetlistId(toId)||fromId===toId||!validSetlistId(songId,150)||
   ![fromRevision,toRevision].every(revision=>Number.isSafeInteger(revision)&&revision>0)||
   typeof writeId!=='string'||!/^[\w-]{16,100}$/.test(writeId)){
  return json({error:'Dados da transferência inválidos.'},400);
 }
 const result=await transaction(next=>{
  const own=next.accountSetlists?.[ownerId];
  const source=own?.[fromId],destination=own?.[toId];
  if(!source||!destination)return {error:'Pasta indisponível nesta conta.',status:404};
  if(source.lastWriteId===writeId&&destination.lastWriteId===writeId)return {folders:[source,destination]};
  if(source.revision!==fromRevision||destination.revision!==toRevision){
   return {error:'Uma das pastas mudou em outro aparelho. A transferência será tentada novamente.',retry:true,status:409};
  }
  if(data.expectedSnapshot){
   const snapshot=source.folder.songs.find(song=>song.id===songId)?.snapshot;
   if(!isDeepStrictEqual(snapshot,data.expectedSnapshot)){
    return {error:'A cifra de origem mudou em outro aparelho. Confira as duas pastas antes de mover.',status:409};
   }
  }
  try{
   const moved=moveSetlistSong(source.folder,destination.folder,songId).map(cleanAccountFolder);
   const others=Object.values(own).map(record=>record.folder).filter(folder=>folder.id!==fromId&&folder.id!==toId);
   validateAccountFolders([...others,...moved]);
   const updated=moved.map((folder,index)=>({
    folder,revision:(index===0?source:destination).revision+1,lastWriteId:writeId
   }));
   for(const record of updated)own[record.folder.id]=record;
   return {folders:updated};
  }catch(error){return {error:error.message,status:409}}
 });
 if(result.error)return json({error:result.error,retry:result.retry},result.status);
 return json({ownerId,folders:result.folders});
}

export async function accountSetlistRequest({route,method,body,database,transaction,json,user,url}){
 let id;try{id=route.split('/')[2]?decodeURIComponent(route.split('/')[2]):undefined}catch{return json({error:'Pasta inválida.'},400)}
 if(id&&!validSetlistId(id))return json({error:'Pasta inválida.'},400);const ownerId=user.id,records=database.accountSetlists?.[ownerId]||{};
 if(url.searchParams.has('accountId')&&url.searchParams.get('accountId')!==ownerId)return json({error:'A conta mudou. Entre novamente antes de sincronizar.'},409);
 if(method==='GET'){
  if(!id)return json({ownerId,folders:Object.values(records).map(record=>({folder:record.folder,revision:record.revision,lastWriteId:record.lastWriteId}))});
  return records[id]?json({ownerId,...records[id]}):json({error:'Pasta indisponível nesta conta.'},404);
 }
 if(!(method==='PUT'&&id)&&!(method==='POST'&&!id))return json({error:'Método inválido.'},405);
 const data=await body();if(data.accountId!==ownerId)return json({error:'A conta mudou. Seu rascunho foi preservado.'},409);
 if(method==='POST')return moveAccountSong({data,ownerId,transaction,json});
 if(typeof data.writeId!=='string'||! /^[\w-]{16,100}$/.test(data.writeId)||!Number.isSafeInteger(data.expectedRevision)||data.expectedRevision<0||data.folder?.id!==id)return json({error:'Revisão da pasta inválida.'},400);
 let folder;try{folder=cleanAccountFolder(data.folder)}catch(error){return json({error:error.message},400)}
 const result=await transaction(next=>{
  next.accountSetlists||={};const own=next.accountSetlists[ownerId]||={},prior=own[id];
  if(prior&&JSON.stringify(prior.folder)===JSON.stringify(folder))return {value:{ownerId,folder:prior.folder,revision:prior.revision}};
  if((prior?.revision||0)!==data.expectedRevision)return {conflict:true,revision:prior?.revision||0};
  try{validateAccountFolders([...Object.values(own).filter(record=>record.folder.id!==id).map(record=>record.folder),folder])}catch(error){return {error:error.message}}
  const record={folder,revision:(prior?.revision||0)+1,lastWriteId:data.writeId};own[id]=record;return {value:{ownerId,...record}};
 });
 if(result.conflict)return json({error:'Esta pasta foi alterada em outro aparelho. Sua edição continua guardada aqui.',conflict:true,revision:result.revision},409);
 if(result.error)return json({error:result.error},400);return json(result.value);
}
