import test from 'node:test';
import assert from 'node:assert/strict';
import {createBandHandler} from './band-server.js';
import {shareBandSong} from './band-publication.js';

test('explicit chart publication decodes chord markup and preserves spacing and alternative arrangement',()=>{
 const song={id:'own-song',title:'Própria',artist:'Equipe',version:'main',target:'D',capo:2,versions:{main:{key:'C',pre:'<b>C</b>    <b>G</b>\nTexto &amp; ensaio'},simple:{key:'C',pre:'<b>C</b>\nTexto'}}};
 const database={bands:[{id:'band',state:{songs:[song]}}],media:[]};
 const result=shareBandSong(database,'band',song.id,true),entry=database.catalog[0];
 assert.equal(result.tracks,0);assert.equal(entry.chart,'C    G\nTexto & ensaio');
 assert.equal(entry.alternative.chart,'C\nTexto');assert.equal(entry.target,'D');assert.equal(entry.capo,2);
 song.privateChartSource={scope:'church-private'};
 assert.throws(()=>shareBandSong(database,'band',song.id,true),/Adicione áudio/);
});

test('one cloud upload serves anonymous visitors; only the leader shares and private charts stay private',async()=>{
 let database={format:1,users:[],bands:[],media:[]},uploaded=false;
 const uploads=[],downloads=[];
 const storage={maximumAudioBytes:50000000,load:async()=>structuredClone(database),
  transaction:async change=>{const next=structuredClone(database),value=await change(next);database=next;return {database:structuredClone(next),value}},
  signUpload:async file=>{uploads.push(file);return 'https://storage.example.test/upload'},
  stat:async()=>uploaded?{size:12}:null,
  signDownload:async file=>{downloads.push(file);return 'https://storage.example.test/download'},remove:async()=>{}};
 const handle=await createBandHandler({storage});
 async function call(route,method='GET',body,cookie=''){
  const response=await handle(new Request('https://louvor.test/api/band'+route,{method,headers:{origin:'https://louvor.test',cookie,'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)}));
  return {status:response.status,headers:response.headers,body:response.headers.get('content-type')?.includes('json')?await response.json():null,cookie:response.headers.get('set-cookie')?.split(';')[0]};
 }
 const leader=await call('/register','POST',{name:'Líder',bandName:'Teste',email:'leader@example.test',password:'senha-descartavel'});
 const member=await call('/register','POST',{name:'Membro',invite:leader.body.band.invite,email:'member@example.test',password:'senha-descartavel'});
 const other=await call('/register','POST',{name:'Outro',bandName:'Outra',email:'other@example.test',password:'senha-descartavel'});
 let state=(await call('/state','GET',undefined,leader.cookie)).body;
 const source={id:'private-song',title:'Teste privado',artist:'Equipe',path:'',tag:'',version:'main',target:'G',versions:{main:{key:'G',pre:'<b>G</b>\nTexto privado que nunca deve sair'}},privateChartSource:{provider:'cifralize',url:'https://www.cifralize.com.br/equipe/teste',scope:'church-private'}};
 state.state.songs.push(source);
 assert.equal((await call('/state','PUT',state,leader.cookie)).status,200);
 assert.equal((await call('/share-song','POST',{songId:source.id})).status,401);
 assert.equal((await call('/share-song','POST',{songId:source.id},member.cookie)).status,403);
 assert.equal((await call('/share-song','POST',{songId:source.id},other.cookie)).status,404);
 const prepared=await call('/media/prepare','POST',{songId:source.id,name:'Piano.wav',size:12},leader.cookie);
 assert.equal(prepared.status,201);
 assert.equal((await call('/share-song','POST',{songId:source.id},leader.cookie)).status,400);
 assert.equal((await call('/media/complete','POST',{id:prepared.body.id},leader.cookie)).status,400);
 uploaded=true;
 assert.equal((await call('/media/complete','POST',{id:prepared.body.id},leader.cookie)).status,201);
 const shared=await call('/share-song','POST',{songId:source.id,includeChart:true},leader.cookie);
 assert.equal(shared.status,200);assert.equal(shared.body.tracks,1);
 const publicSong=(await call('/catalog/song/'+shared.body.id)).body;
 assert.equal(publicSong.chart,'');assert.equal(publicSong.alternative,undefined);
 assert.equal(publicSong.privateChartSource,undefined);
 assert.deepEqual(Object.keys(publicSong.tracks[0]).sort(),['hash','name','size']);
 assert.equal(JSON.stringify(publicSong).includes('Texto privado'),false);
 assert.equal((await call('/catalog/audio/'+publicSong.tracks[0].hash)).status,302);
 assert.deepEqual(downloads,uploads);assert.equal(uploads.length,1);
 assert.ok(!downloads[0].startsWith('catalog/'));
 assert.equal((await call('/share-song','POST',{songId:source.id},leader.cookie)).body.id,shared.body.id);
 assert.equal((await call('/catalog')).body.length,1);
 // Revoking approval immediately invalidates the public reference.
 await call('/media/'+prepared.body.id,'PATCH',{approved:false},leader.cookie);
 assert.equal((await call('/catalog/audio/'+publicSong.tracks[0].hash)).status,404);
 assert.equal((await call('/catalog/song/'+shared.body.id)).body.tracks.length,0);
 await call('/media/'+prepared.body.id,'PATCH',{approved:true},leader.cookie);
 assert.equal((await call('/catalog/audio/'+publicSong.tracks[0].hash)).status,302);
 // Pending vocals and guide samples cannot appear in a shared catalog entry.
 const vocal=await call('/media/prepare','POST',{songId:source.id,name:'Tenor.wav',vocal:'Tenor',size:12},member.cookie);
 await call('/media/complete','POST',{id:vocal.body.id},member.cookie);
 const sample=await call('/media/prepare','POST',{songId:source.id,name:'Intro.wav',purpose:'guide-sample',size:12},leader.cookie);
 await call('/media/complete','POST',{id:sample.body.id},leader.cookie);
 assert.equal((await call('/share-song','POST',{songId:source.id},leader.cookie)).body.tracks,1);
 await call('/media/'+prepared.body.id,'DELETE',{},leader.cookie);
 assert.equal((await call('/catalog/audio/'+publicSong.tracks[0].hash)).status,404);
 assert.equal((await call('/catalog/song/'+shared.body.id)).body.tracks.length,0);
 // A package cannot expose half of its tracks while another upload is missing.
 state=(await call('/state','GET',undefined,leader.cookie)).body;
 state.state.songs[0].studio={sections:[],package:{sourceName:'test.zip',playback:'stream',timeSignature:'4/4',tracks:[{id:'missing',name:'Piano.wav',role:'instrument',bytes:12,duration:1}]}};
 assert.equal((await call('/state','PUT',state,leader.cookie)).status,200);
 assert.equal((await call('/share-song','POST',{songId:source.id},leader.cookie)).status,409);
});
