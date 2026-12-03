// Runs only in a worker (and in DSP tests). Input/output retain the source frame count.
function studioPitchKernel({channels,sampleRate,pitch},progress=()=>{}){
 const length=channels[0]?.length;
 if(!length||channels.length>2||channels.some(c=>c.length!==length)||!Number.isFinite(sampleRate)||sampleRate<8000||!Number.isFinite(pitch)||pitch<.25||pitch>4)throw Error('Formato ou ajuste de áudio inválido. Use faixas mono ou estéreo.');
 const engine=new StudioDSP.SoundTouch({sampleRate,sampleBufferType:'circular'});engine.pitch=pitch;
 const block=4096,input=new Float32Array(block*2),output=new Float32Array(block*2),result=channels.map(()=>new Float32Array(length));
 let written=0,lastProgress=-1;
 // Feed silence at EOF to drain the stretch windows; never loop the source or trim its tail early.
 for(let position=0;written<length;position+=block){
  if(position>length+sampleRate*3)throw Error('O processamento não conseguiu concluir esta faixa.');
  input.fill(0);for(let i=0;i<Math.min(block,length-position);i++){const left=channels[0][position+i],right=channels[1]?.[position+i]??left;if(!Number.isFinite(left)||!Number.isFinite(right))throw Error('A faixa contém amostras inválidas.');input[i*2]=left;input[i*2+1]=right}
  engine.inputBuffer.putSamples(input,0,block);engine.process();
  while(engine.outputBuffer.frameCount&&written<length){
   const count=engine.outputBuffer.extract(output,0,Math.min(block,length-written),true);
   for(let i=0;i<count;i++){if(!Number.isFinite(output[i*2])||!Number.isFinite(output[i*2+1]))throw Error('O processamento gerou amostras inválidas.');result[0][written+i]=output[i*2];if(result[1])result[1][written+i]=output[i*2+1]}
   written+=count;
  }
  const percent=Math.min(100,Math.floor(written/length*100));if(percent>=lastProgress+5){lastProgress=percent;progress(percent)}
 }
 return result;
}
function studioTransformConfig({rate=1,semitones=0}={}){
 if(!Number.isFinite(rate)||rate<.5||rate>1.5||!Number.isInteger(semitones)||semitones< -6||semitones>6)throw Error('Use velocidade de 0,5× a 1,5× e tom de −6 a +6 semitons.');
 return {rate,semitones};
}
function studioPitchRatio(track,rate,semitones){return Math.pow(2,(track.pitchLocked?0:semitones)/12)/rate}
function studioPreparedBuffer(track,rate,semitones){
 const ratio=studioPitchRatio(track,rate,semitones);if(Math.abs(ratio-1)<1e-8)return track.buffer;
 if(track.pitchSource===track.buffer&&Math.abs((track.pitchRatio||0)-ratio)<1e-8)return track.pitchBuffer;
 throw Error('Prepare o tom e a velocidade novamente antes de tocar.');
}
function studioProcessPitch(context,buffer,pitch,{signal,progress=()=>{}}={}){
 if(signal?.aborted)return Promise.reject(new DOMException('Processamento cancelado.','AbortError'));
 if(typeof Worker==='undefined')return Promise.reject(Error('Este navegador não oferece processamento de áudio em segundo plano. Use um navegador atualizado.'));
 const workerSource=studioDSPSource+'\n'+studioPitchKernel.toString()+`\nonmessage=e=>{try{const channels=studioPitchKernel(e.data,value=>postMessage({progress:value}));postMessage({channels},channels.map(c=>c.buffer))}catch(error){postMessage({error:error.message})}};`;
 return new Promise((resolve,reject)=>{
  let worker,url,timer,settled=false;const finish=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',cancel);worker?.terminate();if(url)URL.revokeObjectURL(url);error?reject(error):resolve(value)};
  const cancel=()=>finish(new DOMException('Processamento cancelado.','AbortError'));
  try{
   url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}));worker=new Worker(url);
   signal?.addEventListener('abort',cancel,{once:true});timer=setTimeout(()=>finish(Error('A faixa demorou demais para processar. Tente um áudio menor.')),120000);
   worker.onerror=()=>finish(Error('Não foi possível iniciar o processamento de áudio neste navegador.'));
   worker.onmessage=e=>{
    if(settled)return;if(e.data.error){finish(Error(e.data.error));return}if(e.data.progress!==undefined){progress(e.data.progress);return}
    try{if(signal?.aborted){cancel();return}const output=context.createBuffer(buffer.numberOfChannels,buffer.length,buffer.sampleRate);e.data.channels.forEach((data,ch)=>output.copyToChannel(data,ch));finish(null,output)}catch(error){finish(error)}
   };
   const channels=Array.from({length:buffer.numberOfChannels},(_,ch)=>new Float32Array(buffer.getChannelData(ch)));worker.postMessage({channels,sampleRate:buffer.sampleRate,pitch},channels.map(c=>c.buffer));
  }catch(error){finish(error)}
 });
}
async function studioPrepareTracks(context,tracks,config,options={}){
 const {rate,semitones}=studioTransformConfig(config),needed=tracks.filter(t=>{try{studioPreparedBuffer(t,rate,semitones);return false}catch{return true}});
 const bytes=needed.reduce((sum,t)=>sum+t.buffer.length*t.buffer.numberOfChannels*4,0);
 if(bytes>256*1024*1024)throw Error('Este conjunto exige mais de 256 MB adicionais para mudar tom/velocidade. Use faixas menores para este processamento.');
 const prepared=[];
 for(const [index,track] of needed.entries()){
  if(options.signal?.aborted)throw new DOMException('Processamento cancelado.','AbortError');
  const ratio=studioPitchRatio(track,rate,semitones),buffer=await (options.process||studioProcessPitch)(context,track.buffer,ratio,{signal:options.signal,progress:value=>options.progress?.(Math.round((index+value/100)/needed.length*100),track.id)});
  prepared.push({track,buffer,ratio});
 }
 if(options.signal?.aborted)throw new DOMException('Processamento cancelado.','AbortError');
 // Publish all caches together, so cancellation/failure cannot leave half the band in a new key.
 for(const {track,buffer,ratio} of prepared){track.pitchBuffer=buffer;track.pitchSource=track.buffer;track.pitchRatio=ratio;track.padded=null}
 return tracks.map(track=>studioPreparedBuffer(track,rate,semitones));
}
async function studioApplyTransform(mixer,config,options={}){
 const next=studioTransformConfig(config),playing=mixer.playing;mixer.pause();
 await studioPrepareTracks(mixer.context,mixer.tracks,next,options);
 if(mixer.closed||options.signal?.aborted)throw new DOMException('Processamento cancelado.','AbortError');
 mixer.rate=next.rate;mixer.semitones=next.semitones;mixer.independent=true;
 if(playing)await mixer.play();
}
