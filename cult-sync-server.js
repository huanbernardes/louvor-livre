import {createHash} from 'node:crypto';
import {chartSnapshot,mixSnapshot,recordRecovery} from './recovery-history.js';
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
const fields=['volume','pan','mute','solo','monitorOnly'];
const validMix=m=>m&&typeof m==='object'&&!Array.isArray(m)&&Object.keys(m).length===5&&fields.every(k=>Object.hasOwn(m,k))&&Number.isFinite(m.volume)&&m.volume>=0&&m.volume<=1.5&&Number.isFinite(m.pan)&&Math.abs(m.pan)<=1&&['mute','solo','monitorOnly'].every(k=>typeof m[k]==='boolean');
const same=(a,b)=>typeof a==='object'&&a&&b?fields.every(k=>a[k]===b[k]):a===b;
export async function cultSyncRequest({route,method,body,transaction,json}){
 if(method!=='POST')fail(405,'Método inválido.');
 const songId=route.split('/')[2],data=await body();if(!data||typeof data!=='object'||Array.isArray(data))fail(400,'Ajuste offline inválido.');const {opId,kind,base,value,baseRevision,trackId}=data;
 const valid=kind==='tone'?v=>typeof v==='string'&&/^[A-G][#b]?m?$/.test(v):kind==='capo'?v=>Number.isInteger(v)&&v>=0&&v<=11:kind==='output'?v=>['stereo','split'].includes(v):kind==='track'?validMix:null;
 if(!songId||typeof opId!=='string'||!/^[a-zA-Z0-9-]{16,100}$/.test(opId)||!valid||!valid(base)||!valid(value)||(['output','track'].includes(kind)&&(!Number.isInteger(baseRevision)||baseRevision<0))||kind==='track'&&typeof trackId!=='string')fail(400,'Ajuste offline inválido.');
 const fingerprint=createHash('sha256').update(JSON.stringify([songId,kind,base,value,baseRevision,trackId])).digest('hex');
 return json(await transaction(next=>{
  const band=next.bands.find(b=>b.id===next.churchHomeBandId);if(!band)fail(404,'Coleção indisponível.');
  const prior=band.syncReceipts?.find(r=>r.id===opId);if(prior){if(prior.fingerprint!==fingerprint)fail(400,'Identificador já usado por outro ajuste.');return prior.result;}
  const song=band.state.songs.find(s=>s.id===songId);if(!song)fail(404,'Música indisponível. O ajuste continua guardado no aparelho.');
  const snapshot=['output','track'].includes(kind)?mixSnapshot(next,band,song):null;
  const record=kind==='track'?snapshot.tracks.find(r=>r.id===trackId):null;
  if(kind==='track'&&!record)fail(404,'Faixa indisponível. O ajuste continua guardado no aparelho.');
  const media=kind==='track'?next.media.find(r=>r.id===trackId):null;
  const current=kind==='tone'?(song.target||song.versions[song.version].key||''):kind==='capo'?(song.capo||0):kind==='output'?snapshot.output:record.mix;
  const revision=kind==='output'?(song.studio?.outputRevision||0):kind==='track'?(media.mixRevision||0):undefined;
  if(!same(current,value)&&(!same(current,base)||revision!==undefined&&revision!==baseRevision))return {status:'conflict',remote:current,revision,serverRevision:band.revision};
  if(!same(current,value)){
   recordRecovery(band,snapshot?'mixes':'songs',songId,snapshot||chartSnapshot(song),'Antes de sincronizar ajuste offline');
   if(kind==='tone')song.target=value;
   else if(kind==='capo')song.capo=value;
   else if(kind==='output'){song.studio||={sections:[]};song.studio.mixOutput=value;song.studio.outputRevision=revision+1;}
   else{media.sharedMix=structuredClone(value);media.mixRevision=revision+1;}
   band.revision++;
  }
  const result={status:'applied',value,revision:kind==='output'?(song.studio?.outputRevision||0):kind==='track'?(media.mixRevision||0):undefined,serverRevision:band.revision};
  (band.syncReceipts||=[]).push({id:opId,fingerprint,result});band.syncReceipts=band.syncReceipts.slice(-1000);
  return result;
 }));
}
