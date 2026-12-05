import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {deflateRawSync} from 'node:zlib';
import {validate} from './dist/server/validate.js';
const source=await readFile(new URL('package-core.js',import.meta.url),'utf8');
const core=new Function(source+';return {packageFileInfo,packageMetadata,readPackageZip,extractPackageFile,validatePackageInfo,packageCrcTable};')();
function zip(files,method=0){
 const locals=[],directory=[];let offset=0;
 for(const [name,text] of files){const bytes=Buffer.from(text),encoded=Buffer.from(name);let crc=0xffffffff;for(const byte of bytes)crc=core.packageCrcTable[(crc^byte)&255]^(crc>>>8);crc=(crc^0xffffffff)>>>0;const packed=method===8?deflateRawSync(bytes):bytes,local=Buffer.alloc(30),central=Buffer.alloc(46);local.writeUInt32LE(0x04034b50);local.writeUInt16LE(method,8);local.writeUInt32LE(crc,14);local.writeUInt32LE(packed.length,18);local.writeUInt32LE(bytes.length,22);local.writeUInt16LE(encoded.length,26);central.writeUInt32LE(0x02014b50);central.writeUInt16LE(method,10);central.writeUInt32LE(crc,16);central.writeUInt32LE(packed.length,20);central.writeUInt32LE(bytes.length,24);central.writeUInt16LE(encoded.length,28);central.writeUInt32LE(offset,42);locals.push(local,encoded,packed);directory.push(central,encoded);offset+=local.length+encoded.length+packed.length}
 const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(files.length,8);end.writeUInt16LE(files.length,10);end.writeUInt32LE(Buffer.concat(directory).length,12);end.writeUInt32LE(offset,16);return new Blob([...locals,...directory,end]);
}
test('nomes reais reconhecem música, tom menor, BPM, compasso e papéis sem confundir lead com guia',()=>{
 const names=['vocals','backing_vocals','lead','metronome'].map(role=>({name:'Sued Silva ｜ Reacende a Chama [Clipe Oficial]-'+role+'-C# minor-70bpm-441hz.mp3'}));const data=core.packageMetadata('Sued_Silva_Reacende_a_Chama_Clipe_Oficial_C#_minor_70,00_4_4.zip',names);
 assert.equal(data.title,'Reacende a Chama');assert.equal(data.artist,'Sued Silva');assert.equal(data.key,'C#m');assert.equal(data.bpm,70);assert.equal(data.timeSignature,'4/4');assert.deepEqual(data.tracks.map(t=>t.role),['vocal','vocal','instrument','click']);assert.match(data.warnings[0],/não contém/);assert.equal(core.packageFileInfo('guide.wav').role,'guide');assert.equal(core.packageFileInfo('bateria.wav').role,'instrument');
});
test('ZIP armazenado e Deflate preservam os bytes e o tipo do áudio, com leitura por fatias',async()=>{
 for(const method of [0,8]){const blob=zip([['pasta/Guia.mp3','audio de exemplo'],['louvor.json','{}']],method);blob.arrayBuffer=()=>{throw Error('O arquivo inteiro não deve ser carregado em memória')};const entries=await core.readPackageZip(blob);assert.equal(entries.length,2);const audio=await core.extractPackageFile(entries[0]);assert.equal(audio.type,'audio/mpeg');assert.equal(await audio.text(),'audio de exemplo')}
});
test('ZIP rejeita caminhos, duplicatas, senha, corrupção, tamanho e índice truncado',async()=>{
 for(const name of ['../a.wav','/a.wav','C:/a.wav','pasta\\a.wav'])await assert.rejects(core.readPackageZip(zip([[name,'a']])),/caminho/);
 await assert.rejects(core.readPackageZip(zip([['a.wav','a'],['a.wav','b']])),/repetidos/);
 await assert.rejects(core.readPackageZip(zip([['a.wav','1234']]),{maximumBytes:3}),/limite/);
 const original=zip([['a.wav','audio']]),bytes=new Uint8Array(await original.arrayBuffer());bytes[35]^=1;const [corrupt]=await core.readPackageZip(new Blob([bytes]));await assert.rejects(core.extractPackageFile(corrupt),/corrompido/);
 await assert.rejects(core.readPackageZip(original.slice(0,original.size-1)),/inválido/);
 const encrypted=new Uint8Array(await original.arrayBuffer());new DataView(encrypted.buffer).setUint16(30+5+5+8,1,true);await assert.rejects(core.readPackageZip(new Blob([encrypted])),/senha/);
 const controller=new AbortController();controller.abort();await assert.rejects(core.extractPackageFile(corrupt,{signal:controller.signal}),{name:'AbortError'});
});
test('música somente áudio exige pacote válido e preserva os dados no backup',()=>{
 const song={id:'song',path:'',title:'Canção',artist:'Artista',tag:'Multitrack',target:'C#m',version:'main',bpm:70,versions:{main:{key:'C#m',pre:''}},studio:{sections:[],package:{sourceName:'pacote.zip',playback:'stream',timeSignature:'4/4',tracks:[{id:'track',name:'a.mp3',role:'click',bytes:100,duration:10}]}}},state={format:3,songs:[song],people:[],plans:[]};assert.deepEqual(validate(JSON.parse(JSON.stringify(state))),state);
 const without=structuredClone(state);delete without.songs[0].studio.package;assert.throws(()=>validate(without),/cifra/);
 for(const patch of [{timeSignature:'0/4'},{tracks:[{id:'x',name:'x',role:'guide',bytes:1,duration:Infinity}]},{tracks:[{id:'x',name:'x',role:'guide',bytes:1},{id:'x',name:'x',role:'guide',bytes:1}]}])assert.throws(()=>core.validatePackageInfo({...song.studio.package,...patch}),/inválidos/);
});
test('pacotes de amostras aceitam mais de 1024 entradas e ignoram metadados macOS',async()=>{
 const files=Array.from({length:1025},(_,i)=>['__MACOSX/folder/._'+i,'metadata']);files.push(['folder/Icon\r',''],['folder/.DS_Store','cache'],['Portugese Guides/Portugese - Intro.wav','audio']);const entries=await core.readPackageZip(zip(files));assert.equal(entries.length,1);assert.equal(await(await core.extractPackageFile(entries[0])).text(),'audio');
});
test('reconhece guia e metrônomo em nomes brasileiros e mantém instrumento solo na igreja',()=>{
 assert.equal(core.packageFileInfo('01_Metrônomo_70.wav').role,'click');
 assert.equal(core.packageFileInfo('02_voz_guia_PT.wav').role,'guide');
 assert.equal(core.packageFileInfo('03-lead.wav').role,'instrument');
});
