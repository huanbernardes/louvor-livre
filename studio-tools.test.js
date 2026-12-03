import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {validate} from './dist/server/validate.js';
const source=(await Promise.all(['audio-edit.js','studio-click.js','studio-core.js','studio-export.js','community.js'].map(file=>readFile(new URL(file,import.meta.url),'utf8')))).join('\n');
function audioBuffer(channels,length,sampleRate){const data=Array.from({length:channels},()=>new Float32Array(length));return {numberOfChannels:channels,length,sampleRate,duration:length/sampleRate,getChannelData:c=>data[c]};}
function harness(){const env=vm.createContext({Blob,structuredClone,setTimeout,clearTimeout});vm.runInContext(source,env);return {env,run:code=>vm.runInContext(code,env)}}
function mixerFixture(){const {env,run}=harness();const buffers=[],sources=[],nodes=[];
 const context={currentTime:0,destination:{},resume:async()=>{},close:async()=>{},createBuffer:audioBuffer,
  createGain(){const node={gain:{value:1},connect(){},disconnect(){this.disconnected=true}};nodes.push(node);return node},
  createStereoPanner(){return {pan:{value:0},connect(){},disconnect(){}}},
  createBufferSource(){const source={playbackRate:{value:1},connect(){},start(...args){this.args=args},stop(){this.stopped=true}};sources.push(source);return source}};
 env.context=context;const mixer=run('new StudioMixer(context)');for(const id of ['a','b']){const buffer=audioBuffer(1,80000,8000);buffers.push(buffer);mixer.add(id,buffer)}
 return {env,run,mixer,context,buffers,sources,nodes};
}
test('click tem silêncio antes da entrada, batidas no BPM e acento no compasso',()=>{
 const {env,run}=harness();env.context={createBuffer:audioBuffer};const buffer=run('studioClickBuffer(context,3,{bpm:120,beats:3,offset:.25})'),data=buffer.getChannelData(0);
 assert.ok(data.slice(0,2000).every(x=>x===0));for(const at of [2000,6000,10000,14000,18000,22000])assert.ok(data.slice(at,at+240).some(x=>Math.abs(x)>.1));
 assert.deepEqual(data.slice(2000,2240),data.slice(14000,14240));assert.notDeepEqual(data.slice(2000,2240),data.slice(6000,6240));
 assert.equal(run('snapAudioTime(.9,120,true,.25)'),.75);assert.equal(run('snapAudioTime(.9,120,false,.25)'),.9);
});
test('grade rejeita valores inválidos e backup preserva os ajustes novos',()=>{
 const {env,run}=harness();for(const patch of [{bpm:0},{bpm:Infinity},{bpm:401},{bpm:100.5},{beats:0},{beats:13},{offset:-1},{offset:NaN},{volume:2}]){env.patch=patch;assert.throws(()=>run('studioGrid(patch)'))}
 const state={format:3,songs:[{id:'s',title:'Teste',artist:'',tag:'',path:'',version:'main',target:'C',bpm:120,versions:{main:{key:'C',pre:'<b>C</b>'}},studio:{sections:[],grid:{beats:3,offset:.25}}}],plans:[],people:[]};assert.equal(validate(state),state);state.songs[0].studio.grid.beats=0;assert.throws(()=>validate(state));
});
test('click usa o mesmo início, velocidade, salto e loop das faixas e para ao pausar',async()=>{
 const {mixer,context,sources}=mixerFixture();await mixer.setMetronome({enabled:true,bpm:120,beats:4,offset:.25,volume:.3});await mixer.setLoop({start:2,end:4});await mixer.setRate(.75);await mixer.play();
 assert.equal(mixer.sources.length,3);const click=mixer.sources[2];for(const source of mixer.sources){assert.deepEqual(source.args,click.args);assert.equal(source.loopStart,2);assert.equal(source.loopEnd,4);assert.equal(source.playbackRate.value,.75)}
 assert.equal(click.buffer.sampleRate,8000);context.currentTime=2.04;mixer.pause();assert.ok(sources.every(s=>s.stopped));assert.equal(mixer.playing,false);
 await mixer.seek(5);await mixer.setLoop(null);await mixer.play();assert.equal(mixer.sources[2].args[1],5);await mixer.setMetronome({enabled:false});assert.equal(mixer.sources.length,2);await mixer.close();assert.ok(sources.every(s=>s.stopped));
});
test('plano do WAV respeita solo, mudo e recortes e rejeita intervalos silenciosos ou excessivos',()=>{
 const {mixer,env,run}=mixerFixture();env.mixer=mixer;mixer.tracks[1].solo=true;mixer.tracks[1].pan.pan.value=-.5;mixer.tracks[1].volume=.6;mixer.rate=.5;
 const plan=run('studioExportPlan(mixer,{start:2,end:5})');assert.equal(plan.length,264600);assert.equal(plan.tracks.length,1);assert.equal(plan.tracks[0].pan,-.5);assert.equal(plan.tracks[0].volume,.6);
 mixer.tracks[1].mute=true;assert.throws(()=>run('studioExportPlan(mixer)'));mixer.tracks[1].mute=false;
 for(const options of [{start:-1},{end:11},{start:4,end:3},{rate:NaN},{rate:2}]){env.options=options;assert.throws(()=>run('studioExportPlan(mixer,options)'))}
 mixer.duration=601;assert.throws(()=>run('studioExportPlan(mixer,{rate:1})'));
});
test('renderização agenda uma passagem, exporta estéreo e protege os picos sem modificar as faixas',async()=>{
 const {mixer,env,run}=mixerFixture();env.mixer=mixer;const scheduled=[],gains=[],pans=[];
 class OfflineContext{constructor(channels,length,sampleRate){assert.equal(channels,2);assert.equal(length,176400);assert.equal(sampleRate,44100);this.destination={}}
  createGain(){const node={gain:{value:1},connect(){}};gains.push(node);return node}
  createStereoPanner(){const node={pan:{value:0},connect(){}};pans.push(node);return node}
  createBufferSource(){const node={playbackRate:{value:1},connect(){},start(...args){scheduled.push({args,rate:this.playbackRate.value,loop:this.loop})}};return node}
  async startRendering(){const buffer=audioBuffer(2,2,44100);buffer.getChannelData(0).set([2,.5]);buffer.getChannelData(1).set([-2,0]);return buffer}
 }
 env.OfflineContext=OfflineContext;mixer.tracks[1].mute=true;mixer.tracks[0].pan.pan.value=.5;mixer.master.gain.value=.8;const original=mixer.tracks[0].buffer;
 const result=await run('studioRenderMix(mixer,{start:2,end:4,rate:.5},OfflineContext)');assert.equal(result.scale,.49);assert.equal(result.peak,2);assert.deepEqual(scheduled[0].args,[0,2,2]);assert.equal(scheduled[0].rate,.5);assert.equal(scheduled[0].loop,undefined);assert.equal(pans[0].pan.value,.5);assert.equal(gains[0].gain.value,.8);assert.equal(mixer.tracks[0].buffer,original);
 const wav=new DataView(await result.blob.arrayBuffer());assert.equal(wav.getUint16(22,true),2);assert.equal(wav.getInt16(44,true),32111);assert.equal(wav.getInt16(46,true),-32112);
 const raw=await run('studioRenderMix(mixer,{start:2,end:4,rate:.5,protect:false},OfflineContext)');assert.equal(raw.scale,1);
 await assert.rejects(run('studioRenderMix(mixer,{},null)'),/navegador/);
});
