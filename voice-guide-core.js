function validateVoiceGuide(guide){
 const id=value=>typeof value==='string'&&/^[\w-]{1,100}$/.test(value);
 if(!guide||!Array.isArray(guide.cues)||guide.cues.length>500||typeof guide.signature!=='string'||guide.signature.length>100||!id(guide.renderId))throw Error('Guia de voz inválida.');
 const ids=new Set();for(const cue of guide.cues){
  if(!cue||!id(cue.id)||ids.has(cue.id)||!id(cue.assetId)||typeof cue.label!=='string'||!cue.label.trim()||cue.label.length>100||!['at','offset','duration','gain'].every(k=>Number.isFinite(cue[k]))||cue.at<0||cue.offset<0||cue.duration<=0||cue.duration>30||cue.offset+cue.duration>30.01||cue.at+cue.duration>600.01||cue.gain<0||cue.gain>2)throw Error('Confira o tempo, a amostra e o volume de cada aviso (guia até dez minutos).');ids.add(cue.id);
 }
 return guide;
}
function voiceGuideSignature(song,records=[]){
 const text=JSON.stringify([song.studio?.sections||[],song.studio?.grid||null,records.filter(r=>!r.purpose).map(r=>[r.id,r.editRevision||0]).sort((a,b)=>a[0].localeCompare(b[0]))]);let hash=2166136261;for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);return 'vg1-'+(hash>>>0).toString(16);
}
function voiceGuideState(song,records){
 const guide=song.studio?.guide;if(!guide)return {valid:false,message:'Configure os avisos e a contagem da música.'};
 const grid=song.studio?.grid,source=grid?.source?records.find(r=>r.id===grid.source):null;
 if(guide.signature!==voiceGuideSignature(song,records)||(grid?.source&&(!source||(source.editRevision||0)!==grid.revision)))return {valid:false,message:'As partes, a grade ou o arranjo mudaram. Revise e gere a guia novamente.'};
 if(guide.cues.some(c=>!records.some(r=>r.id===c.assetId&&r.purpose==='guide-sample')))return {valid:false,message:'Faltam amostras de voz da guia. Restaure-as ou escolha outras e gere novamente.'};
 if(!records.some(r=>r.id===guide.renderId&&r.purpose==='guide-render'))return {valid:false,message:'A faixa da guia não está disponível. Gere novamente ou atualize o download offline.'};
 return {valid:true,message:guide.cues.length+' aviso(s) · guia alinhada à música. Use M/S e volume na faixa Voz guia.'};
}
function voiceGuideMedia(records,song){return records.filter(r=>r.purpose!=='guide-render'||r.id===song?.studio?.guide?.renderId)}
function voiceGuideCountTimes(entry,count,grid){
 if(!Number.isFinite(entry)||entry<0||!Number.isInteger(count)||count<1||count>12)throw Error('Informe uma entrada e uma contagem válidas.');
 let times;
 if(grid.pulses){const index=studioPulseIndex(grid.pulses,entry+.03);if(index<0||Math.abs(grid.pulses[index]-entry)>.03||index<count)throw Error('A entrada precisa coincidir com uma batida da grade e ter espaço para a contagem antes dela.');times=grid.pulses.slice(index-count,index)}
 else{const beat=60/grid.bpm,index=Math.round((entry-grid.offset)/beat),anchor=grid.offset+index*beat;if(Math.abs(anchor-entry)>.03)throw Error('Ajuste a entrada para uma batida da grade.');times=Array.from({length:count},(_,i)=>anchor-(count-i)*beat)}
 if(times[0]<-.0001)throw Error('Falta espaço antes da entrada. Use o silêncio inicial das faixas ou escolha uma entrada posterior; a música não será deslocada automaticamente.');
 return times.map(t=>Math.max(0,Number(t.toFixed(4))));
}
function voiceGuideMono(context,buffer){
 if(buffer.duration>30||buffer.numberOfChannels>2)throw Error('Use amostras mono/estéreo com até 30 segundos.');const rate=24000,result=context.createBuffer(1,Math.max(1,Math.ceil(buffer.duration*rate)),rate),out=result.getChannelData(0),channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
 for(let i=0;i<out.length;i++){const position=i*buffer.sampleRate/rate,at=Math.floor(position),fraction=position-at;let value=0;for(const data of channels)value+=((data[at]??0)*(1-fraction)+(data[Math.min(at+1,data.length-1)]??0)*fraction)/channels.length;if(!Number.isFinite(value))throw Error('A amostra contém áudio inválido.');out[i]=value}return result;
}
function renderVoiceGuide(context,guide,assets,duration){
 validateVoiceGuide(guide);if(!guide.cues.length)throw Error('Adicione pelo menos um aviso.');const ordered=[...guide.cues].sort((a,b)=>a.at-b.at),end=Math.max(...ordered.map(c=>c.at+c.duration));
 if(!Number.isFinite(duration)||duration<=0||end>duration+.01)throw Error('Os avisos precisam ficar dentro da duração da música.');
 for(let i=0;i<ordered.length;i++){const cue=ordered[i],asset=assets.get(cue.assetId);if(!asset||asset.sampleRate!==24000||asset.numberOfChannels!==1||cue.offset+cue.duration>asset.duration+.001)throw Error('A amostra de “'+cue.label+'” está ausente ou o recorte ultrapassa o áudio.');if(i&&cue.at<ordered[i-1].at+ordered[i-1].duration-.001)throw Error('Os avisos “'+ordered[i-1].label+'” e “'+cue.label+'” se sobrepõem. Encurte os recortes ou ajuste os tempos.');}
 const rate=24000,result=context.createBuffer(1,Math.max(1,Math.ceil(end*rate)),rate),out=result.getChannelData(0);
 for(const cue of ordered){const asset=assets.get(cue.assetId),data=asset.getChannelData(0),at=Math.round(cue.at*rate),from=Math.round(cue.offset*rate),length=Math.min(Math.round(cue.duration*rate),out.length-at,data.length-from),fade=Math.min(48,Math.floor(length/2));for(let i=0;i<length;i++)out[at+i]=data[from+i]*cue.gain*Math.min(1,i/Math.max(1,fade),(length-1-i)/Math.max(1,fade))}
 let peak=0;for(const sample of out)peak=Math.max(peak,Math.abs(sample));if(peak>.98)for(let i=0;i<out.length;i++)out[i]*=.98/peak;return result;
}
