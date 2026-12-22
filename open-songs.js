import {randomUUID,createHash} from 'node:crypto';
import {parseFragment} from 'parse5';
import {validate,encodeChart} from './dist/server/validate.js';
import {saveSharedMix} from './shared-mix.js';
import {recordRecovery,chartSnapshot} from './recovery-history.js';
import {assertUniqueSong,soundingSongKey} from './song-identity.js';
const revision=song=>createHash('sha256').update(JSON.stringify(song)).digest('hex');
const plain=html=>{const walk=n=>n.nodeName==='#text'?n.value:(n.childNodes||[]).map(walk).join('');return walk(parseFragment(html))};
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
export async function openSongsRequest({route,method,body,database,transaction,json}){
 const band=database.bands.find(b=>b.id===database.churchHomeBandId);
 if(!band)fail(404,'Coleção indisponível.');
 const id=route.split('/')[2],song=band.state.songs.find(s=>s.id===id);
 if(route.split('/')[3]==='mix'){
  if(method!=='PATCH')fail(405,'Método inválido.');
  return json(await saveSharedMix({database,transaction,bandId:band.id,songId:id,data:await body()}));
 }
 if(route.split('/')[3]==='capo'){
  if(method!=='PATCH')fail(405,'Método inválido.');
  const data=await body();if(!Number.isInteger(data.capo)||data.capo<0||data.capo>11)fail(400,'Escolha um capotraste de 0 a 11.');
  return json(await transaction(next=>{
   const currentBand=next.bands.find(b=>b.id===band.id),current=currentBand.state.songs.find(s=>s.id===id);
   if(!current)fail(404,'Música indisponível.');
   if(data.expectedCapo!==undefined&&data.expectedCapo!==(current.capo||0))fail(409,'O capotraste foi alterado por outra pessoa. Atualize a música antes de escolher novamente.');
   if((current.capo||0)!==data.capo)recordRecovery(currentBand,'songs',id,chartSnapshot(current),'Antes de alterar o capo');
   current.capo=data.capo;currentBand.revision++;return {capo:current.capo};
  }));
 }
 if(route.split('/')[3]==='tone'){
  if(method!=='PATCH')fail(405,'Método inválido.');
  const data=await body();if(!/^[A-G][#b]?m?$/.test(data.tone||''))fail(400,'Escolha um tom válido.');
  return json(await transaction(next=>{
   const currentBand=next.bands.find(b=>b.id===band.id),current=currentBand.state.songs.find(s=>s.id===id);
   if(!current)fail(404,'Música indisponível.');
   const previous=current.target||current.versions[current.version].key||'';
   if(data.expectedTone!==undefined&&data.expectedTone!==previous)fail(409,'O tom foi alterado por outra pessoa. Atualize a música antes de escolher novamente.');
   if(current.target!==data.tone)recordRecovery(currentBand,'songs',id,chartSnapshot(current),'Antes de alterar o tom');
   current.target=data.tone;currentBand.revision++;return {tone:current.target};
  }));
 }
 if(method==='GET'&&song)return json({id:song.id,title:song.title,artist:song.artist,capo:song.capo||0,version:song.version,revision:revision(song),versions:Object.fromEntries(Object.entries(song.versions).map(([id,v])=>[id,{key:v.key,chart:plain(v.pre)}]))});
 if(method!=='POST'&&method!=='PATCH')fail(405,'Método inválido.');
 const data=await body();
 if(!['main','simple'].includes(data.version)||typeof data.chart!=='string'||!data.chart.trim()||data.chart.length>680000||typeof data.title!=='string'||!data.title.trim()||typeof data.artist!=='string')fail(400,'Preencha o título e a cifra.');
 if(method==='POST'&&id||method==='PATCH'&&!song)fail(404,'Música indisponível.');
 const result=await transaction(next=>{
  const currentBand=next.bands.find(b=>b.id===band.id),current=method==='PATCH'?currentBand.state.songs.find(s=>s.id===id):null;
  if(method==='PATCH'&&(!current||data.revision!==revision(current)))fail(409,'Esta música foi alterada em outra aba. Reabra a edição para carregar a versão atual.');
  if(!current&&currentBand.state.songs.length>=1000)fail(409,'Limite de músicas atingido.');
  const edited=current?structuredClone(current):{id:randomUUID(),title:'',artist:'',tag:'',path:'',version:data.version,target:'',versions:{}};
  Object.assign(edited,{title:data.title.trim(),artist:data.artist.trim(),capo:data.capo,target:current?current.target:soundingSongKey(data.key,data.capo)});
  edited.versions[data.version]={...edited.versions[data.version],key:data.key,pre:encodeChart(data.chart)};
  if(!current||edited.title!==current.title||edited.artist!==current.artist)assertUniqueSong(currentBand.state.songs,edited);
  try{validate({format:3,songs:[edited],plans:[],people:[]})}catch(e){fail(400,e.message)}
  if(current){if(JSON.stringify(chartSnapshot(current))!==JSON.stringify(chartSnapshot(edited)))recordRecovery(currentBand,'songs',id,chartSnapshot(current),'Antes de editar a cifra');currentBand.state.songs[currentBand.state.songs.findIndex(s=>s.id===id)]=edited;}
  else currentBand.state.songs.push(edited);
  currentBand.revision++;return {id:edited.id};
 });return json(result,method==='POST'?201:200);
}
