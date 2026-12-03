import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const bundle=await readFile(new URL('./vendor/soundtouch.bundle.js',import.meta.url),'utf8');
const dsp=new Function(bundle+';return StudioDSP;')();
const source=await readFile(new URL('./studio-pitch.js',import.meta.url),'utf8');
const {studioPitchKernel,studioTransformConfig,studioPitchRatio,studioPreparedBuffer,studioPrepareTracks,studioApplyTransform}=new Function('StudioDSP',source+';return {studioPitchKernel,studioTransformConfig,studioPitchRatio,studioPreparedBuffer,studioPrepareTracks,studioApplyTransform};')(dsp);
function buffer(length=44100*3,channels=1,sampleRate=44100){const data=Array.from({length:channels},()=>new Float32Array(length));return {length,numberOfChannels:channels,sampleRate,duration:length/sampleRate,getChannelData:ch=>data[ch]}}
function tone(channels=1){const b=buffer(undefined,channels);for(let i=0;i<b.length;i++){b.getChannelData(0)[i]=.4*Math.sin(2*Math.PI*440*i/b.sampleRate);if(channels===2)b.getChannelData(1)[i]=-b.getChannelData(0)[i]}return b}
function frequency(data,sampleRate=44100){let count=0;for(let i=sampleRate+1;i<sampleRate*2;i++)if(data[i-1]<=0&&data[i]>0)count++;return count}
test('DSP muda ±6 semitons, conserva duração e mantém a cauda de áudio',()=>{
 const b=tone();for(const semitones of [-6,3,6]){const pitch=2**(semitones/12),output=studioPitchKernel({channels:[b.getChannelData(0)],sampleRate:b.sampleRate,pitch})[0];assert.equal(output.length,b.length);assert.ok(Math.abs(frequency(output)-440*pitch)<2);assert.ok(output.slice(-4410).some(x=>Math.abs(x)>.1))}
 assert.ok(Math.abs(frequency(b.getChannelData(0))-440)<=1);
});
test('compensação de afinação permite velocidade diferente com o mesmo tom final',()=>{
 const b=tone();for(const rate of [.5,.75,1.5]){const pitch=studioPitchRatio({},rate,0),output=studioPitchKernel({channels:[b.getChannelData(0)],sampleRate:b.sampleRate,pitch})[0];assert.ok(Math.abs(frequency(output)*rate-440)<2)}
 assert.equal(studioPitchRatio({pitchLocked:true},1,6),1);assert.equal(studioPitchRatio({pitchLocked:true},.5,6),2);
});
test('estéreo conserva polaridade entre canais e silêncio inicial/final não vira loop',()=>{
 const b=tone(2);for(let ch=0;ch<2;ch++){b.getChannelData(ch).fill(0,0,22050);b.getChannelData(ch).fill(0,b.length-22050)}
 const output=studioPitchKernel({channels:[b.getChannelData(0),b.getChannelData(1)],sampleRate:44100,pitch:1.2});
 assert.ok(output[0].slice(0,15000).every(x=>Math.abs(x)<1e-5));assert.ok(output[0].slice(-10000).every(x=>Math.abs(x)<1e-5));
 for(let i=0;i<output[0].length;i++)assert.ok(Math.abs(output[0][i]+output[1][i])<1e-6);
});
test('ajustes inválidos não pausam nem modificam o mixer',async()=>{
 let paused=false;const mixer={pause(){paused=true}};
 for(const config of [{rate:NaN},{rate:.1},{semitones:7},{semitones:1.5}])await assert.rejects(studioApplyTransform(mixer,config));assert.equal(paused,false);
 assert.deepEqual(studioTransformConfig({}),{rate:1,semitones:0});
});
test('falha ou cancelamento de uma faixa não publica buffers parciais nem muda o tom',async()=>{
 const tracks=[{id:'a',buffer:buffer(100)},{id:'b',buffer:buffer(100)}],old=buffer(100);tracks[0].pitchBuffer=old;let count=0;
 const mixer={tracks,rate:1,semitones:0,context:{},pause(){},closed:false};
 await assert.rejects(studioApplyTransform(mixer,{rate:1,semitones:2},{process:async()=>{if(++count===2)throw Error('falha');return buffer(100)}}),/falha/);
 assert.equal(tracks[0].pitchBuffer,old);assert.equal(mixer.semitones,0);
 const controller=new AbortController();await assert.rejects(studioPrepareTracks({},tracks,{rate:1,semitones:2},{signal:controller.signal,process:async()=>{controller.abort();return buffer(100)}}),{name:'AbortError'});assert.equal(tracks[0].pitchBuffer,old);
});
test('cache depende do arranjo e do ajuste; click/guia podem preservar o tom',async()=>{
 const a={id:'a',buffer:buffer(100)},b={id:'b',buffer:buffer(100),pitchLocked:true};let processed=0;
 const process=async()=>{processed++;return buffer(100)},mixer={tracks:[a,b],context:{},rate:1,semitones:0,playing:false,pause(){}};
 await studioApplyTransform(mixer,{rate:1,semitones:3},{process});assert.equal(processed,1);assert.equal(mixer.semitones,3);assert.equal(mixer.independent,true);assert.equal(studioPreparedBuffer(b,1,3),b.buffer);
 await studioPrepareTracks({},[a,b],{rate:1,semitones:3},{process});assert.equal(processed,1);
 a.buffer=buffer(100);assert.throws(()=>studioPreparedBuffer(a,1,3),/Prepare/);await studioPrepareTracks({},[a,b],{rate:1,semitones:3},{process});assert.equal(processed,2);
});
test('limite de memória falha antes de copiar ou processar áudio',async()=>{
 let called=false;const tracks=[{buffer:{length:40_000_000,numberOfChannels:2}}];await assert.rejects(studioPrepareTracks({},tracks,{rate:1,semitones:1},{process:async()=>{called=true}}),/256 MB/);assert.equal(called,false);
});
