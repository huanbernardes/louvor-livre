import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const parser=vm.runInNewContext(readFileSync(new URL('./batch-charts.js',import.meta.url),'utf8')+'\nchartCsv');
test('CSV preserves chord spacing, embedded delimiters, quotes and line breaks',()=>{
 const [song]=parser('\uFEFFTítulo;artista;tom;cifra\r\nEnsaio;Coral;Bb;"Bb    F\r\nUma ""voz""; outra"');
 assert.equal(song.chart,'Bb    F\nUma "voz"; outra');
 assert.equal(song.key,'Bb');
 assert.equal(parser('titulo,cifra\nTeste,Am')[0].chart,'Am');
});
test('CSV identifies malformed records without treating shifted cells as a chart',()=>{
 assert.throws(()=>parser('titulo,cifra\nTeste,"C'),/aspas/);
 assert.throws(()=>parser('titulo,artista\nA,B'),/colunas/);
 assert.match(parser('titulo,cifra\nA,B,C')[0].issue,/colunas/);
});
