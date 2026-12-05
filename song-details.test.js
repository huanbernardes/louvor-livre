import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validate} from './dist/server/validate.js';
const portal=await readFile(new URL('portal.js',import.meta.url),'utf8'),source=await readFile(new URL('song-details.js',import.meta.url),'utf8');
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const core=new Function('document','esc','icon',portal.slice(portal.indexOf('function youtubeId('),portal.indexOf('function editSong('))+source+';return {songCover,songMediaLabel,songDuration,songArtwork};')({addEventListener(){}},esc,()=>'<svg></svg>');
test('a ficha distingue áudio único e multitrack e usa apenas vídeo vinculado como capa remota',()=>{
 assert.match(core.songMediaLabel(0),/Sem áudio/);assert.equal(core.songMediaLabel(1),'1 faixa de áudio');assert.match(core.songMediaLabel(3),/Com multitrack/);
 assert.equal(core.songCover({youtube:'https://youtu.be/Nz7yHWBayJg'}),'https://i.ytimg.com/vi/Nz7yHWBayJg/hqdefault.jpg');assert.equal(core.songCover({youtube:'https://evil.test/watch?v=Nz7yHWBayJg'}),'');assert.equal(core.songCover({cover:'data:image/png;base64,YQ==',youtube:'https://youtu.be/Nz7yHWBayJg'}),'data:image/png;base64,YQ==');assert.equal(core.songDuration({studio:{package:{tracks:[{duration:1},{duration:10.5}]}}}),10.5);
});
test('título importado não injeta HTML nos cartões',()=>{
 const html=core.songArtwork({title:'"><script>alert(1)</script>',youtube:'https://youtu.be/Nz7yHWBayJg'});assert.ok(!html.includes('<script>'));assert.ok(html.includes('&lt;script&gt;'));assert.ok(html.includes('loading="lazy"'));
});
test('álbum importado permanece no backup e conteúdo inválido é rejeitado',()=>{
 const state={format:3,songs:[{id:'song',title:'Canção',artist:'Artista',albumTitle:'Ao vivo',path:'',tag:'',target:'G',version:'main',versions:{main:{key:'G',pre:'Letra'}}}],plans:[],people:[]};assert.equal(validate(JSON.parse(JSON.stringify(state))).songs[0].albumTitle,'Ao vivo');state.songs[0].albumTitle={text:'inválido'};assert.throws(()=>validate(state),/Álbum inválido/);
});
