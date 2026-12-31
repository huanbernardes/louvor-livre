import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createBandHandler} from './band-server.js';
const source=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const theory=vm.runInNewContext(source('chart.js')+source('reader-theory.js')+'\n({readerChord,readerDegree,readerHarmony,readerFingering,readerChordFormation,readerChordDescription,readerSubstitutions})');
const plain=value=>JSON.parse(JSON.stringify(value));
test('the rehearsal sequence uses the saved folder order and has no link past either end',()=>{
 const sequence=vm.runInNewContext(source('playlist-folders.js')+'\n'+source('setlist-copies.js')+'\nsetlistSequence');
 const folder={id:'culto / noite',title:'Ensaio',songs:[{id:'b',title:'Segunda'},{id:'a',title:'Primeira'},{id:'c',title:'Terceira'}]};
 const first=sequence(folder,'b');
 assert.equal(first.previous,null);
 assert.equal(first.next.href,'#setlist-song/culto%20%2F%20noite/a');
 const middle=sequence(folder,'a');
 assert.equal(middle.position,2);
 assert.equal(middle.previous.title,'Segunda');
 assert.equal(middle.next.title,'Terceira');
 assert.equal(sequence(folder,'c').next,null);
 assert.equal(sequence(folder,'missing'),null);
});
test('search across setlists finds nested folders and keeps separate copies of the same song',()=>{
 const {findSetlistEntries}=vm.runInNewContext(source('song-search.js')+'\n'+source('playlist-folders.js')+'\n({findSetlistEntries})');
 const song={id:'song',title:'A Bênção',artist:'Equipe Exemplo'};
 const folders=[
  {id:'root',title:'Celebrações',songs:[]},
  {id:'morning',title:'Manhã',parentId:'root',songs:[song]},
  {id:'evening',title:'Noite',parentId:'root',songs:[song]}
 ];
 assert.deepEqual(plain(findSetlistEntries(folders,'exemplo bencao').map(entry=>[entry.folder.id,entry.path])),[
  ['morning','Celebrações / Manhã'],['evening','Celebrações / Noite']
 ]);
 assert.deepEqual(plain(findSetlistEntries(folders,'celebracoes manha').map(entry=>[entry.folder.id,Boolean(entry.song)])),[
  ['morning',false],['morning',true]
 ]);
 assert.equal(findSetlistEntries(folders,'inexistente').length,0);
});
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
test('reader bolds and transposes chord lines saved without chord marks',()=>{
 class Element{constructor(){this.children=[];this.dataset={};this.classList={add:()=>{this.section=true}}}set textContent(value){this.text=value||''}get textContent(){return (this.text||'')+this.children.map(c=>c.textContent).join('')}append(...children){this.children.push(...children)}replaceChildren(...children){this.children=children}set innerHTML(value){this.value=value}}
 const document={getElementById:()=>null,createElement:()=>new Element(),createTextNode:text=>({textContent:text})};
 const render=vm.runInNewContext(source('chart.js')+'\nrenderChart',{document});
 const zwsp='\u200b';
 const song={version:'main',target:'D',versions:{main:{key:'C',pre:zwsp+'[Intro] C    Am7\n'+zwsp+'[Primeira Parte]\n'+zwsp+'C        G\n'+zwsp+'Linha de teste'}}};
 const current=new Element();render(song,current,undefined,{sectionHeadings:true});
 const all=e=>[e,...(e.children||[]).flatMap(all)];
 const chords=all(current).filter(e=>e.dataset?.chord);
 assert.deepEqual(chords.map(e=>e.dataset.chord),['D','Bm7','D','A']);
 assert.equal(all(current).filter(e=>e.section).length,2);
});
test('setlist export/import preserves hierarchy and order, creates new IDs, and rejects cycles and external routes',async()=>{
 const storage=new Map([['louvor.repertorio.publico.v1.existing','untouched']]);let next=0;
 const api=vm.runInNewContext(source('playlist-folders.js')+'\n({exportPlaylistTree,importPlaylistFile,validatePlaylistPackage})',{savePlaylistBatch:async folders=>{for(const folder of folders)storage.set('louvor.repertorio.publico.v1.'+folder.id,JSON.stringify(folder))},uid:()=>String(++next),playlistPrefix:'louvor.repertorio.publico.v1.',localStorage:{setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},JSON,Set,Map});
 const folders=[{id:'a',title:'Cultos',songs:[]},{id:'b',parentId:'a',title:'Domingo',songs:[{id:'s2',title:'Segunda',route:'musicas/s2'},{id:'s1',title:'Primeira',route:'publicada/s1'}]}];
 const pack=api.exportPlaylistTree('a',folders);assert.equal(pack.folders.length,2);const id=await api.importPlaylistFile({size:100,text:async()=>JSON.stringify(pack)});assert.equal(id,'1');assert.equal(storage.get('louvor.repertorio.publico.v1.existing'),'untouched');const imported=JSON.parse(storage.get('louvor.repertorio.publico.v1.2'));assert.equal(imported.parentId,'1');assert.deepEqual(imported.songs.map(s=>s.id),['s2','s1']);
 assert.throws(()=>api.validatePlaylistPackage({format:'louvor-setlists-1',folders:[{id:'a',parentId:'b',title:'A',songs:[]},{id:'b',parentId:'a',title:'B',songs:[]}]}),/Hierarquia/);
 assert.throws(()=>api.validatePlaylistPackage({format:'louvor-setlists-1',folders:[{id:'a',title:'A',songs:[{id:'x',title:'X',route:'https://outside.test'}]}]}),/Referência/);
});
test('removed scroll rooms reject old links and writes without changing saved data',async()=>{
 const database={format:1,users:[],bands:[],media:[],readerRooms:[{id:'a'.repeat(24),line:3}]},before=structuredClone(database);let writes=0;
 const handler=await createBandHandler({storage:{load:async()=>database,transaction:async()=>{writes++;throw Error('unexpected write')}}});
 for(const [route,method] of [['/reader-stage','POST'],['/reader-stage/'+'a'.repeat(24),'GET'],['/reader-stage/'+'a'.repeat(24),'PATCH']]){
  const response=await handler(new Request('https://louvor.test/api/band'+route,{method,headers:{origin:'https://louvor.test'}}));assert.equal(response.status,410);
 }
 assert.equal(writes,0);assert.deepEqual(database,before);
});
