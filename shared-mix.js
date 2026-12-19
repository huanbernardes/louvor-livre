import {recordRecovery,mixSnapshot} from './recovery-history.js';
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
export async function saveSharedMix({database,transaction,bandId,songId,data}){
 if(!Number.isInteger(data.expectedRevision)||data.expectedRevision<0)fail(400,'Revisão de mixagem inválida.');
 if(data.output!==undefined){
  if(!['stereo','split'].includes(data.output)||data.trackId!==undefined)fail(400,'Saída de áudio inválida.');
 }else{
  const mix=data.mix;
  if(typeof data.trackId!=='string'||!mix||typeof mix!=='object'||Array.isArray(mix)||Object.keys(mix).some(k=>!['volume','mute','solo','monitorOnly','pan'].includes(k))||!Number.isFinite(mix.volume)||mix.volume<0||mix.volume>1.5||!Number.isFinite(mix.pan)||mix.pan< -1||mix.pan>1||['mute','solo','monitorOnly'].some(k=>typeof mix[k]!=='boolean'))fail(400,'Configuração da faixa inválida.');
 }
 return transaction(next=>{
  const band=next.bands.find(b=>b.id===bandId),song=band?.state.songs.find(s=>s.id===songId);
  if(!song)fail(404,'Música indisponível.');
  if(data.output!==undefined){
   song.studio||={sections:[]};
   if((song.studio.outputRevision||0)!==data.expectedRevision)fail(409,'A saída foi alterada por outra pessoa. Reabra o estúdio.');
   if((song.studio.mixOutput||'stereo')!==data.output)recordRecovery(band,'mixes',songId,mixSnapshot(next,band,song),'Antes de alterar a saída L/R');
   song.studio.mixOutput=data.output;song.studio.outputRevision=(song.studio.outputRevision||0)+1;band.revision++;
   return {revision:song.studio.outputRevision,output:data.output};
  }
  const track=next.media.find(m=>m.id===data.trackId&&m.bandId===bandId&&m.songId===songId&&!m.pending&&m.approved&&m.purpose!=='guide-sample');
  if(!track)fail(404,'Faixa indisponível.');
  if((track.mixRevision||0)!==data.expectedRevision)fail(409,'Esta faixa foi alterada por outra pessoa. Reabra o estúdio antes de salvar.');
  const snapshot=mixSnapshot(next,band,song),previous=snapshot.tracks.find(t=>t.id===track.id)?.mix;
  if(previous&&Object.entries(previous).some(([key,value])=>data.mix[key]!==value))recordRecovery(band,'mixes',songId,snapshot,'Antes de ajustar '+(track.name||'uma faixa'));
  track.sharedMix={...data.mix};track.mixRevision=(track.mixRevision||0)+1;
  return {revision:track.mixRevision,mix:track.sharedMix};
 });
}
