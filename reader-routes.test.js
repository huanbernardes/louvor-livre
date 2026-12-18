import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('individual and repertoire playback use the same reader and preserve the selected item context',()=>{
 const source=readFileSync(new URL('./rehearsal.js',import.meta.url),'utf8').split("document.addEventListener('keydown'")[0];
 const first={id:'first',title:'Primeira'},second={id:'second',title:'Segunda'},calls=[];
 const stage=vm.runInNewContext(source+'\nstagePage',{mountSongScreen:(...args)=>calls.push(args),music:id=>({first,second})[id]});
 stage(first,null,0);assert.equal(calls[0][0],first);assert.equal(calls[0][1],false);
 const plan={id:'sequence',title:'Ensaio de teste',items:[{id:'i1',songId:'first',key:'D',version:'main',note:'Entrada combinada'},{id:'i2',songId:'second',key:'F',version:'main',note:'Pausa combinada'}]};
 const before=structuredClone(plan);stage(undefined,plan,99);
 assert.equal(calls[1][0],second);assert.equal(calls[1][2].index,1);assert.equal(calls[1][2].item,plan.items[1]);assert.equal(calls[1][2].program,plan);
 assert.deepEqual(plan,before);
});
