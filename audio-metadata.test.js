import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('audio-metadata.js',import.meta.url),'utf8'),portal=await readFile(new URL('portal.js',import.meta.url),'utf8');
const youtube=portal.slice(portal.indexOf('function youtubeId('),portal.indexOf('function editSong('));
const core=new Function('keyOK',youtube+source+';return {readAudioTags,applyImportTags,audioLabelMarkers,importedSections};')(key=>/^[A-G][#b]?m?$/.test(key));
const sync=n=>Buffer.from([(n>>>21)&127,(n>>>14)&127,(n>>>7)&127,n&127]);
function id3(version,frames){const parts=frames.map(([id,body])=>{const head=Buffer.alloc(10);head.write(id);if(version===4)sync(body.length).copy(head,4);else head.writeUInt32BE(body.length,4);return Buffer.concat([head,body])}),data=Buffer.concat(parts);return new Blob([Buffer.from([73,68,51,version,0,0]),sync(data.length),data,Buffer.from('audio')]);}
const text=value=>Buffer.concat([Buffer.from([3]),Buffer.from(value)]);
test('ID3v2.3 e v2.4 trazem identidade, letra, link e capa sem decodificar áudio',async()=>{
 for(const version of [3,4]){const blob=id3(version,[['TIT2',text('Minha canção')],['TPE1',text('Minha banda')],['TALB',text('Ao vivo')],['TBPM',text('70.00')],['TKEY',text('C# minor')],['WXXX',Buffer.concat([Buffer.from([3,0]),Buffer.from('https://youtu.be/Nz7yHWBayJg')])],['USLT',Buffer.concat([Buffer.from([3,101,110,103,0]),Buffer.from('Minha letra')])],['APIC',Buffer.concat([Buffer.from([3]),Buffer.from('image/png\0'),Buffer.from([3,0]),Buffer.from([1,2,3])])]]);blob.arrayBuffer=()=>{throw Error('Não ler o áudio inteiro')};const tags=await core.readAudioTags(blob),info=core.applyImportTags({},tags);assert.equal(info.title,'Minha canção');assert.equal(info.artist,'Minha banda');assert.equal(info.albumTitle,'Ao vivo');assert.equal(info.key,'C#m');assert.equal(info.bpm,70);assert.equal(info.youtube,'https://www.youtube.com/watch?v=Nz7yHWBayJg');assert.equal(info.lyrics,'Minha letra');assert.equal(tags.coverBlob.type,'image/png');assert.equal(tags.coverBlob.size,3)}
});
test('cabeçalhos inválidos, truncados e grandes são ignorados sem bloquear a importação',async()=>{
 for(const blob of [new Blob(['RIFF áudio']),new Blob([Buffer.from([73,68,51,4,0,0]),sync(3000000)]),new Blob([Buffer.from([73,68,51,3,0,0]),sync(20),Buffer.from('truncado')])])assert.deepEqual(await core.readAudioTags(blob),{});
});
test('metadados não promovem URL maliciosa, tom inválido ou BPM fora do limite',()=>{
 const info=core.applyImportTags({title:'Original',key:'G',bpm:90},{title:'',artist:[],youtube:'https://evil.test/?v=Nz7yHWBayJg',key:'nada',bpm:500,albumTitle:'a'.repeat(251)});assert.equal(info.title,'Original');assert.equal(info.key,'G');assert.equal(info.bpm,90);assert.equal(info.youtube,undefined);assert.equal(info.albumTitle,undefined);
});
test('capítulos MP3 com nome viram partes navegáveis em segundos',async()=>{
 for(const version of [3,4]){
  const times=Buffer.alloc(16,255);times.writeUInt32BE(2000,0);
  const title=text('Verso 1'),frame=Buffer.alloc(10);frame.write('TIT2');frame.writeUInt32BE(title.length,4);
  const tags=await core.readAudioTags(id3(version,[['CHAP',Buffer.concat([Buffer.from('ch1\0'),times,frame,title])]]));
  assert.deepEqual(core.importedSections(tags.chapters,12),[{name:'Verso 1',start:2,end:12,text:''}]);
 }
});
test('rótulos de ponto e região preservam tempos, rejeitando sobreposição',()=>{
 const markers=core.audioLabelMarkers('0\t0\tIntro\r\n4,5\t7,5\tVerso\r\n9\t9\tRefrão');
 assert.deepEqual(core.importedSections(markers,14).map(s=>[s.name,s.start,s.end]),[['Intro',0,4.5],['Verso',4.5,7.5],['Refrão',9,14]]);
 assert.deepEqual(core.importedSections(markers,6),[]);
 assert.deepEqual(core.importedSections([...markers,{start:6,end:8,name:'Outro'}],14),[]);
 assert.deepEqual(core.audioLabelMarkers('arquivo inválido'),[]);
});
