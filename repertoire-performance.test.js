import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./repertoire-performance.js',import.meta.url),'utf8');
function fixture(){const location={hash:''},records=[{mixQueue:Promise.resolve()}],outputMix={mixQueue:Promise.resolve()},env=vm.createContext({location,sharedStudio:{records,outputMix}});return {...vm.runInContext(source+'\n({repertoirePerformanceSequence,navigateRepertoirePerformance})',env),location,records,outputMix};}
test('performance sequence includes live songs, repeated occurrences, current order, tone and capo',()=>{
 const f=fixture(),plan={id:'culto',items:[{id:'first',songId:'a',audioCount:2,key:'D',capo:2},{id:'live',songId:'b',audioCount:0,key:'G',capo:0},{id:'repeat',songId:'a',audioCount:2,key:'D',capo:2}]},before=structuredClone(plan),sequence=f.repertoirePerformanceSequence(plan,'live');
 assert.equal(sequence.entries.length,3);assert.equal(sequence.previous.id,'first');assert.equal(sequence.next.id,'repeat');assert.equal(sequence.current.key,'G');assert.equal(sequence.next.capo,2);assert.equal(sequence.next.route,'cultos/culto/musica/repeat');assert.equal(f.repertoirePerformanceSequence(plan,'first').previous,undefined);assert.equal(f.repertoirePerformanceSequence(plan,'repeat').next,undefined);assert.deepEqual(plan,before);assert.throws(()=>f.repertoirePerformanceSequence(plan,'gone'),/saiu do repertório/);
});
test('changing music pauses immediately and waits for pending track and output saves',async()=>{
 const f=fixture();let finishTrack,finishOutput,paused=false;f.records[0].mixQueue=new Promise(r=>finishTrack=r);f.outputMix.mixQueue=new Promise(r=>finishOutput=r);
 const waiting=f.navigateRepertoirePerformance('cultos/culto/musica/next',{mixer:{pause(){paused=true}}},()=>true);assert.equal(paused,true);assert.equal(f.location.hash,'');finishTrack();await Promise.resolve();assert.equal(f.location.hash,'');finishOutput();assert.equal(await waiting,true);assert.equal(f.location.hash,'cultos/culto/musica/next');
});
test('failed save keeps current position and a disposed screen cannot navigate late',async()=>{
 const f=fixture(),session={mixer:{pause(){}}};f.records[0].mixQueue=Promise.reject(Error('Falha ao salvar'));await assert.rejects(f.navigateRepertoirePerformance('next',session,()=>true),/Falha/);assert.equal(f.location.hash,'');let done,active=true;f.records[0].mixQueue=new Promise(r=>done=r);const waiting=f.navigateRepertoirePerformance('next',session,()=>active);active=false;done();assert.equal(await waiting,false);assert.equal(f.location.hash,'');
});
