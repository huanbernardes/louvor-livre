import {createHash} from 'node:crypto';
import {validate} from './dist/server/validate.js';
import {sharedPlanRevision,sharedPlanChoices,sharedPlanVisible} from './open-plans.js';
import {recordRecovery,planSnapshot} from './recovery-history.js';
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
const editable=plan=>({title:plan.title,date:plan.date,time:plan.time,type:plan.type,items:plan.items.map(i=>({id:i.id,songId:i.songId}))});
export async function cultPlanRequest({route,method,body,transaction,json}){
 if(method!=='POST')fail(405,'Método inválido.');
 const id=route.split('/')[2],data=await body();if(!data||typeof data!=='object')fail(400,'Repertório inválido.');
 const {opId,value,baseRevision}=data;
 if(!/^[\w-]{1,100}$/.test(id||'')||typeof opId!=='string'||!/^[\w-]{16,100}$/.test(opId)||baseRevision!==null&&(typeof baseRevision!=='string'||baseRevision.length>100)||!value||value.id!==id||typeof value.title!=='string'||!value.title.trim()||value.title.length>200||typeof value.date!=='string'||typeof value.time!=='string'||!['Culto','Ensaio'].includes(value.type)||!Array.isArray(value.items)||value.items.length>200||value.items.some(i=>!i||typeof i.songId!=='string'||typeof i.id!=='string'||!/^[\w-]{1,100}$/.test(i.id))||new Set(value.items.map(i=>i.id)).size!==value.items.length)fail(400,'Confira o nome, data e a sequência do repertório.');
 const fingerprint=createHash('sha256').update(JSON.stringify(['plan',id,baseRevision,editable(value)])).digest('hex');
 return json(await transaction(next=>{
  const band=next.bands.find(b=>b.id===next.churchHomeBandId);if(!band)fail(404,'Coleção indisponível.');
  const receipt=band.syncReceipts?.find(r=>r.id===opId);if(receipt){if(receipt.fingerprint!==fingerprint)fail(400,'Identificador já usado por outra alteração.');return receipt.result;}
  const prior=band.state.plans.find(p=>p.id===id),songs=sharedPlanChoices(band,next),lookup=new Map(songs.map(s=>[s.id,s]));
  if(!prior&&baseRevision!==null)fail(404,'Este repertório saiu do site. Sua versão continua no aparelho; você pode salvá-la como uma cópia.');
  const identical=prior&&JSON.stringify(editable(prior))===JSON.stringify(editable(value));
  if(prior&&!identical&&sharedPlanRevision(prior)!==baseRevision)return {status:'conflict',remote:sharedPlanVisible(prior,lookup),revision:sharedPlanRevision(prior),serverRevision:band.revision};
  if(!prior&&band.state.plans.length>=500)fail(409,'Limite de repertórios atingido. Sua versão continua no aparelho.');
  const plan=prior?structuredClone(prior):{id,notes:'',team:[],items:[]};
  Object.assign(plan,{title:value.title.trim(),date:value.date,time:value.time,type:value.type});
  plan.items=value.items.map(item=>{
   const song=band.state.songs.find(s=>s.id===item.songId);if(!song)fail(400,'Uma música saiu da coleção. Edite sua versão no aparelho para retirá-la ou substituí-la.');
   const old=prior?.items.find(i=>i.id===item.id&&i.songId===item.songId);
   return old?structuredClone(old):{id:item.id,songId:item.songId,version:song.version,key:song.target||song.versions[song.version].key||'',note:''};
  });
  try{validate({...band.state,plans:[plan]})}catch(error){fail(400,error.message)}
  if(!identical){
   if(prior){recordRecovery(band,'plans',id,planSnapshot(prior),'Antes de sincronizar repertório offline');band.state.plans[band.state.plans.findIndex(p=>p.id===id)]=plan;}
   else band.state.plans.push(plan);
   band.revision++;
  }
  const accepted=prior&&identical?prior:plan,result={status:'applied',value:sharedPlanVisible(accepted,lookup),revision:sharedPlanRevision(accepted),serverRevision:band.revision};
  (band.syncReceipts||=[]).push({id:opId,fingerprint,result});band.syncReceipts=band.syncReceipts.slice(-1000);return result;
 }));
}
