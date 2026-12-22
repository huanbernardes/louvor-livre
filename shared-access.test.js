import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {createBandHandler} from './band-server.js';
test('shared writes require the responsible leader; public reads remain available and denials never change data',async()=>{
 const song={id:'s',title:'Teste',artist:'Equipe',version:'main',target:'C',versions:{main:{key:'C',pre:'<b>C</b>'}}},tokens=['a','b','c'].map(c=>c.repeat(48));
 const database={format:1,churchHomeBandId:'home',users:[{id:'owner',bandId:'home'},{id:'member',bandId:'home'},{id:'foreign',bandId:'other'}],bands:[{id:'home',leader:'owner',revision:1,state:{songs:[song],plans:[],people:[]}},{id:'other',leader:'foreign',state:{songs:[],plans:[],people:[]}}],media:[],sessions:Object.fromEntries(tokens.map((token,i)=>[createHash('sha256').update(token).digest('hex'),{userId:['owner','member','foreign'][i],expires:Date.now()+100000}]))};
 let writes=0;const before=structuredClone(database),handler=await createBandHandler({storage:{load:async()=>database,transaction:async()=>{writes++;throw Error('unexpected write')}}});
 const routes=['/open-songs/s','/open-songs/s/tone','/open-songs/s/capo','/open-songs/s/mix','/open-plans/p','/open-song-sync/s','/open-plan-sync/p','/open-sync/s','/open-history/songs/s','/open-import/start'];
 for(const route of routes)for(const [token,status] of [[null,401],[tokens[1],403],[tokens[2],403]]){const result=await handler(new Request('https://louvor.test/api/band'+route,{method:'POST',headers:{origin:'https://louvor.test',...(token?{cookie:'louvor_session='+token}:{})}}));assert.equal(result.status,status,route)}
 const read=await handler(new Request('https://louvor.test/api/band/church/home/song/s'));assert.equal(read.status,200);
 assert.equal(writes,0);assert.deepEqual(database,before);
});
