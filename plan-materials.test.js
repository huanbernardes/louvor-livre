import test from 'node:test';
import assert from 'node:assert/strict';
import {planMaterials} from './plan-materials.js';

test('saved material checks recognize the active chart, team key, valid no-capo and a complete package',()=>{
 const song={version:'simple',target:'G#',capo:0,versions:{main:{key:'C',pre:''},simple:{key:'D',pre:'<b>D</b>\nCanto de teste'}},studio:{package:{tracks:[{id:'piano'},{id:'click'}]}}};
 const before=structuredClone(song),ready=planMaterials(song,[{id:'piano'},{id:'click'}]);
 assert.equal(ready.complete,true);assert.equal(ready.key.label,'Tom G#');assert.equal(ready.capo.label,'Sem capo');
 assert.equal(ready.audio.count,2);assert.deepEqual(song,before);
 const partial=planMaterials(song,[{id:'piano'},{id:'extra'}]);assert.equal(partial.audio.ready,false);assert.equal(partial.audio.missing,1);assert.equal(partial.complete,false);
});

test('missing text, key, audio and song are reported without treating empty markup as a chart',()=>{
 const song={version:'main',target:'',versions:{main:{key:'',pre:'<b> &nbsp;\u200b </b>\n'}},capo:12};
 const result=planMaterials(song);assert.equal(result.chart.ready,false);assert.equal(result.key.ready,false);assert.equal(result.capo.ready,false);assert.equal(result.audio.ready,false);
 const missing=planMaterials();assert.equal(missing.complete,false);assert.equal(missing.capo.ready,false);
 song.versions.main={key:'Bbm',pre:'Texto &amp; acorde'};delete song.capo;
 const acoustic=planMaterials(song);assert.equal(acoustic.chart.ready,true);assert.equal(acoustic.key.label,'Tom Bbm');assert.equal(acoustic.capo.ready,true);assert.equal(acoustic.audio.label,'Sem multitrack');
});
