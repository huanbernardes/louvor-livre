// Render the same gain -> stereo pan -> master graph used during rehearsal.
function studioExportPlan(mixer,options={}){
 const start=options.start??0,end=options.end??mixer.duration,rate=options.rate??mixer.rate,sampleRate=44100;
 if(![start,end,rate,mixer.duration].every(Number.isFinite)||start<0||end>mixer.duration+.001||end<=start||rate<.5||rate>1.5)throw Error('Escolha um intervalo válido dentro da música.');
 const duration=(end-start)/rate;
 if(duration>600)throw Error('Exporte até dez minutos por vez. Escolha uma parte ou um intervalo menor.');
 const audible=new Set(studioAudible(mixer.tracks)),tracks=mixer.tracks.filter(t=>audible.has(t.id)&&t.volume>0&&t.buffer.duration>start);
 if(!tracks.length||mixer.master.gain.value<=0)throw Error('O mix está sem faixas audíveis. Confira mudo, solo e volumes.');
 return {start,end,rate,sampleRate,length:Math.max(1,Math.ceil(duration*sampleRate)),tracks:tracks.map(t=>({buffer:t.buffer,volume:t.volume,pan:t.pan.pan.value,id:t.id,pitchLocked:t.pitchLocked,pitchBuffer:t.pitchBuffer,pitchSource:t.pitchSource,pitchRatio:t.pitchRatio})),master:mixer.master.gain.value,click:options.click&&mixer.metronome?.enabled?{...mixer.metronome}:null};
}
async function studioRenderMix(mixer,options={},OfflineContext=globalThis.OfflineAudioContext){
 const plan=studioExportPlan(mixer,options);
 if(!OfflineContext)throw Error('Este navegador não oferece exportação de áudio. Tente uma versão atual do Chrome, Edge ou Firefox.');
 const context=new OfflineContext(2,plan.length,plan.sampleRate),master=context.createGain();master.gain.value=plan.master;master.connect(context.destination);
 const tracks=[...plan.tracks];
 if(options.independent){const buffers=await studioPrepareTracks(context,tracks,{rate:plan.rate,semitones:options.semitones??0},{signal:options.signal,progress:options.progress});tracks.forEach((track,index)=>track.buffer=buffers[index]);}
 if(plan.click)tracks.push({buffer:studioClickBuffer(context,plan.end,plan.click),volume:plan.click.volume,pan:0});
 for(const track of tracks){const source=context.createBufferSource(),gain=context.createGain(),pan=context.createStereoPanner();source.buffer=track.buffer;source.playbackRate.value=plan.rate;gain.gain.value=track.volume;pan.pan.value=track.pan;source.connect(gain);gain.connect(pan);pan.connect(master);source.start(0,plan.start,plan.end-plan.start)}
 const buffer=await context.startRendering();if(options.signal?.aborted)throw new DOMException('Exportação cancelada.','AbortError');let peak=0;
 for(let channel=0;channel<buffer.numberOfChannels;channel++){
  const data=buffer.getChannelData(channel);for(let i=0;i<data.length;i++){if(!Number.isFinite(data[i]))throw Error('O áudio gerado contém valores inválidos.');peak=Math.max(peak,Math.abs(data[i]));}
 }
 const scale=options.protect!==false&&peak>.98?.98/peak:1;
 return {blob:studioWav(buffer,scale),duration:buffer.duration,peak,scale};
}
