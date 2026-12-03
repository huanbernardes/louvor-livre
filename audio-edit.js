// Edits describe the arrangement; uploaded audio is never overwritten.
function audioClipId(){return globalThis.crypto?.randomUUID?.()||'clip-'+Math.random().toString(36).slice(2)}
function originalAudioEdits(duration){return {clips:[{id:'original',start:0,offset:0,duration,gain:1}]}}
function validateAudioEdits(edits,sourceDuration=3600){
 if(!edits||!Array.isArray(edits.clips)||edits.clips.length>64)throw Error('Use no máximo 64 trechos por faixa.');
 const ids=new Set();
 for(const clip of edits.clips){
  if(!clip||typeof clip.id!=='string'||!/^[\w-]{1,100}$/.test(clip.id)||ids.has(clip.id)||!['start','offset','duration','gain'].every(key=>Number.isFinite(clip[key]))||clip.start<0||clip.offset<0||clip.duration<=0||clip.start+clip.duration>3600.01||clip.offset+clip.duration>sourceDuration+.01||clip.gain<0||clip.gain>2)throw Error('Confira posição, início, duração e volume dos trechos.');
  ids.add(clip.id);
 }
 return edits;
}
function snapAudioTime(seconds,bpm,enabled,offset=0){const beat=60/(Number(bpm)||120);return Math.max(0,enabled?offset+Math.round((seconds-offset)/beat)*beat:seconds)}
function splitAudioClip(edits,id,time){
 const next=structuredClone(edits),index=next.clips.findIndex(c=>c.id===id),clip=next.clips[index];
 if(!clip||time<=clip.start+.02||time>=clip.start+clip.duration-.02)throw Error('Escolha um ponto dentro do trecho para cortar.');
 const length=time-clip.start;next.clips.splice(index,1,{...clip,duration:length},{...clip,id:audioClipId(),start:time,offset:clip.offset+length,duration:clip.duration-length});return validateAudioEdits(next);
}
function trimAudioEdits(edits,start,end){
 if(end-start<.02)throw Error('Arraste sobre o intervalo que deseja manter.');
 const clips=edits.clips.flatMap(clip=>{const from=Math.max(clip.start,start),to=Math.min(clip.start+clip.duration,end);return to>from?[{...clip,start:from,offset:clip.offset+from-clip.start,duration:to-from}]:[]});
 if(!clips.length)throw Error('O intervalo escolhido não contém áudio.');return validateAudioEdits({clips});
}
function renderAudioEdits(context,original,edits){
 validateAudioEdits(edits,original.duration);const duration=Math.max(0,...edits.clips.map(c=>c.start+c.duration)),result=context.createBuffer(original.numberOfChannels,Math.max(1,Math.ceil(duration*original.sampleRate)),original.sampleRate);
 for(let channel=0;channel<original.numberOfChannels;channel++){
  const source=original.getChannelData(channel),output=result.getChannelData(channel);
  for(const clip of edits.clips){const from=Math.round(clip.offset*original.sampleRate),at=Math.round(clip.start*original.sampleRate),length=Math.min(Math.round(clip.duration*original.sampleRate),source.length-from,output.length-at);for(let i=0;i<length;i++)output[at+i]+=source[from+i]*clip.gain}
 }
 return result;
}
