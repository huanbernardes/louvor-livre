import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const ctx=vm.createContext({document:{createElement:()=>({set innerHTML(s){this.value=s}})}});
for(const file of ['chart.js','guitar-guide.js'])vm.runInContext(readFileSync(new URL(file,import.meta.url),'utf8'),ctx);
function lesson(original,target,capo){
 ctx.song={version:'main',versions:{main:{key:original,pre:'[Solo] <b>C/E</b> <b>Am</b>'}},target,capo};
 return JSON.parse(vm.runInContext('JSON.stringify((d=>({data:d,notes:lessonPhrase(d)}))(guitarInput(song,"Simplificado")))',ctx));
}
test('casas relativas ao capo produzem tônica, terça e tônica no tom soante',()=>{
 const tuning={'Mi aguda (1ª)':4,'Si (2ª)':11,'Sol (3ª)':7};
 for(const [original,target,root,third] of [['C','Bb',10,4],['Am','F#m',6,3],['D','F',5,4]]){
  for(let capo=0;capo<=11;capo++){
   const {notes}=lesson(original,target,capo);
   assert.deepEqual(notes.map(n=>(tuning[n.string]+n.fret+capo)%12),[root,(root+third)%12,root]);
   assert.deepEqual(notes.map(n=>n.name),[target.replace(/m$/,''),({Bb:'D','F#m':'A',F:'A'})[target],target.replace(/m$/,'')]);
  }
 }
});
test('violão preserva sequência e transpõe o baixo da inversão junto com a raiz',()=>{
 assert.deepEqual(lesson('C','D',0).data.structure[0].chords,['D/F#','Bm']);
 assert.deepEqual(lesson('C','D',2).data.structure[0].chords,['C/E','Am']);
});
test('sem tom de origem ou com mudança de modo a aula pede confirmação',()=>{
 for(const [original,target] of [['',''],['','D'],['C','Dm']])assert.deepEqual(lesson(original,target,0).notes,[]);
});

function sectionStatus(){
 const button={disabled:true};
 return {textContent:'',button,parentElement:{querySelector:()=>button}};
}
function audioHarness(){
 const sounds=[],contexts=[],timers=new Map();
 const env=vm.createContext({
   AudioContext:class{
     constructor(){this.state='running';this.currentTime=1;contexts.push(this)}
     createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){}},connect(){},disconnect(){}}}
     createOscillator(){
       const osc={frequency:{},connect(){},start(t){this.on=t},stop(t){this.off=t}};
       sounds.push(osc);return osc;
     }
     async close(){this.closed=true}
   },
   setTimeout(fn,ms){timers.set(fn,ms);return fn},clearTimeout(fn){timers.delete(fn)},
   status:sectionStatus()
 });
 vm.runInContext(readFileSync(new URL('guitar-guide.js',import.meta.url),'utf8'),env);
 return {env,sounds,contexts,timers,run:code=>vm.runInContext(code,env)};
}
test('parada manual pelo teclado devolve o foco à frase da seção somente se Parar tinha foco',async()=>{
 const h=audioHarness();h.env.notes=lesson('C','C',0).notes;
 const stop=h.env.status.button;
 const doc=stop.ownerDocument={activeElement:null};
 const repeat={isConnected:true,focus(){doc.activeElement=this}};
 stop.parentElement={querySelector:selector=>selector==='[data-lesson="play"]'?repeat:null};
 for(const [keyboard,focused] of [[true,true],[true,false],[false,true]]){
   await h.run('hearLesson(notes,0,status,()=>true)');
   doc.activeElement=focused?stop:null;
   h.run('stopLessonSection(status.button,'+keyboard+')');
   assert.equal(stop.disabled,true);
   assert.equal(doc.activeElement===repeat,keyboard&&focused);
 }
 await h.run('hearLesson(notes,0,status,()=>true)');
 doc.activeElement=stop;h.run('stopLessonAudio()');
 assert.notEqual(doc.activeElement,repeat);
});
test('áudio usa oitava da corda, casa e capo, três ataques a 60 BPM e quarto pulso silencioso',async()=>{
 for(const [target,capo,expected] of [['E',0,[64,68,64]],['B',0,[59,63,59]],['Am',2,[57,60,57]]]){
   const h=audioHarness();h.env.notes=lesson(target,target,capo).notes;
   await h.run('hearLesson(notes,'+capo+',status,()=>true)');
   assert.deepEqual(h.sounds.map(o=>Math.round(69+12*Math.log2(o.frequency.value/440))),expected);
   assert.deepEqual(h.sounds.map(o=>o.on),[1.025,2.025,3.025]);
   assert.ok(Math.abs(h.sounds[2].off-4.025)<1e-9);
   const [[end,ms]]=h.timers;assert.equal(Math.round(ms),4025);end();
   assert.equal(h.env.status.button.disabled,true);
   assert.equal(h.contexts[0].closed,true);
 }
});
test('apenas a seção ativa pode parar e seu controle volta ao repouso ao fechar ou falhar',async()=>{
 const h=audioHarness();h.env.notes=lesson('C','C',0).notes;
 const a=h.env.status,b=h.env.other=sectionStatus();
 await h.run('hearLesson(notes,0,status,()=>true)');
 assert.deepEqual([a.button.disabled,b.button.disabled],[false,true]);
 h.run('stopLessonSection(other.button)');assert.equal(h.contexts[0].closed,undefined);
 await h.run('hearLesson(notes,0,other,()=>true)');
 assert.deepEqual([a.button.disabled,b.button.disabled],[true,false]);
 h.run('stopLessonSection(status.button)');assert.equal(h.contexts[1].closed,undefined);
 h.run('stopLessonSection(other.button)');assert.equal(h.contexts[1].closed,true);
 await h.run('hearLesson(notes,0,status,()=>true)');h.run('stopLessonAudio()');
 assert.equal(a.button.disabled,true);
 h.run('AudioContext.prototype.createGain=()=>{throw Error()}');
 await h.run('hearLesson(notes,0,other,()=>true)');
 assert.equal(b.button.disabled,true);assert.match(b.textContent,/indisponível/);
});
test('parar ou substituir cancela inclusive uma retomada pendente',async()=>{
 const h=audioHarness();h.env.notes=lesson('C','C',0).notes;
 h.run('const Base=AudioContext; AudioContext=class extends Base{constructor(){super();this.state="suspended"}resume(){return new Promise(resolve=>globalThis.release=resolve)}}');
 const pending=h.run('hearLesson(notes,0,status,()=>true)');
 h.run('AudioContext=Base');await h.run('hearLesson(notes,0,status,()=>true)');
 h.run('release()');await pending;
 assert.equal(h.contexts[0].closed,true);assert.equal(h.sounds.length,3);
 h.run('stopLessonAudio()');assert.equal(h.contexts[1].closed,true);assert.equal(h.timers.size,0);
});
test('sem tom ou sem API mantém a aula silenciosa',async()=>{
 const h=audioHarness();await h.run('hearLesson([],0,status,()=>true)');assert.equal(h.contexts.length,0);
 h.run('AudioContext=undefined');await h.run('hearLesson([{}],0,status,()=>true)');
 assert.match(h.env.status.textContent,/Áudio indisponível/);assert.equal(h.sounds.length,0);
});
