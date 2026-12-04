import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=(await Promise.all(['studio-core.js','studio-media.js'].map(f=>readFile(new URL(f,import.meta.url),'utf8')))).join('\n');
function fixture(){
 const intervals=new Set(),revoked=[];class Audio {duration=30;currentTime=0;paused=true;load(){if(this.src)queueMicrotask(()=>this.onloadedmetadata?.())}play(){this.paused=false;return Promise.resolve()}pause(){this.paused=true}removeAttribute(){this.src=''} }
 const context={destination:{},resume:async()=>{},close:async()=>{},createGain:()=>({gain:{value:1},connect(){},disconnect(){}}),createStereoPanner:()=>({pan:{value:0},connect(){},disconnect(){}}),createMediaElementSource:()=>({connect(){},disconnect(){}}),decodeAudioData(){throw Error('Não decodificar o pacote completo')}};
 const Type=new Function('Audio','URL','setInterval','clearInterval',source+';return StudioMediaMixer;')(Audio,{createObjectURL:()=>String(Math.random()),revokeObjectURL:url=>revoked.push(url)},fn=>{intervals.add(fn);return fn},fn=>intervals.delete(fn));return {mixer:new Type(context),context,intervals,revoked};
}
test('pacotes grandes usam mídia comprimida, relógio da faixa longa e controles de mix',async()=>{
 const {mixer,intervals,revoked}=fixture();const short=await mixer.addMedia('short',new Blob(['a'])),long=await mixer.addMedia('long',new Blob(['b']));short.audio.duration=3;long.audio.duration=30;await mixer.play();short.audio.currentTime=3;long.audio.currentTime=8;assert.equal(mixer.position(),8);long.solo=true;mixer.mix();assert.equal(short.gain.gain.value,0);await mixer.setRate(.75);assert.equal(long.audio.playbackRate,.75);assert.equal(long.audio.preservesPitch,true);mixer.pause();assert.equal(mixer.offset,8);assert.ok(mixer.tracks.every(t=>t.audio.paused));assert.equal(intervals.size,0);await mixer.close();assert.equal(revoked.length,2);
});
test('falha de uma faixa pausa todas, e fechar durante retomada impede reprodução tardia',async()=>{
 const {mixer,context}=fixture();await mixer.addMedia('a',new Blob(['a']));await mixer.addMedia('b',new Blob(['b']));mixer.tracks[1].audio.play=async()=>{throw Error('offline')};await assert.rejects(mixer.play(),/todas as faixas/);assert.ok(mixer.tracks.every(t=>t.audio.paused));assert.equal(mixer.transporting,false);
 let resume;context.resume=()=>new Promise(resolve=>resume=resolve);const pending=mixer.play();await mixer.close();resume();await pending;assert.equal(mixer.playing,false);assert.ok(mixer.tracks.every(t=>t.audio.paused));
});
test('sincronização corrige desvio e loop volta ao mesmo intervalo',async()=>{
 const {mixer,intervals}=fixture();const a=await mixer.addMedia('a',new Blob(['a'])),b=await mixer.addMedia('b',new Blob(['b']));await mixer.play();a.audio.currentTime=10;b.audio.currentTime=10.2;[...intervals][0]();assert.equal(b.audio.currentTime,10);await mixer.setLoop({start:2,end:4});a.audio.currentTime=4.1;b.audio.currentTime=4.1;[...intervals][0]();await new Promise(r=>setImmediate(r));assert.equal(mixer.loop.start,2);assert.equal(mixer.playing,true);assert.equal(a.audio.currentTime,2);assert.equal(b.audio.currentTime,2);await mixer.close();
});
test('resultado atrasado de uma reprodução cancelada não pausa a reprodução seguinte',async()=>{
 const {mixer}=fixture();const track=await mixer.addMedia('a',new Blob(['a']));let reject;track.audio.play=()=>new Promise((resolve,fail)=>reject=fail);const old=mixer.play();await new Promise(r=>setImmediate(r));mixer.pause();track.audio.play=async()=>{track.audio.paused=false};await mixer.play();reject(Error('Interrompido pelo seek'));await old;assert.equal(mixer.playing,true);assert.equal(track.audio.paused,false);await mixer.close();
});
