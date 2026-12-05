import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('studio-blocks.js',import.meta.url),'utf8');
const {packStageTrack,stageWindow,startStageBlocks}=new Function(code+';return {packStageTrack,stageWindow,startStageBlocks}')();
function buffer(channels,length,sampleRate){
 const data=Array.from({length:channels},()=>new Float32Array(length));
 return {numberOfChannels:channels,length,sampleRate,duration:length/sampleRate,getChannelData:i=>data[i]};
}
test('blocos preservam os canais, a continuidade e o fim parcial em 44,1 kHz',async()=>{
 const source=buffer(2,44100*8+7,44100);
 for(let i=0;i<source.length;i++){
  source.getChannelData(0)[i]=Math.sin(i*.9);
  source.getChannelData(1)[i]=Math.cos(i*1.8);
 }
 const packed=await packStageTrack(source,()=>true),track={buffer:packed};
 const clock={createBuffer:buffer};
 for(let index=0;index<5;index++){
  const decoded=await stageWindow(clock,track,index);
  for(let c=0;c<2;c++)for(let i=0;i<decoded.length;i+=43){
   assert.ok(Math.abs(decoded.getChannelData(c)[i]-source.getChannelData(c)[index*88200+i])<.00002);
  }
 }
 assert.equal(packed.cache.size,3);assert.equal((await stageWindow(clock,track,4)).length,7);
});
test('todas as faixas agendam o próximo bloco no mesmo instante',async()=>{
 const source=buffer(1,32000,8000),packed=await packStageTrack(source,()=>true),starts=[];
 const ctx={currentTime:0,createBuffer:buffer,createBufferSource:()=>({connect(){},disconnect(){},stop(){},start(...args){starts.push(args)}})};
 const mixer={tracks:[{buffer:packed},{buffer:packed}],duration:4,context:ctx};
 const handles=startStageBlocks(mixer,.15,1.5,null);
 try{
  for(let i=0;i<150&&starts.length<4;i++)await new Promise(ok=>setTimeout(ok,10));
  assert.deepEqual(starts.slice(0,4),[[.15,1.5,.5],[.15,1.5,.5],[.65,0,2],[.65,0,2]]);
 }finally{handles[0].stop()}
});
