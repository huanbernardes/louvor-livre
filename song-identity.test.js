import test from 'node:test';
import assert from 'node:assert/strict';
import {duplicateSong,assertUniqueSong,soundingSongKey} from './song-identity.js';
test('duplicate identity normalizes accents, spacing and case without merging or removing data',()=>{
 const songs=[{id:'a',title:'A Bênção',artist:'Gabriel Guedes',versions:{main:{pre:'Original'}}}],before=structuredClone(songs),candidate={id:'b',title:'  a BENCAO ',artist:'GABRIEL   GUEDES'};
 assert.equal(duplicateSong(songs,candidate).id,'a');assert.throws(()=>assertUniqueSong(songs,candidate),{status:409,code:'DUPLICATE_SONG'});assert.equal(duplicateSong(songs,{...candidate,id:'a'}),undefined);assert.deepEqual(songs,before);
});
test('written Bb with capo 3 sounds Db and minor forms retain their quality',()=>{
 assert.equal(soundingSongKey('Bb',3),'Db');assert.equal(soundingSongKey('Am',2),'Bm');assert.equal(soundingSongKey('',3),'');
});
