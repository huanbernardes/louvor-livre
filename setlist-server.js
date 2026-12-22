import {cleanAccountFolder,validateAccountFolders,validSetlistId} from './setlist-model.js';
export async function accountSetlistRequest({route,method,body,database,transaction,json,user,url}){
 let id;try{id=route.split('/')[2]?decodeURIComponent(route.split('/')[2]):undefined}catch{return json({error:'Pasta inválida.'},400)}
 if(id&&!validSetlistId(id))return json({error:'Pasta inválida.'},400);const ownerId=user.id,records=database.accountSetlists?.[ownerId]||{};
 if(url.searchParams.has('accountId')&&url.searchParams.get('accountId')!==ownerId)return json({error:'A conta mudou. Entre novamente antes de sincronizar.'},409);
 if(method==='GET'){
  if(!id)return json({ownerId,folders:Object.values(records).map(record=>({folder:record.folder,revision:record.revision,lastWriteId:record.lastWriteId}))});
  return records[id]?json({ownerId,...records[id]}):json({error:'Pasta indisponível nesta conta.'},404);
 }
 if(method!=='PUT'||!id)return json({error:'Método inválido.'},405);
 const data=await body();if(data.accountId!==ownerId)return json({error:'A conta mudou. Seu rascunho foi preservado.'},409);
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
