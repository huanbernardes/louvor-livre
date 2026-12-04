function studioGrid(config={}){
 const bpm=config.bpm??120,beats=config.beats??4,offset=config.offset??0,volume=config.volume??.3;
 if(!Number.isInteger(bpm)||bpm<1||bpm>400||!Number.isInteger(beats)||beats<1||beats>12||!Number.isFinite(offset)||offset<0||offset>3600||!Number.isFinite(volume)||volume<0||volume>1)throw Error('Confira BPM (1 a 400), batidas (1 a 12), início e volume do click.');
 if(config.pulses)validateStudioPulses(config.pulses);return {bpm,beats,offset,volume,enabled:Boolean(config.enabled),...(config.pulses?{pulses:config.pulses,source:config.source,revision:config.revision}:{}),stale:Boolean(config.stale)};
}
function studioClickBuffer(context,duration,config){
 const grid=studioGrid(config),sampleRate=8000;
 if(!Number.isFinite(duration)||duration<=0||duration>3600.01)throw Error('O click precisa de um áudio com até uma hora.');
 const buffer=context.createBuffer(1,Math.max(1,Math.ceil(duration*sampleRate)),sampleRate),data=buffer.getChannelData(0),step=60/grid.bpm;
 const times=grid.pulses||Array.from({length:Math.max(0,Math.ceil((duration-grid.offset)/step))},(_,i)=>grid.offset+i*step);
 for(let beat=0;beat<times.length;beat++){
  if(times[beat]>=duration)break;const at=Math.round(times[beat]*sampleRate),accent=beat%grid.beats===0,frequency=accent?1400:1000;
  for(let i=0;i<Math.min(240,data.length-at);i++)data[at+i]+=.6*Math.sin(2*Math.PI*frequency*i/sampleRate)*Math.exp(-i/40);
 }
 return buffer;
}
