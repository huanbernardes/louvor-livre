// Lightweight playback for large packages. Audio remains compressed on disk; seek/loop may have a short gap.
class StudioMediaMixer extends StudioMixer{
 constructor(context){super(context);this.streaming=true;this.transporting=false;this.syncTimer=null}
 async addMedia(id,blob,{signal}={}){
  if(this.closed||signal?.aborted)throw new DOMException('Carregamento cancelado.','AbortError');
  const audio=new Audio(),url=URL.createObjectURL(blob);audio.preload='metadata';audio.src=url;audio.preservesPitch=true;
  try{await new Promise((resolve,reject)=>{const timer=setTimeout(()=>end(Error('Não foi possível ler este áudio.')),20000),abort=()=>end(new DOMException('Carregamento cancelado.','AbortError')),end=error=>{clearTimeout(timer);audio.onloadedmetadata=null;audio.onerror=null;signal?.removeEventListener('abort',abort);error?reject(error):resolve()};audio.onloadedmetadata=()=>end();audio.onerror=()=>end(Error('Formato de áudio não reconhecido.'));signal?.addEventListener('abort',abort,{once:true});audio.load()});
   if(this.closed||signal?.aborted)throw new DOMException('Carregamento cancelado.','AbortError');if(!Number.isFinite(audio.duration)||audio.duration<=0||audio.duration>3600)throw Error('Use áudios com até uma hora.');
   const gain=this.context.createGain(),pan=this.context.createStereoPanner(),node=this.context.createMediaElementSource(audio);node.connect(gain);gain.connect(pan);pan.connect(this.master);const track={id,audio,url,node,buffer:{duration:audio.duration},original:{duration:audio.duration},gain,pan,volume:.8,mute:false,solo:false};this.tracks.push(track);audio.onerror=()=>{this.pause();this.onerror?.(Error('Uma faixa falhou. A reprodução foi pausada. Reabra o estúdio.'))};this.duration=Math.max(this.duration,audio.duration);this.mix();return track;
  }catch(error){audio.removeAttribute('src');audio.load();URL.revokeObjectURL(url);throw error}
 }
 async prepareClock(records,active,progress){
  if(this.synchronized)return;
  this.pause();
  const seconds=this.tracks.reduce((n,t)=>n+t.buffer.duration,0);
  const mobile=typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches;
  const smallDevice=navigator.deviceMemory?navigator.deviceMemory<=4:mobile;
  const budget=(smallDevice?480:1600)*1024*1024;
  const sampleRate=44100,blocked=seconds*sampleRate*8>budget;
  const buffers=[];
  for(const t of this.tracks){
   if(!active())throw new DOMException('Preparação cancelada.','AbortError');
   progress(buffers.length+1,this.tracks.length);
   const bytes=await records.find(r=>r.id===t.id).loadedBlob.arrayBuffer();
   const decoder=new OfflineAudioContext(2,1,sampleRate);
   const decoded=await decoder.decodeAudioData(bytes);
   buffers.push(blocked?await packStageTrack(decoded,active):decoded);

  }
  if(!active())throw new DOMException('Preparação cancelada.','AbortError');
  this.tracks.forEach((t,i)=>{t.buffer=buffers[i]});
  this.blocked=blocked;this.rate=1;this.independent=false;this.synchronized=true;
 }
 startSources(when,offset,loop,click){
  return this.blocked?startStageBlocks(this,when,offset,loop):super.startSources(when,offset,loop,click);
 }
 position(){if(this.synchronized)return super.position();const leader=this.tracks.reduce((a,t)=>!a||t.audio.duration>a.audio.duration?t:a,null);return Math.max(0,Math.min(this.duration,this.playing?(leader?.audio.currentTime??this.offset):this.offset))}
 pause(){if(this.synchronized)return super.pause();this.operation++;if(this.playing)this.offset=this.position();this.playing=false;this.transporting=false;for(const t of this.tracks)t.audio.pause();clearInterval(this.syncTimer);this.syncTimer=null}
 async play(){
  if(this.synchronized){
   if(this.blocked){
    const operation=this.operation,index=Math.floor((this.offset>=this.duration?0:this.offset)/stageBlockSeconds);
    await Promise.all(this.tracks.map(t=>stageWindow(this.context,t,index)));
    if(operation!==this.operation||this.closed)return;
   }
   return super.play();
  }
  if(this.closed||this.playing||!this.tracks.length||this.transporting)return;this.transporting=true;const operation=++this.operation;
  try{await this.context.resume();if(this.closed||operation!==this.operation)return;if(this.offset>=this.duration)this.offset=0;for(const t of this.tracks){t.audio.playbackRate=this.rate;t.audio.currentTime=Math.min(this.offset,t.audio.duration)}await Promise.all(this.tracks.filter(t=>this.offset<t.audio.duration).map(t=>t.audio.play()));if(this.closed||operation!==this.operation)return;this.playing=true;
   this.syncTimer=setInterval(()=>{if(!this.playing)return;const position=this.position();if(this.loop&&position>=this.loop.end){this.seek(this.loop.start).catch(()=>this.pause());return}if(position>=this.duration-.03){this.pause();this.offset=this.duration;this.onend();return}for(const t of this.tracks)if(position<t.audio.duration&&!t.audio.paused&&Math.abs(t.audio.currentTime-position)>.06)t.audio.currentTime=position},100);
  }catch(error){if(operation!==this.operation)return;this.pause();throw Error('Não foi possível iniciar todas as faixas. Toque novamente. '+error.message)}finally{if(operation===this.operation)this.transporting=false}
 }
 async seek(seconds){if(this.synchronized)return super.seek(seconds);const was=this.playing;this.pause();this.offset=Math.max(0,Math.min(this.duration,seconds));for(const t of this.tracks)t.audio.currentTime=Math.min(this.offset,t.audio.duration);if(was)await this.play()}
 async setRate(rate){if(this.synchronized&&rate!==1)throw Error('O palco usa a velocidade original.');if(!Number.isFinite(rate)||rate<.5||rate>1.5)throw Error('Velocidade inválida.');this.rate=rate;for(const t of this.tracks)t.audio.playbackRate=rate}
 async setMetronome(config){if(config.enabled)throw Error('Use a faixa de click do pacote neste modo.');this.metronome=studioGrid(config)}
 setEdits(){throw Error('A edição de trechos não está disponível na reprodução leve.')}
 close(){this.pause();this.closed=true;for(const t of this.tracks){t.audio.onerror=null;t.audio.removeAttribute('src');t.audio.load();t.node.disconnect();t.gain.disconnect();t.pan.disconnect();URL.revokeObjectURL(t.url)}this.master.disconnect();return this.context.close()}
}
