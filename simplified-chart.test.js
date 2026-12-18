import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const store=readFileSync(new URL('./store.js',import.meta.url),'utf8');
const api=vm.runInNewContext(readFileSync(new URL('./chart.js',import.meta.url),'utf8')+'\n'+store.slice(0,store.indexOf('function validate'))+'\n({simplifyChord,simplifiedArrangement})');

test('simplified harmony preserves minor, suspended, diminished and bass qualities',()=>{
 for(const [original,simple] of [['Gmaj7','G'],['C9','C'],['F#m7','F#m'],['D7/F#','D/F#'],['Bm7(b5)','Bdim'],['A7sus4','Asus4'],['Cdim7','Cdim'],['G7(b5)','G7(b5)'],['D)','D)']])assert.equal(api.simplifyChord(original),simple,original);
});
test('simplification keeps lyrics and the next chord column without altering the original',()=>{
 const original={key:'G',pre:'<b>Gmaj7</b>   <b>D/F#</b>\nLinha de ensaio'};
 const simple=api.simplifiedArrangement(original);
 assert.equal(simple.pre,'<b>G</b>       <b>D/F#</b>\nLinha de ensaio');
 assert.equal(original.pre,'<b>Gmaj7</b>   <b>D/F#</b>\nLinha de ensaio');assert.equal(simple.key,'G');
});
