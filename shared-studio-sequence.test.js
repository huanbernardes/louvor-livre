import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const sequence=vm.runInNewContext(readFileSync(new URL('./shared-studio-sequence.js',import.meta.url),'utf8')+'\nsharedStudioSequence');
test('studio sequence follows the saved item order, skips songs without audio and distinguishes repeats',()=>{
 const plan={id:'plan',items:[{id:'one',songId:'a',audioCount:2},{id:'text',songId:'b',audioCount:0},{id:'three',songId:'c',audioCount:3},{id:'repeat',songId:'a',audioCount:2}]},before=structuredClone(plan);
 const first=sequence(plan,'one');assert.equal(first.previous,undefined);assert.equal(first.next.id,'three');assert.equal(first.next.route,'estudio/c/plan/three');
 const last=sequence(plan,'repeat');assert.equal(last.current.route,'estudio/a/plan/repeat');assert.equal(last.previous.id,'three');assert.equal(last.next,undefined);
 const missingAudio=sequence(plan,'text');assert.equal(missingAudio.current,undefined);assert.equal(missingAudio.previous.id,'one');assert.equal(missingAudio.next.id,'three');
 assert.deepEqual(plan,before);
 const reordered={...plan,items:plan.items.slice().reverse()};assert.equal(sequence(reordered,'repeat').next.id,'three');
});
