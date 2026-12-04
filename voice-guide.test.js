import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validate} from './dist/server/validate.js';
const source=(await Promise.all(['voice-guide-core.js','studio-beat-grid.js','audio-edit.js','studio-core.js'].map(f=>readFile(new URL(f,import.meta.url),'utf8')))).join('\n');
const core=new Function('setTimeout','clearTimeout',source+';return {validateVoiceGuide,voiceGuideSignature,voiceGuideState,voiceGuideMedia,voiceGuideCountTimes,voiceGuideMono,renderVoiceGuide,StudioMixer,studioAudible};')(setTimeout,clearTimeout);
function buffer(channels,length,rate){const data=Array.from({length:channels},()=>new Float32Array(length));return {length,numberOfChannels:channels,sampleRate:rate,duration:length/rate,getChannelData:i=>data[i],copyToChannel:(a,ch)=>data[ch].set(a)}}
const cue=(id,at=1)=>({id,label:id,assetId:'a',at,offset:0,duration:.1,gain:1});
const recipe=cues=>({renderId:'render',signature:'vg1-test',cues});
test('contagem usa batidas anteriores em andamento fixo/variável e rejeita espaço insuficiente',()=>{
 assert.deepEqual(core.voiceGuideCountTimes(4,4,{bpm:120,offset:0}),[2,2.5,3,3.5]);assert.deepEqual(core.voiceGuideCountTimes(3.35,4,{pulses:[.25,.75,1.25,1.75,2.15,2.55,2.95,3.35]}),[1.75,2.15,2.55,2.95]);assert.throws(()=>core.voiceGuideCountTimes(0,4,{bpm:120,offset:0}),/Falta espaço/);assert.throws(()=>core.voiceGuideCountTimes(3.1,4,{bpm:120,offset:0}),/batida/);
});
test('renderização posiciona palavras com silêncio, recorte e ganho sem alterar as amostras',()=>{
 const sample=buffer(1,4800,24000);sample.getChannelData(0).fill(.4,1200);const result=core.renderVoiceGuide({createBuffer:buffer},recipe([{...cue('intro',1),offset:.05,gain:.5},cue('verso',2)]),new Map([['a',sample]]),5),data=result.getChannelData(0);
 assert.equal(result.numberOfChannels,1);assert.ok(data.slice(0,24000).every(x=>x===0));assert.ok(Math.abs(data[24000+100]-.2)<1e-6);assert.ok(data.slice(26400,48000).every(x=>x===0));assert.equal(sample.getChannelData(0)[1300],Math.fround(.4));assert.equal(data[24000],0);
});
test('sobreposição, amostra ausente e corte fora do arquivo não geram guia parcial',()=>{
 const sample=buffer(1,4800,24000),context={createBuffer:buffer},assets=new Map([['a',sample]]);assert.throws(()=>core.renderVoiceGuide(context,recipe([cue('a',1),cue('b',1.05)]),assets,5),/sobrepõem/);assert.throws(()=>core.renderVoiceGuide(context,recipe([cue('a')]),new Map(),5),/ausente/);assert.throws(()=>core.renderVoiceGuide(context,recipe([{...cue('a'),offset:.15}]),assets,5),/recorte/);assert.throws(()=>core.renderVoiceGuide(context,recipe([cue('a',6)]),assets,5),/duração/);
});
test('guia fica desatualizada após alterar parte, grade ou arranjo; amostras soltas não entram no mixer',()=>{
 const song={studio:{sections:[{name:'Intro',start:0,end:4}],grid:{beats:4,offset:0}}},records=[{id:'base',editRevision:0},{id:'a',purpose:'guide-sample'},{id:'render',purpose:'guide-render'},{id:'old',purpose:'guide-render'}];song.studio.guide=recipe([cue('Intro')]);song.studio.guide.signature=core.voiceGuideSignature(song,records);assert.equal(core.voiceGuideState(song,records).valid,true);records[0].editRevision++;assert.equal(core.voiceGuideState(song,records).valid,false);records[0].editRevision--;song.studio.sections[0].start=1;assert.equal(core.voiceGuideState(song,records).valid,false);assert.deepEqual(core.voiceGuideMedia(records,song).map(r=>r.id),['base','a','render']);
});
test('guia usa o mesmo relógio, pausa e loop das faixas e stale não vaza no áudio/exportação',async()=>{
 const context={currentTime:0,destination:{},resume:async()=>{},close:async()=>{},createBuffer:buffer,createGain:()=>({gain:{value:1},connect(){},disconnect(){}}),createStereoPanner:()=>({pan:{value:0},connect(){},disconnect(){}}),createBufferSource:()=>({playbackRate:{value:1},connect(){},start(...args){this.args=args},stop(){this.stopped=true}})},mixer=new core.StudioMixer(context);mixer.add('base',buffer(1,240000,24000));mixer.add('guide',buffer(1,96000,24000));await mixer.setLoop({start:1,end:3});await mixer.play();assert.deepEqual(mixer.sources[0].args,mixer.sources[1].args);assert.equal(mixer.sources[1].loopStart,1);context.currentTime=1.04;mixer.pause();assert.ok(mixer.sources.length===0);mixer.tracks[1].unavailable=true;mixer.tracks[1].solo=true;mixer.mix();assert.equal(mixer.tracks[1].gain.gain.value,0);assert.ok(mixer.tracks[0].gain.gain.value>0);assert.deepEqual(core.studioAudible(mixer.tracks),['base']);await mixer.close();
});
test('backup rejeita tempo e IDs inválidos e conserva o roteiro válido',()=>{
 const state={format:3,songs:[{id:'s',title:'Teste',artist:'',tag:'',path:'',version:'main',target:'C',versions:{main:{key:'C',pre:'C'}},studio:{sections:[],guide:recipe([cue('a')])}}],plans:[],people:[]};assert.equal(validate(state),state);state.songs[0].studio.guide.cues[0].at=-1;assert.throws(()=>validate(state));
});
