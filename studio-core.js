// All sources are scheduled against one AudioContext clock.
class StudioMixer {
 constructor(context){this.context=context;this.master=context.createGain();this.master.connect(context.destination);this.tracks=[];this.sources=[];this.offset=0;this.started=0;this.playing=false;this.rate=1;this.loop=null;this.duration=0;this.operation=0;this.closed=false;this.onend=()=>{}}
 testChannel(side,onend){
  if(side!==-1&&side!==1)throw Error('Escolha esquerda ou direita.');
  const ctx=this.context,tone=ctx.createOscillator(),level=ctx.createGain(),pan=ctx.createStereoPanner(),now=ctx.currentTime;
  tone.frequency.value=side<0?440:660;pan.pan.value=side;
  level.gain.setValueAtTime(0,now);level.gain.linearRampToValueAtTime(.09,now+.025);
  level.gain.setValueAtTime(.09,now+.52);level.gain.linearRampToValueAtTime(0,now+.56);
  tone.connect(level);level.connect(pan);pan.connect(this.master);
  tone.onended=()=>{tone.disconnect();level.disconnect();pan.disconnect();onend?.()};
  tone.start(now);tone.stop(now+.57);
  return ()=>{tone.stop()};
 }
 setSplitOutput(enabled){
  if(enabled && this.context.destination.maxChannelCount===1)throw Error('Esta saída tem apenas um canal. Conecte uma saída estéreo.');
  if(enabled && !this.outputMerger){
   const merger=this.context.createChannelMerger(2);
   const mono=()=>{const bus=this.context.createGain();bus.channelCount=1;bus.channelCountMode='explicit';return bus};
   this.bandBus=mono();this.cueBus=mono();
   this.bandBus.connect(merger,0,0);this.bandBus.connect(merger,0,1);this.cueBus.connect(merger,0,1);
   merger.connect(this.master);this.outputMerger=merger;
  }
  this.splitOutput=enabled;
  for(const track of this.tracks)this.routeTrack(track);
  if(this.clickGain){this.clickGain.disconnect();this.clickGain.connect(enabled?this.cueBus:this.master)}
 }
 routeTrack(track){
  track.gain.disconnect();
  track.gain.connect(this.splitOutput?(track.monitorOnly?this.cueBus:this.bandBus):track.pan);
 }
 position(){
  if(this.pendingJump&&this.context.currentTime>=this.pendingJump.when){
   const jump=this.pendingJump;this.started=jump.when;this.offset=jump.offset;this.loop=jump.loop;
   this.sources=jump.sources;this.pendingJump=null;
  }
  const raw=this.playing?Math.max(this.offset,this.offset+(this.context.currentTime-this.started)*this.rate):this.offset;return this.loop&&raw>=this.loop.end?this.loop.start+(raw-this.loop.start)%(this.loop.end-this.loop.start):Math.min(this.duration,raw)}
 add(id,buffer,settings={}){
  const gain=this.context.createGain(),pan=this.context.createStereoPanner();gain.connect(pan);pan.connect(this.master);
  this.tracks.push({id,buffer,original:buffer,gain,pan,volume:settings.volume??.8,mute:false,solo:false});this.duration=Math.max(this.duration,buffer.duration);this.mix();
 }
 setEdits(id,edits){const track=this.tracks.find(t=>t.id===id);if(!track)return;this.pause();track.buffer=renderAudioEdits(this.context,track.original,edits);track.padded=null;track.pitchBuffer=null;track.pitchSource=null;this.duration=Math.max(0,...this.tracks.map(t=>t.buffer.duration));this.offset=Math.min(this.offset,this.duration);if(this.loop&&this.loop.end>this.duration)this.loop=null}
 async setMetronome(config){const next=studioGrid(config),was=this.playing;this.pause();this.metronome=next;this.clickBuffer=null;if(!this.clickGain){this.clickGain=this.context.createGain();this.clickGain.connect(this.splitOutput?this.cueBus:this.master)}this.clickGain.gain.value=next.volume;if(was)await this.play()}
 mix(){const solo=this.tracks.some(t=>t.solo&&!t.unavailable);for(const t of this.tracks)t.gain.gain.value=t.mute||t.unavailable||(solo&&!t.solo)?0:t.volume}
 pause(){this.operation++;if(this.playing)this.offset=this.position();this.playing=false;const pending=this.pendingJump;this.pendingJump=null;for(const source of [...this.sources,...(pending?.sources||[])]){source.onended=null;try{source.stop()}catch{}}this.sources=[];clearTimeout(this.endTimer)}
 async play(){if(!this.tracks.length||this.closed)return;const operation=this.operation;await this.context.resume();if(this.closed||operation!==this.operation)return;this.pause();if(this.offset>=this.duration)this.offset=0;let click=null;if(this.metronome?.enabled){const signature=JSON.stringify([this.duration,this.metronome.bpm,this.metronome.beats,this.metronome.offset,this.metronome.pulses]);if(this.clickSignature!==signature||!this.clickBuffer){this.clickBuffer=studioClickBuffer(this.context,this.duration,this.metronome);this.clickSignature=signature}click={buffer:this.clickBuffer,gain:this.clickGain}}
  this.started=this.context.currentTime+.04;this.playing=true;
  this.sources=this.startSources(this.started,this.offset,this.loop,click);
  this.scheduleEnd(this.started,this.offset,this.loop);
 }
 scheduleEnd(when,offset,loop){
  clearTimeout(this.endTimer);
  if(loop)return;
  const end=when+(this.duration-offset)/this.rate;
  const checkEnd=()=>{
   if(!this.playing||this.closed)return;
   const remaining=end-this.context.currentTime;
   if(remaining>.005){this.endTimer=setTimeout(checkEnd,remaining*1000+10);return}
   this.pause();this.offset=this.duration;this.onend();
  };
  this.endTimer=setTimeout(checkEnd,Math.max(0,end-this.context.currentTime)*1000+10);
 }
 startSources(when,offset,loop,click){
  const sources=[],playback=this.tracks.map(t=>({...t,buffer:this.independent?studioPreparedBuffer(t,this.rate,this.semitones||0):t.buffer}));
  for(const t of [...playback,...(click?[click]:[])]){let buffer=t.buffer;if(loop&&buffer.duration<loop.end){if(!t.padded||t.padded.duration<loop.end){t.padded=this.context.createBuffer(buffer.numberOfChannels,Math.ceil(loop.end*buffer.sampleRate),buffer.sampleRate);for(let channel=0;channel<buffer.numberOfChannels;channel++)t.padded.copyToChannel(buffer.getChannelData(channel),channel)}buffer=t.padded}if(offset>=buffer.duration)continue;const source=this.context.createBufferSource();source.buffer=buffer;source.playbackRate.value=this.rate;source.connect(t.gain);if(loop){source.loop=true;source.loopStart=loop.start;source.loopEnd=loop.end}source.start(when,offset);sources.push(source)}
  return sources;
 }
 queueSection(section,bar,origin,repeat=false,atEnd=null){
  if(!this.playing||!Number.isFinite(bar)||bar<=0)return false;
  const position=this.position(),limit=this.loop?.end??this.duration;
  const boundary=Math.min(limit,atEnd??(origin+Math.ceil((position+.035*this.rate-origin)/bar)*bar));
  const when=Math.max(this.context.currentTime+.005,Math.max(this.context.currentTime,this.started)+(boundary-position)/this.rate);
  // Once scheduled, keep the downbeat immutable until the jump or a transport stop.
  if(this.pendingJump)return false;
  const loop=repeat?section:null;
  const click=this.metronome?.enabled&&this.clickBuffer?{buffer:this.clickBuffer,gain:this.clickGain}:null;
  const sources=this.startSources(when,section.start,loop,click);
  for(const source of this.sources)source.stop(when);
  this.pendingJump={when,offset:section.start,loop,sources,name:section.name};
  this.scheduleEnd(when,section.start,loop);return true;
 }
 async seek(seconds){const was=this.playing;this.pause();this.offset=Math.max(0,Math.min(this.duration,seconds));if(was)await this.play()}
 async setLoop(range){if(range&&(!Number.isFinite(range.start)||!Number.isFinite(range.end)||range.start<0||range.end<=range.start||range.end>this.duration+.01))throw Error('Escolha um intervalo dentro da duração do áudio.');const was=this.playing;this.pause();this.loop=range;if(range)this.offset=range.start;if(was)await this.play()}
 async setRate(rate){const was=this.playing;this.pause();this.rate=rate;if(was)await this.play()}
 displayPosition(){const p=this.position();return this.loop&&p>=this.loop.end?this.loop.start+(p-this.loop.start)%(this.loop.end-this.loop.start):p}
 close(){this.closed=true;this.pause();for(const t of this.tracks){t.gain.disconnect();t.pan.disconnect()}this.clickGain?.disconnect();this.clickBuffer=null;this.master.disconnect();return this.context.close()}
}
function studioAudible(tracks){const solo=tracks.some(t=>t.solo&&!t.unavailable);return tracks.filter(t=>!t.mute&&!t.unavailable&&(!solo||t.solo)).map(t=>t.id)}
function studioSections(text,duration){
 const sections=text.split('\n').filter(x=>x.trim()).map(line=>{const match=/^\s*(\d+(?:\.\d+)?)\s*;\s*(\d+(?:\.\d+)?)\s*;\s*([^;]{1,100})(?:;([\s\S]*))?$/.exec(line);if(!match)throw Error('Use: início;fim;nome;letra (tempos em segundos).');const start=Number(match[1]),end=Number(match[2]);if(end<=start||end>duration+.1)throw Error('Confira os tempos de cada parte e a duração do áudio.');return {start,end,name:match[3].trim(),text:(match[4]||'').trim()}}).sort((a,b)=>a.start-b.start);
 if(sections.length>100||sections.some((s,i)=>i&&s.start<sections[i-1].end))throw Error('As partes devem estar em sequência e sem sobreposição.');return sections;
}
