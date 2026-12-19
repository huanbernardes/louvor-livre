import {publicMedia} from './band-publication.js';
import {planMaterials} from './plan-materials.js';
import {recordRecovery,planSnapshot} from './recovery-history.js';
import {randomUUID,createHash} from 'node:crypto';
import {validate} from './dist/server/validate.js';
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
const revision=plan=>createHash('sha256').update(JSON.stringify(plan)).digest('hex');
const choices=(band,database)=>band.state.songs.map(s=>{
 const records=database.media.filter(m=>m.bandId===band.id&&m.songId===s.id&&publicMedia(database,{mediaId:m.id,bandId:band.id,songId:s.id}));
 return {id:s.id,title:s.title,artist:s.artist,key:s.target||s.versions[s.version].key||'',capo:s.capo||0,audioCount:records.length,materials:planMaterials(s,records)};
});
function visible(plan,songs){
 return {id:plan.id,title:plan.title,date:plan.date,time:plan.time,type:plan.type,revision:revision(plan),items:plan.items.map(i=>{const song=songs.get(i.songId);return {id:i.id,songId:i.songId,title:song?.title||'Música indisponível',artist:song?.artist||'',key:song?.key||'',capo:song?.capo||0,audioCount:song?.audioCount||0,materials:song?.materials||planMaterials()}})};
}
export async function openPlansRequest({route,method,body,database,transaction,json}){
 const band=database.bands.find(b=>b.id===database.churchHomeBandId);if(!band)fail(404,'Coleção indisponível.');
 const id=route.split('/')[2],current=band.state.plans.find(p=>p.id===id);
 if(method==='GET'){
  if(id&&!current)fail(404,'Repertório indisponível.');
  const songs=choices(band,database),lookup=new Map(songs.map(song=>[song.id,song]));
  return json(id?{plan:visible(current,lookup),songs}:{plans:band.state.plans.map(p=>visible(p,lookup)),songs});
 }
 if(!['POST','PATCH'].includes(method))fail(405,'Método inválido.');
 if(method==='PATCH'&&!current||method==='POST'&&id)fail(404,'Repertório indisponível.');
 const data=await body();
 if(typeof data.title!=='string'||!data.title.trim()||data.title.length>200||typeof data.date!=='string'||typeof data.time!=='string'||!['Culto','Ensaio'].includes(data.type)||!Array.isArray(data.items)||data.items.length>200||data.items.some(i=>!i||typeof i.songId!=='string'||i.id!==undefined&&(typeof i.id!=='string'||i.id.length>100)))fail(400,'Confira o nome, a data e as músicas do repertório.');
 const value=await transaction(next=>{
  const b=next.bands.find(b=>b.id===band.id),prior=method==='PATCH'?b.state.plans.find(p=>p.id===id):null;
  if(method==='PATCH'&&(!prior||revision(prior)!==data.revision))fail(409,'Outra pessoa alterou este repertório. Reabra a edição antes de salvar.');
  if(!prior&&b.state.plans.length>=500)fail(409,'Limite de repertórios atingido.');
  const songs=new Map(b.state.songs.map(s=>[s.id,s]));
  const plan=prior?structuredClone(prior):{id:randomUUID(),notes:'',team:[],items:[]};
  Object.assign(plan,{title:data.title.trim(),date:data.date,time:data.time,type:data.type});
  plan.items=data.items.map(item=>{
   const song=songs.get(item.songId);if(!song)fail(400,'Uma das músicas saiu da coleção. Atualize e escolha novamente.');
   const old=prior?.items.find(i=>i.id===item.id&&i.songId===item.songId);
   return old?structuredClone(old):{id:randomUUID(),songId:song.id,version:song.version,key:song.target||song.versions[song.version].key||'',note:''};
  });
  try{validate({...b.state,plans:[plan]})}catch(e){fail(400,e.message)}
  if(prior){if(JSON.stringify(planSnapshot(prior))!==JSON.stringify(planSnapshot(plan)))recordRecovery(b,'plans',id,planSnapshot(prior),'Antes de editar o repertório');b.state.plans[b.state.plans.findIndex(p=>p.id===id)]=plan;}
  else b.state.plans.push(plan);
  b.revision++;return {id:plan.id};
 });return json(value,method==='POST'?201:200);
}

export {revision as sharedPlanRevision,choices as sharedPlanChoices,visible as sharedPlanVisible};
