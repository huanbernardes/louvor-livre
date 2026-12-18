import {createHash, timingSafeEqual} from 'node:crypto';
import {readFile, stat, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {publicMedia} from './band-publication.js';

const digest = value => createHash('sha256').update(value).digest();
const hashPattern = /^[a-f0-9]{64}$/;
const idPattern = /^[\w-]{1,100}$/;
const maximumBytes = 50_000_000;
function reject(status, message) { throw Object.assign(Error(message), {status}); }

export async function catalogRequest({route, method, request, database, transaction, storage, directory, ownerKey, body, json}) {
 const parts = route.split('/').slice(2);
 const [action, id] = parts;
 const catalog = database.catalog || [];
 const objectPath = hash => 'catalog/'+hash+'.audio';
 const diskPath = hash => path.join(directory,'audio','catalog-'+hash);
 async function size(hash) {
  if(storage) return (await storage.stat(objectPath(hash)))?.size;
  try { return (await stat(diskPath(hash))).size; }
  catch(error) { if(error.code!=='ENOENT') throw error; }
 }
 if(method==='GET' && !action) return json(catalog.map(({id,title,artist,key,chart,alternative})=>{
  const lines=(chart||'').trim().split(/\r?\n/).filter(line=>line.trim());
  const external=lines.length&&lines.every(line=>/^(?:(?:Principal|Simplificada):\s*)?https?:\/\/\S+$/i.test(line.trim()));
  const kind=alternative?.chart||lines.length&&!external?'chart':external?'reference':'media';
  return {id,title,artist,key:key||'',kind};
 }));
 if(method==='GET' && action==='song') {
  const song=catalog.find(song=>song.id===id);
  if(!song) reject(404,'Música indisponível.');
  const {tracks,...details}=song;
  return json({...details,tracks:tracks.filter(t=>!t.mediaId||publicMedia(database,t)).map(({name,hash,size})=>({name,hash,size}))});
 }
 if(method==='GET' && action==='audio') {
  const track=hashPattern.test(id)&&catalog.flatMap(song=>song.tracks).find(t=>t.hash===id);
  if(!track) reject(404,'Faixa indisponível.');
  if(track.mediaId){
   const media=publicMedia(database,track);if(!media)reject(404,'Faixa indisponível.');
   if(storage)return new Response(null,{status:302,headers:{location:await storage.signDownload(media.file),'cache-control':'no-store'}});
   return new Response(await readFile(path.join(directory,'audio',media.file)),{headers:{'content-type':media.type,'cache-control':'no-store','x-content-type-options':'nosniff'}});
  }
  if(storage) return Response.redirect(await storage.signDownload(objectPath(id)),302);
  return new Response(await readFile(diskPath(id)),{headers:{'content-type':'application/octet-stream','x-content-type-options':'nosniff','content-disposition':'attachment'}});
 }
 if(method!=='POST' && method!=='PUT') reject(405,'Método inválido.');
 if(!ownerKey) reject(503,'Configure a chave do responsável pela publicação no servidor.');
 const supplied=request.headers.get('authorization')||'';
 if(!timingSafeEqual(digest(supplied),digest('Bearer '+ownerKey.trim()))) reject(403,'Chave de publicação incorreta.');
 if(action==='check' && method==='POST') return json({ok:true});
 if(action==='prepare' && method==='POST') {
  const track=await body();
  if(!hashPattern.test(track.hash)||!Number.isSafeInteger(track.size)||track.size<1||track.size>maximumBytes) reject(400,'Cada faixa deve ter até 50 MB.');
  if(await size(track.hash)===track.size) return json({exists:true});
  return json(storage?{uploadUrl:await storage.signUpload(objectPath(track.hash))}:{local:true});
 }
 if(action==='upload' && method==='PUT' && !storage && hashPattern.test(id)) {
  const bytes=Buffer.from(await request.arrayBuffer());
  if(!bytes.length||bytes.length>maximumBytes||digest(bytes).toString('hex')!==id) reject(400,'Áudio inválido.');
  await writeFile(diskPath(id),bytes);
  return json({ok:true});
 }
 if(action==='publish' && method==='POST') {
  const data=await body();
  if(data.privateChartSource||(database.bands||[]).some(band=>band.state?.songs.some(song=>song.id===data.id&&song.privateChartSource)))reject(403,'Esta cifra está restrita ao uso interno da igreja.');
  const validText=(value,max)=>typeof value==='string' && value.length<=max;
  if(!idPattern.test(data.id)||typeof data.id!=='string'||!validText(data.title,250)||!data.title.trim()||!validText(data.artist,250)||!validText(data.chart,700000)||!validText(data.key,8)||!Array.isArray(data.tracks)||data.tracks.length>128) reject(400,'Música inválida.');
  const tracks=[];
  for(const t of data.tracks) {
   if(!t||!hashPattern.test(t.hash)||!validText(t.name,250)||!Number.isSafeInteger(t.size)||t.size<1||t.size>maximumBytes) reject(400,'Faixa inválida.');
   tracks.push({name:t.name,hash:t.hash,size:t.size});
  }
  for(let i=0;i<tracks.length;i+=8) await Promise.all(tracks.slice(i,i+8).map(async t=>{if(await size(t.hash)!==t.size) reject(409,'Uma faixa ainda não terminou de enviar.');}));
  const video=/^[\w-]{11}$/.test(data.video||'')?data.video:'';
  const club=typeof data.club==='string' && /^https:\/\/www\.cifraclub\.com\.br\/[\w/.-]+\/?$/.test(data.club)?data.club:'';
  const song={id:data.id,title:data.title,artist:data.artist,chart:data.chart,key:data.key,video,club,tracks};
  if(['Principal','Simplificada','Guitarra','Baixo'].includes(data.versionName))song.versionName=data.versionName;
  if(data.target){if(!/^[A-G][#b]?m?$/.test(data.target))reject(400,'Tom inválido.');song.target=data.target;}
  if(data.capo!=null){if(!Number.isInteger(data.capo)||data.capo<0||data.capo>11)reject(400,'Capotraste inválido.');song.capo=data.capo;}
  if(data.alternative!==undefined){
   const alt=data.alternative;
   if(!alt||!['Principal','Simplificada'].includes(alt.name)||!validText(alt.key,8)||!validText(alt.chart,700000)||!alt.chart.trim())reject(400,'Versão alternativa inválida.');
   song.alternative={name:alt.name,key:alt.key,chart:alt.chart};
  }
  await transaction(next=>{const list=next.catalog||=[];const index=list.findIndex(item=>item.id===song.id);if(index<0)list.push(song);else list[index]=song;});
  return json({ok:true});
 }
 reject(404,'Recurso não encontrado.');
}
