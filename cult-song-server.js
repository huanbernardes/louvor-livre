import {createHash} from 'node:crypto';
import {parseFragment} from 'parse5';
import {validate,encodeChart} from './dist/server/validate.js';
import {recordRecovery,chartSnapshot} from './recovery-history.js';
import {assertUniqueSong,soundingSongKey,songCategory} from './song-identity.js';
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
const plain=html=>{const walk=n=>n.nodeName==='#text'?n.value:(n.childNodes||[]).map(walk).join('');return walk(parseFragment(html||''))};
const canonical=value=>({title:value.title,artist:value.artist,version:value.version,...(value.category?{category:value.category}:{}),versions:Object.fromEntries(Object.keys(value.versions).sort().map(id=>[id,{key:value.versions[id].key,chart:value.versions[id].chart}]))});
const revision=value=>createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
export function sharedSongEditor(song){
 const result={id:song.id,title:song.title,artist:song.artist,category:songCategory(song.category??song.tag),capo:song.capo||0,version:song.version,target:song.target||'',versions:Object.fromEntries(Object.entries(song.versions).map(([id,v])=>[id,{key:v.key,chart:plain(v.pre)}]))};
 return {...result,revision:revision(result)};
}
export async function cultSongRequest({route,method,body,database,transaction,json}){
 const id=route.split('/')[2],band=database.bands.find(b=>b.id===database.churchHomeBandId);if(!band)fail(404,'Coleção indisponível.');
 if(method==='GET'){const song=band.state.songs.find(s=>s.id===id);if(!song)fail(404,'Música indisponível.');return json(sharedSongEditor(song));}
 if(method!=='POST')fail(405,'Método inválido.');const data=await body();if(!data||typeof data!=='object')fail(400,'Música inválida.');
 const {opId,value,baseRevision,changedFields,changedVersions}=data;
 if(!/^[\w-]{1,100}$/.test(id||'')||typeof opId!=='string'||!/^[\w-]{16,100}$/.test(opId)||baseRevision!==null&&(typeof baseRevision!=='string'||baseRevision.length>100)||!value||value.id!==id||typeof value.title!=='string'||!value.title.trim()||value.title.length>250||typeof value.artist!=='string'||value.artist.length>250||!Number.isInteger(value.capo)||value.capo<0||value.capo>11||!value.versions||typeof value.versions!=='object'||Array.isArray(value.versions)||!Array.isArray(changedFields)||changedFields.some(k=>!['title','artist','capo','category'].includes(k))||!Array.isArray(changedVersions)||changedVersions.some(k=>!['main','simple'].includes(k))||baseRevision===null&&!['main','simple'].includes(value.version))fail(400,'Confira o título, a versão e o capotraste.');
 if((value.category!==undefined||changedFields.includes('category'))&&!['','Louvor','Adoração'].includes(value.category))fail(400,'Escolha uma categoria válida.');
 for(const key of changedVersions){const v=value.versions[key];if(!v||typeof v.chart!=='string'||!v.chart.trim()||v.chart.length>680000||typeof v.key!=='string')fail(400,'Preencha a letra e os acordes da versão editada.');}
 if(baseRevision===null&&(!changedVersions.includes(value.version)||!value.versions[value.version]))fail(400,'Escolha uma cifra para a música nova.');
 const fingerprint=createHash('sha256').update(JSON.stringify(['song',id,baseRevision,value,changedFields,changedVersions])).digest('hex');
 return json(await transaction(next=>{
  const b=next.bands.find(b=>b.id===next.churchHomeBandId),song=b?.state.songs.find(s=>s.id===id);if(!b)fail(404,'Coleção indisponível.');
  const current=song?sharedSongEditor(song):null,receipt=b.syncReceipts?.find(r=>r.id===opId);
  if(receipt){if(receipt.fingerprint!==fingerprint)fail(400,'Identificador usado por outra alteração.');if(!current)fail(404,'A música saiu do site. Sua versão continua no aparelho.');return current.revision===receipt.acceptedRevision?{status:'applied',value:current,revision:current.revision,serverRevision:receipt.serverRevision}:{status:'conflict',remote:current,revision:current.revision,serverRevision:b.revision};}
  if(!song&&baseRevision!==null)fail(404,'Esta música saiu do site. Sua cifra continua no aparelho; você pode criar uma cópia.');
  const identical=current&&changedFields.every(k=>current[k]===value[k])&&changedVersions.every(k=>JSON.stringify(current.versions[k])===JSON.stringify(value.versions[k]));
  if(current&&!identical&&(current.revision!==baseRevision||changedFields.includes('capo')&&current.capo!==data.base?.capo&&current.capo!==value.capo))return {status:'conflict',remote:current,revision:current.revision,serverRevision:b.revision};
  if(!song&&b.state.songs.length>=1000)fail(409,'Limite de músicas atingido. Sua cifra continua no aparelho.');
  const edited=song?structuredClone(song):{id,title:value.title.trim(),artist:value.artist.trim(),tag:'',path:'',version:value.version,target:value.target||soundingSongKey(value.versions[value.version].key,value.capo),capo:value.capo,versions:{}};
  for(const key of changedFields)edited[key]=key==='capo'?value[key]:value[key].trim();
  for(const key of changedVersions)edited.versions[key]={...edited.versions[key],key:value.versions[key].key,pre:encodeChart(value.versions[key].chart)};
  if(!song||edited.title!==song.title||edited.artist!==song.artist)assertUniqueSong(b.state.songs,edited);
  try{validate({format:3,songs:[edited],plans:[],people:[]})}catch(error){fail(400,error.message)}
  if(!identical){if(song){recordRecovery(b,'songs',id,chartSnapshot(song),'Antes de sincronizar música e cifra offline');b.state.songs[b.state.songs.findIndex(s=>s.id===id)]=edited;}else b.state.songs.push(edited);b.revision++;}
  const accepted=sharedSongEditor(song&&identical?song:edited),result={status:'applied',value:accepted,revision:accepted.revision,serverRevision:b.revision};
  (b.syncReceipts||=[]).push({id:opId,fingerprint,acceptedRevision:accepted.revision,serverRevision:b.revision});b.syncReceipts=b.syncReceipts.slice(-1000);return result;
 }));
}
