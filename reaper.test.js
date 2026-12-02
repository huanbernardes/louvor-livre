import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const context=vm.createContext({Blob});vm.runInContext(await readFile(new URL('./community.js',import.meta.url),'utf8'),context);
test('RPP mantém faixas, regiões com o mesmo identificador e intervalo entre músicas',()=>{
 context.entries=[{title:'Primeira',duration:30,sections:[{name:'Refrão',start:10,end:20}],tracks:[{name:'Voz',file:'musica-1-faixa-1.wav'}]},{title:'Segunda',duration:15,sections:[],tracks:[{name:'Piano',file:'musica-2-faixa-1.wav'}]}];const project=vm.runInContext('makeReaperProject(entries)',context);
 assert.match(project,/POSITION 0/);assert.match(project,/POSITION 42/);assert.match(project,/<SOURCE WAVE/);const markers=project.split('\n').filter(line=>line.includes('MARKER')).map(line=>line.trim().split(' '));assert.equal(markers[0][1],markers[1][1]);assert.equal(markers[0][2],'10');assert.equal(markers[1][2],'20');
});
test('exportação WAV grava PCM estéreo intercalado com cabeçalho correto',async()=>{
 context.buffer={numberOfChannels:2,length:2,sampleRate:48000,getChannelData:ch=>ch?Float32Array.of(-1,0):Float32Array.of(1,.5)};const blob=vm.runInContext('studioWav(buffer)',context),view=new DataView(await blob.arrayBuffer());assert.equal(blob.type,'audio/wav');assert.equal(view.getUint16(22,true),2);assert.equal(view.getUint32(24,true),48000);assert.equal(view.getInt16(44,true),32767);assert.equal(view.getInt16(46,true),-32768);assert.equal(view.getUint32(40,true),8);
});
test('RPP preserva posições, recortes e volume dos trechos editados',()=>{context.entries=[{title:'Editada',duration:10,sections:[],tracks:[{name:'Piano',file:'piano.wav',clips:[{start:2,offset:4,duration:3,gain:.6}]}]}];const project=vm.runInContext('makeReaperProject(entries)',context);assert.match(project,/POSITION 2/);assert.match(project,/SOFFS 4/);assert.match(project,/LENGTH 3/);assert.match(project,/VOLPAN 0.6 0 1 -1/)});
