import test from 'node:test';
import assert from 'node:assert/strict';
import {printCollection} from './print-collection.js';
import {createBandHandler} from './band-server.js';
test('shared printing keeps current church tuning, capo, charts and repeated items without exposing internal notes',async()=>{
 const song={id:'a',title:'Canto de teste',artist:'Equipe',version:'simple',target:'G#',capo:3,versions:{main:{key:'C',pre:'<b>C</b>\nPrincipal',bandNotes:[{text:'nota secreta'}]},simple:{key:'D',pre:'<b>D</b>\nSimples'}},studio:{guide:{secret:'áudio privado'}}};
 const band={id:'church',state:{songs:[song],people:[{name:'Pessoa privada'}],plans:[{id:'p',title:'Culto',date:'2026-12-20',time:'19:00',type:'Culto',notes:'nota secreta',team:['secret'],items:[{id:'one',songId:'a',version:'main',key:'F',note:'nota secreta'},{id:'repeat',songId:'a',version:'main',key:'B',note:'nota secreta'}]}]}};
 const original=structuredClone(band),result=printCollection(band);assert.equal(result.songs[0].target,'G#');assert.equal(result.songs[0].capo,3);assert.equal(result.songs[0].versions.simple.pre,song.versions.simple.pre);
 assert.deepEqual(result.plans[0].items.map(i=>[i.id,i.version,i.key]),[['one','simple','G#'],['repeat','simple','G#']]);
 assert.equal(JSON.stringify(result).includes('privad'),false);assert.equal(JSON.stringify(result).includes('secreta'),false);assert.deepEqual(band,original);
 const database={format:1,users:[],media:[],churchHomeBandId:'church',bands:[band]};const handler=await createBandHandler({storage:{load:async()=>database}});
 const response=await handler(new Request('https://louvor.test/api/band/church/home/print'));assert.equal(response.status,200);assert.deepEqual(await response.json(),result);
});
