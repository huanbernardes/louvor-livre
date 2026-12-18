import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('./studio-core.js',import.meta.url),'utf8');
function fixture(){const timers=new Map(),context={currentTime:0,destination:{},resume:async()=>{},close:async()=>{},createGain:()=>({gain:{value:1},connect(){},disconnect(){}}),createStereoPanner:()=>({pan:{value:0},connect(){},disconnect(){}}),createBufferSource:()=>({playbackRate:{value:1},connect(){},start(...args){this.args=args},stop(){this.stopped=true}})};const env=vm.createContext({setTimeout:fn=>{timers.set(fn,fn);return fn},clearTimeout:key=>timers.delete(key)});vm.runInContext(source,env);env.context=context;const mixer=vm.runInContext('new StudioMixer(context)',env);return {mixer,context,env,timers}}
test('faixas usam o mesmo relógio e preservam posição ao pausar e retomar',async()=>{const {mixer,context}=fixture();mixer.add('a',{duration:30});mixer.add('b',{duration:30});await mixer.play();assert.deepEqual(mixer.sources[0].args,mixer.sources[1].args);context.currentTime=7.04;mixer.pause();assert.equal(mixer.offset,7);await mixer.play();assert.equal(mixer.sources[0].args[1],7);await mixer.close()});
test('solo e mudo têm precedência e não deixam outra faixa vazar',()=>{const {mixer}=fixture();mixer.add('a',{duration:10});mixer.add('b',{duration:10});mixer.tracks[0].solo=true;mixer.mix();assert.equal(mixer.tracks[1].gain.gain.value,0);mixer.tracks[0].mute=true;mixer.mix();assert.equal(mixer.tracks[0].gain.gain.value,0)});
test('loop preserva a posição após várias voltas e troca de velocidade',async()=>{const {mixer,context}=fixture();mixer.add('a',{duration:60});await mixer.setLoop({start:10,end:20});await mixer.play();context.currentTime=35.04;assert.equal(mixer.position(),15);mixer.pause();assert.equal(mixer.offset,15);await mixer.setRate(.5);await mixer.play();assert.equal(mixer.sources[0].loopStart,10);assert.equal(mixer.sources[0].loopEnd,20);assert.equal(mixer.sources[0].playbackRate.value,.5);await mixer.close()});
test('fechar durante retomada não cria fontes de áudio tardias',async()=>{const {mixer,context}=fixture();mixer.add('a',{duration:10});let resume;context.resume=()=>new Promise(resolve=>resume=resolve);const pending=mixer.play();await mixer.close();resume();await pending;assert.equal(mixer.sources.length,0);assert.equal(mixer.playing,false)});
test('faixa curta recebe silêncio antes de entrar no mesmo loop das outras',async()=>{const {mixer,context}=fixture();context.createBuffer=(channels,length,sampleRate)=>({duration:length/sampleRate,copied:false,copyToChannel(){this.copied=true}});mixer.add('curta',{duration:5,numberOfChannels:1,sampleRate:48000,getChannelData:()=>Float32Array.of(1)});mixer.add('longa',{duration:30});await mixer.setLoop({start:10,end:20});await mixer.play();assert.equal(mixer.sources.length,2);assert.equal(mixer.sources[0].buffer.duration,20);assert.equal(mixer.sources[0].buffer.copied,true);assert.equal(mixer.sources[0].loopStart,mixer.sources[1].loopStart);await mixer.close()});
test('partes rejeitam sobreposição, valores inválidos e fim fora do áudio',()=>{const {env}=fixture();for(const text of ['20;10;Fim','0;90;Fora','0;20;Verso\n10;30;Refrão','abc']){env.text=text;assert.throws(()=>vm.runInContext('studioSections(text,60)',env))}env.text='0;15;Introdução\n15;40;Verso;Letra';const parsed=vm.runInContext('studioSections(text,60)',env);assert.equal(parsed.length,2);assert.equal(parsed[1].text,'Letra')});
test('loop fora do áudio não interrompe um intervalo válido',async()=>{const {mixer}=fixture();mixer.add('a',{duration:30});await mixer.setLoop({start:5,end:10});await assert.rejects(mixer.setLoop({start:25,end:40}));assert.equal(mixer.loop.start,5);assert.equal(mixer.loop.end,10);await mixer.close()});
test('duas saídas preservam o click no retorno e restauram o pan no estéreo',()=>{
 const {mixer,context}=fixture();
 const wire=()=>({gain:{value:1},edges:[],connect(...edge){this.edges.push(edge)},disconnect(){this.edges=[]}});
 context.createGain=wire;context.createChannelMerger=wire;
 mixer.add('piano',{duration:3});mixer.add('guia',{duration:3});
 const [piano,guide]=mixer.tracks;guide.monitorOnly=true;
 mixer.setSplitOutput(true);
 assert.deepEqual(piano.gain.edges,[[mixer.bandBus]]);
 assert.deepEqual(guide.gain.edges,[[mixer.cueBus]]);
 assert.deepEqual(mixer.bandBus.edges.map(edge=>edge[2]),[1]);
 assert.deepEqual(mixer.cueBus.edges.map(edge=>edge[2]),[0]);
 assert.equal(mixer.cueBus.channelCount,1);
 mixer.clickGain=wire();mixer.setSplitOutput(true);assert.deepEqual(mixer.clickGain.edges,[[mixer.cueBus]]);
 mixer.setSplitOutput(false);
 assert.deepEqual(guide.gain.edges,[[guide.pan]]);assert.deepEqual(piano.gain.edges,[[piano.pan]]);
 context.destination.maxChannelCount=1;
 assert.throws(()=>mixer.setSplitOutput(true),/estéreo/);
});
test('salto muda todas as fontes no mesmo compasso e só atualiza a parte no instante agendado',async()=>{
 const {mixer,context}=fixture();
 mixer.add('baixo',{duration:30});mixer.add('click',{duration:30});
 await mixer.play();context.currentTime=.54;
 assert.equal(mixer.queueSection({start:12,end:16,name:'Refrão'},2,0,true),true);
 const jump=mixer.pendingJump;
 assert.equal(jump.when,2.04);
 for(const source of jump.sources){assert.deepEqual([...source.args],[2.04,12]);assert.equal(source.loop,true)}
 assert.equal(mixer.queueSection({start:6,end:8,name:'Verso'},2,0),false);
 assert.equal(mixer.position(),.5);context.currentTime=2.54;
 assert.equal(mixer.position(),12.5);assert.equal(mixer.loop.start,12);
 context.currentTime=6.54;assert.equal(mixer.position(),12.5);
 assert.equal(mixer.queueSection({start:16,name:'Seguir'},1,0,false,16),true);
 context.currentTime=10.54;assert.equal(mixer.position(),16.5);assert.equal(mixer.loop,null);
});
test('pausar antes da virada cancela tanto as fontes atuais quanto as agendadas',async()=>{
 const {mixer,context}=fixture();mixer.add('voz',{duration:30});await mixer.play();context.currentTime=1;
 mixer.queueSection({start:8,end:12,name:'Verso'},2,0);
 const pending=mixer.pendingJump.sources;mixer.pause();
 assert.ok(pending.every(s=>s.stopped));assert.equal(mixer.pendingJump,null);assert.equal(mixer.playing,false);
});
