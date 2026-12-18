import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createCifralizeImporter,parseCifralizeChart} from './cifralize-server.js';
import {createBandHandler} from './band-server.js';

const address='https://www.cifralize.com.br/equipe/ensaio';
const fixture='<h1>Ensaio</h1><a href="/equipe">Equipe</a><p>Tom: G</p><div class="chords-display"><span class="chord-section">[Verso]</span>\n  <span class="chord">G9</span>    <span class="chord">D/F#</span>\nCoração &amp; vozes em união<br>Fim<script>ignorar()</script></div><footer>Fora da cifra</footer>';

test('HTML import preserves lyrics and chord columns without scripts, navigation or iframe',()=>{
 const row=parseCifralizeChart(fixture,address);
 assert.equal(row.chart,'[Verso]\n  G9    D/F#\nCoração & vozes em união\nFim');
 assert.equal(row.key,'G');assert.equal(row.target,'G');assert.equal(row.artist,'Equipe');assert.equal(row.chords,2);
 assert.throws(()=>parseCifralizeChart('<h1>Entre para continuar</h1>',address),/bloco/);
 assert.throws(()=>parseCifralizeChart(fixture,'https://outro.test/equipe/ensaio'),/Cifralize/);
 assert.throws(()=>parseCifralizeChart(fixture.replace('Tom: G','Tom: indefinido'),address),/tom/);
});

test('automatic match chooses the requested artist, deduplicates URLs and retains the full chart',async()=>{
 const candidates={songs:[{title:'Ensaio',artist_name:'Outro artista',key:'G',url:'/outro/ensaio'},
  {title:'Ensaio',artist_name:'Equipe',key:'G',url:'/equipe/ensaio'},
  {title:'Ensaio',artist_name:'Equipe',key:'G',url:'/equipe/ensaio'}]};
 const importer=createCifralizeImporter({fetcher:async url=>String(url).includes('/search?')?Response.json(candidates):new Response(fixture,{headers:{'content-type':'text/html'}})});
 assert.equal((await importer.search('Ensaio')).length,2);
 const row=await importer.resolve({title:'Ensaio',artist:'Equipe'});assert.equal(row.chart,parseCifralizeChart(fixture,address).chart);
 await assert.rejects(()=>importer.resolve({title:'Ensaio',artist:'Ausente'}),/correspondência/);
 await assert.rejects(()=>importer.chart('http://127.0.0.1/secreto'),/Cifralize/);
});

test('redirects cannot send the importer to another provider or an internal network',async()=>{
 let calls=0;const importer=createCifralizeImporter({fetcher:async()=>{calls++;return new Response(null,{status:302,headers:{location:'http://127.0.0.1/private'}})}});
 await assert.rejects(()=>importer.search('Ensaio'),/Cifralize/);assert.equal(calls,1);
});

test('private acquisition requires a leader online; only explicitly enabled loopback permits local use',async t=>{
 const directory=await mkdtemp(path.join(os.tmpdir(),'louvor-source-test-'));
 t.after(async()=>{if(!path.resolve(directory).startsWith(path.resolve(os.tmpdir())+path.sep)||!path.basename(directory).startsWith('louvor-source-test-'))throw Error('Diretório inesperado.');await rm(directory,{recursive:true,force:true})});
 const importer={search:async()=>[{title:'Ensaio',artist:'Equipe',url:address}],chart:async()=>parseCifralizeChart(fixture,address),repertoire:()=>[]};
 const handler=await createBandHandler({directory,cifralize:importer});
 const call=(route,method='GET',body,cookie='',ip='127.0.0.1')=>handler(new Request('http://localhost/api/band'+route,{method,headers:{origin:'http://localhost',cookie,'x-client-ip':ip},body:body?JSON.stringify(body):undefined}));
 assert.equal((await call('/cifralize/search?q=Ensaio')).status,401);
 const owner=await call('/register','POST',{name:'Responsável',email:'source@example.test',password:'senha-disponivel-test',bandName:'Teste'});
 const ownerCookie=owner.headers.get('set-cookie').split(';')[0],session=await owner.json();
 const member=await call('/register','POST',{name:'Integrante',email:'source-member@example.test',password:'senha-disponivel-test',invite:session.band.invite});
 assert.equal((await call('/cifralize/search?q=Ensaio','GET',undefined,member.headers.get('set-cookie').split(';')[0])).status,403);
 const answer=await call('/cifralize/chart','POST',{url:address},ownerCookie);assert.equal(answer.status,200);assert.match(answer.headers.get('cache-control'),/private.*no-store/);assert.equal((await answer.json()).chart,parseCifralizeChart(fixture,address).chart);
 const local=await createBandHandler({directory,cifralize:importer,allowLocalCifralize:true});
 const localCall=ip=>local(new Request('http://localhost/api/band/cifralize/search?q=Ensaio',{headers:{'x-client-ip':ip}}));
 assert.equal((await localCall('127.0.0.1')).status,200);assert.equal((await localCall('203.0.113.5')).status,401);
});
