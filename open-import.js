import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {validate} from './dist/server/validate.js';
import {shareBandSong} from './band-publication.js';
import {assertUniqueSong} from './song-identity.js';
const digest=value=>createHash('sha256').update(value).digest('hex');
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
export async function openImportRequest({route,body,database,transaction,storage,json,rateLimit,request}){
 if(!storage||!database.churchHomeBandId)fail(404,'Envio indisponível.');
 const data=await body(),bandId=database.churchHomeBandId;
 const check=song=>{try{validate({format:3,songs:[song],plans:[],people:[]})}catch{fail(400,'Confira os dados da música.')}if(!song.studio?.package?.tracks.length||song.studio.package.tracks.some(t=>!Number.isSafeInteger(t.bytes)||t.bytes<1||t.bytes>storage.maximumAudioBytes))fail(400,'Cada faixa deve ter até 50 MB.');};
 if(route==='/open-import/start'){
  await rateLimit('open-import:'+request.headers.get('x-client-ip'));check(data.song);
  const song=structuredClone(data.song),ticket=randomBytes(24).toString('hex'),key=digest(ticket);
  song.id=randomUUID();song.studio.package.tracks.forEach(t=>t.id=randomUUID());
  await transaction(next=>{
   const band=next.bands.find(b=>b.id===bandId);if(!band||band.state.songs.length>=1000)fail(409,'Limite da coleção atingido.');
   assertUniqueSong(band.state.songs,song);
   const imports=next.openImports||={};if(Object.values(imports).filter(i=>i.expires>Date.now()).length>=10)fail(429,'Há muitos envios em andamento. Aguarde.');
   imports[key]={bandId,song,expires:Date.now()+3600000};
   for(const t of song.studio.package.tracks)next.media.push({id:t.id,bandId,songId:song.id,owner:key,name:t.name,size:t.bytes,file:bandId+'/'+t.id+'.audio',approved:true,pending:true,type:'application/octet-stream'});
  });
  const tracks=[];for(const t of song.studio.package.tracks)tracks.push({id:t.id,uploadUrl:await storage.signUpload(bandId+'/'+t.id+'.audio')});
  return json({ticket,song,tracks});
 }
 if(!/^[a-f0-9]{48}$/.test(data.ticket||''))fail(403,'Envio inválido.');
 const key=digest(data.ticket),entry=database.openImports?.[key];
 if(!entry||entry.bandId!==bandId||entry.expires<Date.now())fail(403,'Envio expirado. Importe os arquivos novamente.');
 if(route==='/open-import/cancel'){
  const files=await transaction(next=>{if(!next.openImports?.[key])return [];const files=next.media.filter(m=>m.owner===key&&m.pending).map(m=>m.file);delete next.openImports[key];next.media=next.media.filter(m=>m.owner!==key);return files});
  await Promise.allSettled(files.map(f=>storage.remove(f)));return json({ok:true});
 }
 if(route==='/open-import/finish'){
  check(data.song);const song=data.song,expected=entry.song;
  if(song.id!==expected.id||JSON.stringify(song.studio.package.tracks.map(t=>[t.id,t.bytes,t.name,t.role]))!==JSON.stringify(expected.studio.package.tracks.map(t=>[t.id,t.bytes,t.name,t.role])))fail(400,'O pacote mudou durante o envio.');
  for(const t of song.studio.package.tracks){const info=await storage.stat(bandId+'/'+t.id+'.audio');if(!info||info.size!==t.bytes)fail(409,'Aguarde todas as faixas terminarem de enviar.');}
  await transaction(next=>{
   if(!next.openImports?.[key])fail(409,'Envio já concluído.');
   const band=next.bands.find(b=>b.id===bandId);if(band.state.songs.some(s=>s.id===song.id))fail(409,'Música já adicionada.');
   assertUniqueSong(band.state.songs,song);band.state.songs.push(structuredClone(song));band.revision++;
   for(const m of next.media.filter(m=>m.owner===key))delete m.pending;
   shareBandSong(next,bandId,song.id);delete next.openImports[key];
  });return json({id:song.id});
 }
 fail(404,'Recurso não encontrado.');
}
