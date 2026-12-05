// Unreferenced blobs are released when the studio closes. Keep decoded playback
// windows small even when a set of long stereo stems is several GB as PCM.
const stageBlockSeconds=2;
async function packStageTrack(buffer,active){
 const rate=buffer.sampleRate,channels=buffer.numberOfChannels,blocks=[];
 for(let start=0;start<buffer.length;start+=stageBlockSeconds*rate){
  if(!active())throw new DOMException('Preparação cancelada.','AbortError');
  const length=Math.min(stageBlockSeconds*rate,buffer.length-start),planes=[];
  for(let ch=0;ch<channels;ch++){
   const data=buffer.getChannelData(ch),pcm=new Int16Array(length);
   let previous=0;const left=ch===1?buffer.getChannelData(0):null;
   for(let i=0;i<length;i++){
    let value=Math.round(Math.max(-1,Math.min(1,data[start+i]))*32767);
    if(left)value-=Math.round(Math.max(-1,Math.min(1,left[start+i]))*32767);
    pcm[i]=value-previous;previous=value;
   }
   planes.push(pcm);
  }
  const raw=new Blob(planes);
  blocks.push(await new Response(raw.stream().pipeThrough(new CompressionStream('deflate'))).blob());
 }
 return {sampleRate:rate,duration:buffer.duration,channels,blocks,cache:new Map()};
}
function stageWindow(context,track,index){
 const data=track.buffer,blob=data.blocks[index];
 if(!blob)return Promise.resolve(null);
 if(!data.cache.has(index)){
  const promise=new Response(blob.stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer().then(bytes=>{
   const pcm=new Int16Array(bytes),length=pcm.length/data.channels;
   const buffer=context.createBuffer(data.channels,length,data.sampleRate);
   for(let ch=0;ch<data.channels;ch++){
    const plane=buffer.getChannelData(ch);
    let previous=0;const left=ch===1?buffer.getChannelData(0):null;
    for(let i=0;i<length;i++){
     previous=(previous+pcm[ch*length+i])<<16>>16;
     const value=left?(previous+Math.round(left[i]*32767))<<16>>16:previous;
     plane[i]=value/32767;
    }
   }
   return buffer;
  });
  data.cache.set(index,promise);
  while(data.cache.size>3)data.cache.delete(data.cache.keys().next().value);
 }
 return data.cache.get(index);
}
function startStageBlocks(mixer,when,offset,loop){
 const ctx=mixer.context,nodes=new Set();let stopAt=Infinity,timer,at=when,pos=offset;
 function stop(time=ctx.currentTime){
  stopAt=Math.min(stopAt,time);
  for(const node of nodes)if(node.stopTime>stopAt){node.stopTime=stopAt;node.stop(stopAt)}
  if(at>=stopAt)clearTimeout(timer);
 }
 async function pump(){
  try{
   while(at<stopAt&&!mixer.closed&&at<ctx.currentTime+2.5){
    const limit=loop?.end??mixer.duration;
    if(pos>=limit-.000001){if(!loop)return;pos=loop.start}
    const index=Math.floor(pos/stageBlockSeconds),inside=pos-index*stageBlockSeconds;
    const span=Math.min(stageBlockSeconds-inside,limit-pos);
    if(span<=0)return;
    const buffers=await Promise.all(mixer.tracks.map(t=>stageWindow(ctx,t,index)));
    if(at>=stopAt||mixer.closed)return;
    if(at<ctx.currentTime-.005)throw Error('A leitura do áudio atrasou. O palco foi pausado para manter as faixas juntas.');
    buffers.forEach((buffer,i)=>{
     if(!buffer||inside>=buffer.duration)return;
     const node=ctx.createBufferSource();node.buffer=buffer;node.connect(mixer.tracks[i].gain);
     const length=Math.min(span,buffer.duration-inside,stopAt-at);
     node.stopTime=at+length;nodes.add(node);
     node.onended=()=>{nodes.delete(node);node.disconnect()};
     node.start(at,inside,length);
    });
    at+=span;pos=Math.min(limit,(index+1)*stageBlockSeconds);
   }
   if(at<stopAt&&!mixer.closed)timer=setTimeout(pump,100);
  }catch(e){if(!mixer.closed&&ctx.currentTime<stopAt){mixer.pause();mixer.onerror?.(e)}}
 }
 void pump();
 return [{stop}];
}
