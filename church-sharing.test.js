import test from 'node:test';
import assert from 'node:assert/strict';
import {churchLink,churchRequest} from './church-sharing.js';
import {createBandHandler} from './band-server.js';

test('church link reads full arrangements without login, exposes no administration data and can be revoked',async()=>{
 const source={id:'song',title:'Ensaio de exemplo',artist:'Equipe',version:'main',target:'D',capo:2,versions:{main:{key:'C',pre:'<b>C</b>    <b>G</b>\nTexto de teste &amp; ensaio'},simple:{key:'C',pre:'<b>C</b>\nTexto de teste'}},bandNotes:{private:'orientação interna'},privateChartSource:{provider:'cifralize',url:'https://www.cifralize.com.br/equipe/teste',scope:'church-private'}};
 const band={id:'band',leader:'owner',invite:'never-expose',state:{songs:[source],plans:[{notes:'escala privada'}],people:[{name:'Pessoa privada'}]},messages:[{text:'mensagem privada'}]};
 const database={bands:[band,{id:'other',state:{songs:[{...source,id:'other-song'}]}}],media:[{id:'track',bandId:'band',songId:'song',approved:true,file:'band/original.audio',name:'Piano',size:12},{id:'pending',bandId:'band',songId:'song',approved:true,pending:true},{id:'vocal',bandId:'band',songId:'song',approved:false},{id:'sample',bandId:'band',songId:'song',approved:true,purpose:'guide-sample'},{id:'other-track',bandId:'other',songId:'other-song',approved:true}]};
 const token=churchLink(band);assert.match(token,/^[a-f0-9]{48}$/);assert.equal(churchLink(band),token);
 const call=(suffix='',method='GET',key=token)=>churchRequest({route:'/church/'+key+suffix,request:new Request('https://louvor.test/api/band/church/'+key+suffix,{method}),database,storage:{signDownload:async file=>{assert.equal(file,'band/original.audio');return 'https://storage.test/original'}}});
 const list=await call();assert.equal(list.status,200);assert.match(list.headers.get('x-robots-tag'),/noindex/);
 assert.equal((await call('','GET','home')).status,404);
 database.churchHomeBandId='band';
 assert.equal((await call('','GET','home')).status,200);
 assert.equal((await (await call('/song/song','GET','home')).json()).chart,'C    G\nTexto de teste & ensaio');
 assert.equal((await call('/song/other-song','GET','home')).status,404);
 assert.equal((await call('','POST','home')).status,404);
 assert.deepEqual((await list.json()).songs.map(s=>s.id),['song']);
 const detail=await (await call('/song/song')).json();
 assert.equal(detail.chart,'C    G\nTexto de teste & ensaio');assert.equal(detail.alternative.chart,'C\nTexto de teste');assert.equal(detail.capo,2);
 assert.equal(detail.privateChartSource.scope,'church-private');assert.deepEqual(detail.tracks.map(t=>t.hash),['track']);
 const studio=await (await call('/studio/song','GET','home')).json();
 assert.equal(studio.song.title,source.title);assert.equal(studio.song.versions.main.pre,source.versions.main.pre);
 assert.equal(studio.song.versions.main.bandNotes,undefined);assert.equal(studio.song.bandNotes,undefined);
 assert.deepEqual(studio.records.map(r=>r.id),['track']);assert.equal(JSON.stringify(studio).includes('original.audio'),false);
 assert.equal(studio.records[0].size,12);assert.equal(studio.records[0].owner,undefined);assert.equal((await call('/studio/other-song','GET','home')).status,404);
 for(const word of ['never-expose','orientação interna','escala privada','Pessoa privada','mensagem privada','original.audio','owner'])assert.equal(JSON.stringify(detail).includes(word),false);
 assert.equal((await call('/audio/track')).status,302);
 for(const route of ['/song/other-song','/audio/other-track','/audio/pending','/audio/vocal','/audio/sample','/state'])assert.equal((await call(route)).status,404);
 assert.equal((await call('','POST')).status,404);assert.equal((await call('','GET','invalid')).status,404);
 const renewed=churchLink(band,true);assert.notEqual(renewed,token);assert.equal((await call()).status,404);assert.equal((await call('','GET',renewed)).status,200);
 assert.equal(database.catalog,undefined);
});

test('only the leader creates or renews a read link; anonymous recipients cannot write band state',async()=>{
 let database={format:1,users:[],bands:[],media:[]};
 const storage={load:async()=>database,transaction:async change=>{const next=structuredClone(database),value=await change(next);database=next;return {database:next,value}}};
 const handler=await createBandHandler({storage});
 const call=(route,body,cookie='')=>handler(new Request('https://louvor.test/api/band'+route,{method:'POST',headers:{origin:'https://louvor.test',cookie,'content-type':'application/json'},body:JSON.stringify(body)}));
 assert.equal((await call('/church-link',{})).status,401);
 const leader=await call('/register',{name:'Líder',bandName:'Equipe',email:'leader@example.test',password:'senha-descartavel'}),cookie=leader.headers.get('set-cookie').split(';')[0],account=await leader.json();
 const member=await call('/register',{name:'Membro',invite:account.band.invite,email:'member@example.test',password:'senha-descartavel'}),memberCookie=member.headers.get('set-cookie').split(';')[0];
 assert.equal((await call('/church-link',{},memberCookie)).status,403);
 const link=await (await call('/church-link',{},cookie)).json();assert.match(link.token,/^[a-f0-9]{48}$/);
 assert.equal((await (await call('/church-link',{},cookie)).json()).token,link.token);
 assert.notEqual((await (await call('/church-link',{renew:true},cookie)).json()).token,link.token);
 assert.equal((await call('/church-link',{renew:'yes'},cookie)).status,400);
});
