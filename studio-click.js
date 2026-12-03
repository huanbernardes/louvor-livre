function studioGrid(config={}){
 const bpm=config.bpm??120,beats=config.beats??4,offset=config.offset??0,volume=config.volume??.3;
 if(!Number.isInteger(bpm)||bpm<1||bpm>400||!Number.isInteger(beats)||beats<1||beats>12||!Number.isFinite(offset)||offset<0||offset>3600||!Number.isFinite(volume)||volume<0||volume>1)throw Error('Confira BPM (1 a 400), batidas (1 a 12), início e volume do click.');
 return {bpm,beats,offset,volume,enabled:Boolean(config.enabled)};
}
function studioClickBuffer(context,duration,config){
 const grid=studioGrid(config),sampleRate=8000;
 if(!Number.isFinite(duration)||duration<=0||duration>3600.01)throw Error('O click precisa de um áudio com até uma hora.');
 const buffer=context.createBuffer(1,Math.max(1,Math.ceil(duration*sampleRate)),sampleRate),data=buffer.getChannelData(0),step=60/grid.bpm;
 for(let beat=0;grid.offset+beat*step<duration;beat++){
  const at=Math.round((grid.offset+beat*step)*sampleRate),accent=beat%grid.beats===0,frequency=accent?1400:1000;
  for(let i=0;i<Math.min(240,data.length-at);i++)data[at+i]+=.6*Math.sin(2*Math.PI*frequency*i/sampleRate)*Math.exp(-i/40);
 }
 return buffer;
}
