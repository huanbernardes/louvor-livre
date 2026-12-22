import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const api=vm.runInNewContext(readFileSync(new URL('./song-search.js',import.meta.url),'utf8')+'\n({songSearchIndex,songSearchMatches})');
test('repertoire search matches title, artist, words in any order and accent variants',()=>{
 const songs=[{id:'a',title:'A Bênção',artist:'Gabriel Guedes'},{id:'b',title:'É Ele',artist:'Drops'},{id:'c',title:'A Boa Parte',artist:'FHOP Music'}],index=api.songSearchIndex(songs);
 for(const query of ['bencao','gabriel','GUEDES bênção','bencao gabriel'])assert.deepEqual(Array.from(api.songSearchMatches(index,query),s=>s.id),['a']);assert.equal(api.songSearchMatches(index,'xyz').length,0);assert.equal(api.songSearchMatches(index,'').length,3);
});
test('search indexes all 1000 songs and does not change the source order',()=>{
 const songs=Array.from({length:1000},(_,i)=>({id:String(i),title:'Música '+i,artist:i===999?'Autor procurado':'Equipe'})),before=JSON.stringify(songs),index=api.songSearchIndex(songs);
 assert.deepEqual(Array.from(api.songSearchMatches(index,'autor procurado'),s=>s.id),['999']);assert.equal(JSON.stringify(songs),before);
});
