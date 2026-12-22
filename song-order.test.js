import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const {moveSongEntry}=vm.runInNewContext(readFileSync(new URL('./song-order.js',import.meta.url),'utf8')+'\n({moveSongEntry})');
test('drag ordering moves occurrences without losing their keys, notes or repeated songs',()=>{
 const items=[{id:'first',songId:'a',key:'D',note:'Entrada'},{id:'other',songId:'b',key:'G',note:''},{id:'repeat',songId:'a',key:'E',note:'Voltar'}],before=structuredClone(items);
 assert.equal(moveSongEntry(items,0,2),true);assert.deepEqual(items,[before[1],before[2],before[0]]);
 assert.equal(moveSongEntry(items,2,0),true);assert.deepEqual(items,before);
 for(const [from,to] of [[-1,0],[0,3],[0,0],[1.5,0]])assert.equal(moveSongEntry(items,from,to),false);
 assert.deepEqual(items,before);
});
