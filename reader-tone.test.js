import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const model=readFileSync(new URL('./song-screen.js',import.meta.url),'utf8');
const chart=readFileSync(new URL('./chart.js',import.meta.url),'utf8');
const noteName=vm.runInNewContext(chart+'\n({noteName(key){'+model.match(/  noteName\(key\)\{([\s\S]*?)\},\r?\n/)[1]+'}}).noteName');
const component=readFileSync(new URL('./react-song.jsx',import.meta.url),'utf8');
const choice=component.split('<span>Meu tom</span><strong>{')[1].split('}</strong>')[0];
const label=(currentTone,original,remembered)=>vm.runInNewContext(choice,{currentTone,original,remembered});

test('spoken note names follow the written accidental instead of its enharmonic equivalent',()=>{
 for(const [key,name] of [['G#','Sol sustenido'],['A#','Lá sustenido'],['D#','Ré sustenido'],['Ab','Lá bemol'],['Bb','Si bemol'],['Db','Ré bemol'],['F#m','Fá sustenido menor'],['Ebm','Mi bemol menor'],['C','Dó'],['B#','Si sustenido'],['Cb','Dó bemol'],['','']])assert.equal(noteName(key),name,key);
});
test('My tone displays the active key, a remembered alternative, or a clear choose action',()=>{
 assert.equal(label('A#','G#','A#'),'A#');
 assert.equal(label('B','G#','A#'),'B');
 assert.equal(label('G#','G#','A#'),'A#');
 assert.equal(label('G#','G#',''),'Escolher tom');
});
