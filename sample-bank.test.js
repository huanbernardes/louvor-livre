import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {IDBFactory} from 'fake-indexeddb';
const source=(await Promise.all(['package-core.js','sample-bank.js'].map(f=>readFile(new URL(f,import.meta.url),'utf8')))).join('\n');
function fixture(){return new Function('indexedDB','crypto','document',source+';return {sampleInfo,sampleImport,sampleStore,packageCrcTable};')(new IDBFactory(),webcrypto,{addEventListener(){}})}
function entry(core,name,text){const bytes=new TextEncoder().encode(text);let crc=0xffffffff;for(const b of bytes)crc=core.packageCrcTable[(crc^b)&255]^(crc>>>8);return {name,source:new Blob([bytes]),size:bytes.length,method:0,crc:(crc^0xffffffff)>>>0}}
test('amostras são classificadas por idioma e finalidade, sem executar projetos ou importar caches',()=>{
 const core=fixture();assert.equal(core.sampleInfo('Click and Guide Samples/Portugese Guides/Song Sections/Portugese - Chorus 2.wav').name,'Refrão 2');assert.equal(core.sampleInfo('Portugese Guides/Dynamic Cues/Portugese - Keys.wav').language,'pt');assert.equal(core.sampleInfo('Click Tracks/New Click - Gentle-quarter.wav').kind,'click');for(const path of ['project.als','a.wav.asd','__MACOSX/a.wav','Samples/Processed/Freeze/Blank 4s.wav'])assert.equal(core.sampleInfo(path),null);
});
test('importação em português inclui click, evita duplicação e preserva outros idiomas',async()=>{
 const core=fixture(),files=[entry(core,'Portugese Guides/Portugese - 1.wav','um'),entry(core,'Click Tracks/click.wav','click'),entry(core,'English Guides/English Female - 1.wav','one')];assert.equal(await core.sampleImport(files),2);await core.sampleImport(files);assert.equal((await core.sampleStore('readonly',s=>s.getAll())).length,2);await core.sampleImport(files,{language:'all'});const records=await core.sampleStore('readonly',s=>s.getAll());assert.equal(records.length,3);assert.ok(records.every(r=>r.blob instanceof Blob));assert.deepEqual(records.map(r=>r.language).sort(),['click','en','pt']);
});
test('corrupção e cancelamento não publicam lote parcial nem removem o banco anterior',async()=>{
 const core=fixture(),old=entry(core,'Portugese Guides/Portugese - Intro.wav','intro');await core.sampleImport([old]);const files=[entry(core,'Portugese Guides/Portugese - 1.wav','um'),entry(core,'Portugese Guides/Portugese - 2.wav','dois')];await assert.rejects(core.sampleImport([files[0],{...files[1],crc:0}]),/corrompido/);assert.equal((await core.sampleStore('readonly',s=>s.getAll())).length,1);
 const controller=new AbortController();await assert.rejects(core.sampleImport(files,{signal:controller.signal,progress:index=>{if(index===1)controller.abort()}}),{name:'AbortError'});assert.equal((await core.sampleStore('readonly',s=>s.getAll())).length,1);
});
test('cancelar a transação não deixa registros parciais',async()=>{
 const core=fixture(),controller=new AbortController();await assert.rejects(core.sampleStore('readwrite',s=>{s.put({id:'new'});controller.abort()},{signal:controller.signal}),{name:'AbortError'});assert.deepEqual(await core.sampleStore('readonly',s=>s.getAll()),[]);
});
