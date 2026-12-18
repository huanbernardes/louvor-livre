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

test('Cifralize CSV imports a private source without changing chart spacing',()=>{
 const context={uid:()=> 'private-sample',keyOK:k=>k==='G',encodeChart:raw=>raw,validate:data=>data};
 const api=vm.runInNewContext(readFileSync(new URL('./batch-charts.js',import.meta.url),'utf8')+'\n({chartCsv,batchSong})',context);
 const [row]=api.chartCsv('titulo;artista;tom;cifra;fonte;uso_privado\nEnsaio;Equipe;G;"G    D\nLinha de ensaio";https://www.cifralize.com.br/equipe/ensaio;sim');
 const song=api.batchSong(row);
 assert.equal(song.versions.main.pre,'G    D\nLinha de ensaio');
 assert.equal(song.privateChartSource.scope,'church-private');
 assert.equal(song.privateChartSource.url,row.source);
 assert.throws(()=>api.batchSong({...row,source:'https://example.com/equipe/ensaio'}),/Fonte/);
});

test('private imports cannot enter individual or batch public publication',async()=>{
 let requested=false;
 const api=vm.runInNewContext(readFileSync(new URL('./public-catalog.js',import.meta.url),'utf8')+'\npublishCatalogSong');
 await assert.rejects(()=>api({privateChartSource:{scope:'church-private'}},{},()=>{requested=true},()=>{},()=>{}),/uso interno/);
 assert.equal(requested,false);
});

test('the same private source is deduplicated even when its artist has a different display name',()=>{
 const prior={title:'Ensaio',artist:'Nome longo da equipe',privateChartSource:{url:'https://www.cifralize.com.br/equipe/ensaio'}};
 const find=vm.runInNewContext(readFileSync(new URL('./batch-charts.js',import.meta.url),'utf8')+'\nbatchPrior');
 assert.equal(find([prior],{title:'Ensaio',artist:'Equipe',source:prior.privateChartSource.url}),prior);
});

test('a source with capo keeps the sounding key separate from the chord shapes',()=>{
 const api=vm.runInNewContext(readFileSync(new URL('./batch-charts.js',import.meta.url),'utf8')+'\n({chartCsv,batchSong})',{uid:()=> 'capo-sample',keyOK:()=>true,encodeChart:raw=>raw,validate:data=>data});
 const [row]=api.chartCsv('titulo;artista;tom;cifra;fonte;uso_privado;tom_alvo;capotraste\nEnsaio;Equipe;G;"G    D\nLinha de ensaio";https://www.cifralize.com.br/equipe/ensaio;sim;D;7');
 const song=api.batchSong(row);assert.equal(song.target,'D');assert.equal(song.versions.main.key,'G');assert.equal(song.capo,7);
});

test('integrated acquisition completes a reference while preserving notes and never overwrites a full chart',async()=>{
 const notes=[{id:'note',label:'Refrão',occurrence:1,text:'Entrada combinada'}];
 const prior={id:'existing',title:'Ensaio',artist:'Equipe',tag:'',path:'',target:'G',version:'main',versions:{main:{key:'G',pre:'https://reference.example/song',bandNotes:notes}}};
 const state={songs:[prior]};
 const source=readFileSync(new URL('./batch-charts.js',import.meta.url),'utf8')+'\n'+readFileSync(new URL('./cifralize-ui.js',import.meta.url),'utf8')+'\naddCifralizeChart';
 const add=vm.runInNewContext(source,{uid:()=> 'new-id',keyOK:()=>true,encodeChart:text=>text,validate:data=>data,structuredClone,parse:version=>version.pre.split('\n'),chartReferences:text=>text.startsWith('https://')?[{}]:null,hasChart:song=>Boolean(song.versions[song.version].pre),commit:async change=>{change(state);return true}});
 const row={title:'Ensaio',artist:'Equipe',key:'G',chart:'G    D\nEnsaio recebido',source:'https://www.cifralize.com.br/equipe/ensaio'};
 assert.equal(await add(row),'completed');assert.equal(state.songs.length,1);assert.equal(prior.id,'existing');assert.deepEqual(prior.versions.main.bandNotes,notes);
 assert.equal(await add({...row,chart:'Outro conteúdo'}),'skipped');assert.equal(prior.versions.main.pre,row.chart);
});
