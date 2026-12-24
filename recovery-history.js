import {createHash,randomUUID} from 'node:crypto';
import {parseFragment} from 'parse5';
import {validate,packageFileInfo} from './dist/server/validate.js';
import {publicMedia} from './band-publication.js';
import {songCategory} from './song-identity.js';
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
const clone=value=>structuredClone(value);
const text=html=>{const walk=n=>n.nodeName==='#text'?n.value:(n.childNodes||[]).map(walk).join('');return walk(parseFragment(html||''))};
export function chartSnapshot(song){return {title:song.title,artist:song.artist,category:songCategory(song.category??song.tag),version:song.version,target:song.target||'',capo:song.capo||0,versions:Object.fromEntries(Object.entries(song.versions).map(([id,v])=>[id,{key:v.key,pre:v.pre}]))}}
export function planSnapshot(plan){return {title:plan.title,date:plan.date,time:plan.time,type:plan.type,items:plan.items.map(i=>({id:i.id,songId:i.songId,version:i.version,key:i.key,note:i.note||''}))}}
function mixTracks(database,bandId,songId){return database.media.filter(m=>publicMedia(database,{mediaId:m.id,bandId,songId})&&m.bandId===bandId&&m.songId===songId)}
export function mixSnapshot(database,band,song){
 return {output:song.studio?.mixOutput||'stereo',tracks:mixTracks(database,band.id,song.id).map(m=>{
  const pref=m.sharedMix||{},pack=song.studio?.package?.tracks?.find(t=>t.id===m.id),role=packageFileInfo(pack?.name||m.name||'').role;
  return {id:m.id,name:m.name||'Faixa',mix:{volume:pref.volume??.8,pan:pref.pan??0,mute:Boolean(pref.mute),solo:Boolean(pref.solo),monitorOnly:typeof pref.monitorOnly==='boolean'?pref.monitorOnly:m.purpose==='guide-render'||[pack?.role,role].some(r=>r==='click'||r==='guide')}};
 })};
}
export function recordRecovery(band,kind,entityId,snapshot,label){
 const entries=band.recoveryHistory||=[];entries.push({id:randomUUID(),kind,entityId,savedAt:new Date().toISOString(),label,snapshot:clone(snapshot)});
 const same=entries.filter(e=>e.kind===kind&&e.entityId===entityId);const remove=new Set(same.slice(0,Math.max(0,same.length-20)).map(e=>e.id));
 band.recoveryHistory=entries.filter(e=>!remove.has(e.id));
 const revisions=band.recoveryRevisions||={},key=kind+'/'+entityId;revisions[key]=(revisions[key]||0)+1;
}
function historyEntries(band,kind,id){
 const modern=(band.recoveryHistory||[]).filter(e=>e.kind===kind&&e.entityId===id);
 const legacy=kind==='songs'?(band.songHistory||[]).filter(e=>e.song?.id===id).map(e=>({id:'legacy-'+hash(e),kind,entityId:id,savedAt:e.savedAt,label:'Edição anterior',snapshot:chartSnapshot(e.song)})):kind==='plans'?(band.planHistory||[]).filter(e=>e.plan?.id===id).map(e=>({id:'legacy-'+hash(e),kind,entityId:id,savedAt:e.savedAt,label:'Edição anterior',snapshot:planSnapshot(e.plan)})):[];
 return [...modern.reverse(),...legacy.reverse()].sort((a,b)=>b.savedAt.localeCompare(a.savedAt)).slice(0,20);
}
function context(database,band,kind,id){
 if(!band)fail(404,'Coleção indisponível.');
 const entity=(kind==='plans'?band.state.plans:band.state.songs).find(e=>e.id===id);if(!entity)fail(404,'Este item não está mais disponível.');
 const snapshot=kind==='songs'?chartSnapshot(entity):kind==='plans'?planSnapshot(entity):mixSnapshot(database,band,entity);
 const clocks=kind==='mixes'?[entity.studio?.outputRevision||0,mixTracks(database,band.id,id).map(m=>[m.id,m.mixRevision||0])]:[];
 return {entity,snapshot,revision:hash([snapshot,band.recoveryRevisions?.[kind+'/'+id]||0,clocks])};
}
function visible(snapshot,kind,band){
 if(kind==='songs')return {...snapshot,versions:Object.fromEntries(Object.entries(snapshot.versions).map(([id,v])=>[id,{key:v.key,chart:text(v.pre)}]))};
 if(kind==='plans')return {...snapshot,items:snapshot.items.map(i=>({id:i.id,songId:i.songId,title:band.state.songs.find(s=>s.id===i.songId)?.title||'Música indisponível'}))};
 return clone(snapshot);
}
function restoreChart(song,snapshot){
 if(typeof snapshot.category==='string'){
  if(snapshot.category===songCategory(song.tag))delete song.category;
  else song.category=snapshot.category;
 }
 Object.assign(song,{title:snapshot.title,artist:snapshot.artist,version:snapshot.version,target:snapshot.target,capo:snapshot.capo});
 for(const [id,v] of Object.entries(snapshot.versions))song.versions[id]={...song.versions[id],...clone(v)};
}
function restorePlan(plan,snapshot,band){
 const previous=new Map(plan.items.map(i=>[i.id,i]));
 const items=snapshot.items.map(i=>{
  const song=band.state.songs.find(s=>s.id===i.songId);if(!song)fail(409,'Uma música desta versão saiu da coleção. A restauração não foi aplicada.');
  const current=previous.get(i.id);if(current?.songId===i.songId)return clone(current);
  return {...clone(i),version:song.versions[i.version]?i.version:song.version,key:i.key||song.target||song.versions[song.version].key};
 });Object.assign(plan,{title:snapshot.title,date:snapshot.date,time:snapshot.time,type:snapshot.type,items});
}
function restoreMix(database,band,song,snapshot){
 if(!['stereo','split'].includes(snapshot.output))fail(409,'Esta mixagem não pode ser restaurada.');
 const tracks=new Map(mixTracks(database,band.id,song.id).map(m=>[m.id,m]));
 for(const saved of snapshot.tracks){
  const track=tracks.get(saved.id),mix=saved.mix;
  if(!track)fail(409,'Uma faixa desta versão não está mais disponível. A mixagem não foi restaurada.');
  if(!mix||!Number.isFinite(mix.volume)||mix.volume<0||mix.volume>1.5||!Number.isFinite(mix.pan)||Math.abs(mix.pan)>1||['mute','solo','monitorOnly'].some(k=>typeof mix[k]!=='boolean'))fail(409,'Esta mixagem não pode ser restaurada.');
  track.sharedMix=clone(mix);track.mixRevision=(track.mixRevision||0)+1;
 }
 song.studio||={sections:[]};song.studio.mixOutput=snapshot.output;song.studio.outputRevision=(song.studio.outputRevision||0)+1;
}
export async function recoveryRequest({route,method,body,database,transaction,json}){
 const [, ,kind,id,action]=route.split('/');if(!['songs','plans','mixes'].includes(kind)||!id)fail(404,'Histórico indisponível.');
 const band=database.bands.find(b=>b.id===database.churchHomeBandId);if(!band)fail(404,'Coleção indisponível.');
 const current=context(database,band,kind,id),entries=historyEntries(band,kind,id);
 if(method==='GET'){
  if(action){const entry=entries.find(e=>e.id===action);if(!entry)fail(404,'Esta versão saiu do histórico. Atualize a lista.');return json({version:{id:entry.id,savedAt:entry.savedAt,label:entry.label,snapshot:visible(entry.snapshot,kind,band)}})}
  return json({revision:current.revision,current:visible(current.snapshot,kind,band),versions:entries.map(e=>({id:e.id,savedAt:e.savedAt,label:e.label}))});
 }
 if(method!=='POST'||action!=='restore')fail(405,'Método inválido.');const data=await body();
 if(typeof data.versionId!=='string'||typeof data.revision!=='string')fail(400,'Escolha uma versão para restaurar.');
 const result=await transaction(next=>{
  const b=next.bands.find(b=>b.id===band.id),fresh=context(next,b,kind,id);
  if(fresh.revision!==data.revision)fail(409,'Outra pessoa alterou este item. Atualize o histórico e confira novamente antes de restaurar.');
  const entry=historyEntries(b,kind,id).find(e=>e.id===data.versionId);if(!entry)fail(404,'Esta versão saiu do histórico. Atualize a lista.');
  if(kind==='songs')restoreChart(fresh.entity,entry.snapshot);
  else if(kind==='plans')restorePlan(fresh.entity,entry.snapshot,b);
  else restoreMix(next,b,fresh.entity,entry.snapshot);
  try{validate(b.state)}catch{fail(409,'Esta versão não é compatível com a coleção atual. Nada foi restaurado.');}
  recordRecovery(b,kind,id,fresh.snapshot,'Antes da restauração');b.revision++;
  return {ok:true};
 });return json(result);
}
