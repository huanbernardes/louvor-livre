import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {readerStageRequest} from './reader-stage-server.js';
import {createBandHandler} from './band-server.js';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const source=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const theory=vm.runInNewContext(source('chart.js')+source('reader-theory.js')+'\n({readerChord,readerDegree,readerHarmony,readerFingering,readerChordFormation,readerChordDescription,readerSubstitutions})');
const plain=value=>JSON.parse(JSON.stringify(value));
test('chord notes preserve extensions, bass, suspended and diminished qualities',()=>{
 for(const [name,notes] of [['C',[0,4,7]],['Am7',[9,0,4,7]],['F7M',[5,9,0,4]],['Bø7',[11,2,5,9]],['Dsus4',[2,7,9]],['Cadd9',[0,4,7,2]],['G7(b9)',[7,11,2,5,8]]])assert.deepEqual(plain(theory.readerChord(name).pitches),notes,name);
 assert.equal(theory.readerChord('C/E').bass,4);assert.equal(theory.readerChord('nonsense'),null);
});
test('degrees and harmonic context follow the written major or natural minor key',()=>{
 assert.equal(theory.readerDegree('Am7','C'),'VIm7');assert.equal(theory.readerDegree('G/B','C'),'V/VII');assert.equal(theory.readerDegree('F#m','Am'),'♯VIm');
 assert.equal(theory.readerHarmony('Am7','C').function,'Tônica');assert.equal(theory.readerHarmony('D7','C').diatonic,false);assert.equal(theory.readerHarmony('Am','Am').diatonic,true);
});
test('generated guitar and cavaquinho positions contain all chord tones with the correct bass',()=>{
 for(const instrument of ['guitar','cavaco'])for(const name of ['C','Am','G7','D/F#','F#m']){const shape=theory.readerFingering(name,instrument),chord=theory.readerChord(name);assert.ok(shape,name);const notes=shape.frets.flatMap((f,i)=>f<0?[]:[shape.tuning[i]+f]);assert.equal(Math.min(...notes)%12,chord.bass);for(const p of chord.pitches)assert.ok(notes.some(n=>n%12===p),name+' missing '+p);}
});
test('chord details distinguish scale-degree name from harmonic function and show the interval formation',()=>{
 const chord=theory.readerChord('Am7'),harmony=theory.readerHarmony('Am7','C');
 assert.equal(harmony.degreeName,'Superdominante');assert.equal(harmony.function,'Tônica');assert.equal(harmony.fieldIndex,5);
 assert.equal(theory.readerChordDescription(chord),'Menor com sétima menor');
 assert.deepEqual(plain(theory.readerChordFormation(chord)).map(item=>[item.degree,item.note]),[['1','Lá'],['♭3','Dó'],['5','Mi'],['♭7','Sol']]);
 assert.equal(theory.readerChordDescription(theory.readerChord('Bm7(b5)')),'Meio diminuto');
 assert.equal(theory.readerHarmony('G','Am').degreeName,'Subtônica');
});
test('substitution suggestions keep the reference function and shared notes without guessing outside the key',()=>{
 assert.deepEqual(plain(theory.readerSubstitutions('Am7','C')).map(item=>item.name),['C','Em']);
 assert.deepEqual(plain(theory.readerSubstitutions('D7','C')),[]);
 assert.deepEqual(plain(theory.readerSubstitutions('Am7','')),[]);
});
test('reader section headings separate inline chords without changing the source or legacy rendering',()=>{
 class Element{constructor(){this.children=[];this.dataset={};this.classList={add:()=>{this.section=true}}}set textContent(value){this.text=value||''}get textContent(){return (this.text||'')+this.children.map(c=>c.textContent).join('')}append(...children){this.children.push(...children)}replaceChildren(...children){this.children=children}set innerHTML(value){this.value=value}}
 const document={getElementById:()=>null,createElement:()=>new Element(),createTextNode:text=>({textContent:text})};
 const render=vm.runInNewContext(source('chart.js')+'\nrenderChart',{document});
 const song={version:'main',target:'C',versions:{main:{key:'C',pre:'[Intro] <b>C</b>    <b>Am7</b>\nLinha de teste'}}},before=structuredClone(song),current=new Element(),legacy=new Element();
 render(song,current,undefined,{sectionHeadings:true});render(song,legacy);
 const all=e=>[e,...(e.children||[]).flatMap(all)];
 assert.equal(all(current).find(e=>e.section).textContent,'[Intro]');assert.match(all(legacy).find(e=>e.section).textContent,/C.*Am7/);assert.equal(all(current).filter(e=>e.dataset?.chord).length,2);assert.deepEqual(song,before);
});
test('setlist export/import preserves hierarchy and order, creates new IDs, and rejects cycles and external routes',async()=>{
 const storage=new Map([['louvor.repertorio.publico.v1.existing','untouched']]);let next=0;
 const api=vm.runInNewContext(source('playlist-folders.js')+'\n({exportPlaylistTree,importPlaylistFile,validatePlaylistPackage})',{uid:()=>String(++next),playlistPrefix:'louvor.repertorio.publico.v1.',localStorage:{setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},JSON,Set,Map});
 const folders=[{id:'a',title:'Cultos',songs:[]},{id:'b',parentId:'a',title:'Domingo',songs:[{id:'s2',title:'Segunda',route:'musicas/s2'},{id:'s1',title:'Primeira',route:'publicada/s1'}]}];
 const pack=api.exportPlaylistTree('a',folders);assert.equal(pack.folders.length,2);const id=await api.importPlaylistFile({size:100,text:async()=>JSON.stringify(pack)});assert.equal(id,'1');assert.equal(storage.get('louvor.repertorio.publico.v1.existing'),'untouched');const imported=JSON.parse(storage.get('louvor.repertorio.publico.v1.2'));assert.equal(imported.parentId,'1');assert.deepEqual(imported.songs.map(s=>s.id),['s2','s1']);
 assert.throws(()=>api.validatePlaylistPackage({format:'louvor-setlists-1',folders:[{id:'a',parentId:'b',title:'A',songs:[]},{id:'b',parentId:'a',title:'B',songs:[]}]}),/Hierarquia/);
 assert.throws(()=>api.validatePlaylistPackage({format:'louvor-setlists-1',folders:[{id:'a',title:'A',songs:[{id:'x',title:'X',route:'https://outside.test'}]}]}),/Referência/);
});
test('stage rooms give followers position without conductor access, persist cues and expire',async()=>{
 let database={readerRooms:[]};const now=1000;
 const call=async(route,method='GET',data,control)=>readerStageRequest({route,method,now,request:new Request('https://louvor.test/api/band'+route,{headers:control?{'x-reader-control':control}:{}}),body:async()=>data,database,transaction:async fn=>{const next=structuredClone(database),result=await fn(next);database=next;return result},json:(value,status=200)=>({value,status}),rateLimit:async()=>{}});
 const created=await call('/reader-stage','POST',{route:'musicas/test'});assert.equal(created.status,201);const room=created.value;
 const follower=await call('/reader-stage/'+room.id);assert.equal(follower.value.control,undefined);
 await assert.rejects(call('/reader-stage/'+room.id,'PATCH',{line:4}),e=>e.status===403);
 await call('/reader-stage/'+room.id,'PATCH',{line:4},room.control);assert.equal((await call('/reader-stage/'+room.id)).value.line,4);
 await assert.rejects(call('/reader-stage/'+room.id,'PATCH',{line:-1},room.control),e=>e.status===400);
 database.readerRooms[0].expires=999;await assert.rejects(call('/reader-stage/'+room.id),e=>e.status===404);
 await assert.rejects(call('/reader-stage','POST',{route:'https://outside.test'}),e=>e.status===400);
});
test('stage HTTP integration enforces same origin and retains positions after server restart',async t=>{
 const directory=await mkdtemp(path.join(os.tmpdir(),'louvor-stage-test-'));t.after(()=>rm(directory,{recursive:true,force:true}));let handler=await createBandHandler({directory});
 const call=(route,method='GET',body,control,origin='https://louvor.test')=>handler(new Request('https://louvor.test/api/band'+route,{method,headers:{origin,'content-type':'application/json',...(control?{'x-reader-control':control}:{})},body:body?JSON.stringify(body):undefined}));
 assert.equal((await call('/reader-stage','POST',{route:'musicas/test'},null,'https://other.test')).status,403);
 const created=await call('/reader-stage','POST',{route:'musicas/test'});assert.equal(created.status,201);const room=await created.json();
 assert.equal((await call('/reader-stage/'+room.id,'PATCH',{line:9},room.control)).status,200);
 handler=await createBandHandler({directory});const cue=await (await call('/reader-stage/'+room.id)).json();assert.equal(cue.line,9);assert.equal(cue.control,undefined);
});
