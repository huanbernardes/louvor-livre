import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {IDBFactory} from 'fake-indexeddb';
import {createEditorHandler as createBandHandler} from './test-editor-helper.js';
const source=['cult-offline.js','cult-sync.js','cult-plan-sync.js'].map(name=>readFileSync(new URL(name,import.meta.url),'utf8')).join('\n');
async function fixture(){
 const songs=['a','b','c'].map(id=>({id,title:'Música '+id,artist:'Equipe',path:'',tag:'',version:'main',target:'D',capo:2,versions:{main:{key:'C',pre:'<b>C</b>\nTexto de teste'}},studio:{sections:[]}}));
 const plan={id:'existing',title:'Culto original',date:'2026-12-20',time:'19:00',type:'Culto',notes:'Nota privada',team:['person'],items:[{id:'one',songId:'a',version:'main',key:'G',note:'Entrada privada'},{id:'two',songId:'b',version:'main',key:'D',note:''}]};
 let database={format:1,users:[],media:[],churchHomeBandId:'church',bands:[{id:'church',revision:1,state:{format:3,songs,plans:[plan],people:[{id:'person',name:'Pessoa privada',role:'Voz'}]}}]};
 const storage={load:async()=>structuredClone(database),transaction:async fn=>{const next=structuredClone(database),value=await fn(next);database=next;return {database:next,value}}};
 const handler=await createBandHandler({storage}),idb=new IDBFactory();let transport,network=true;
 const call=async(route,data)=>handler(new Request('https://louvor.test/api/band'+route,{method:data?'POST':'GET',headers:{origin:'https://louvor.test','content-type':'application/json'},body:data?JSON.stringify(data):undefined}));
 const make=()=>{const env=vm.createContext({indexedDB:idb,DOMException,Date,Error,TypeError,crypto,structuredClone,navigator:{onLine:false},fetch:async(url,options={})=>{if(!network)throw new TypeError('Offline');if(transport)return transport(url,options);return call(url.replace('/api/band',''),options.body?JSON.parse(options.body):undefined)}});return {...vm.runInContext(source+'\n({cultOffline,cultSync,cultPlanSync,cultRead})',env),env};};
 const client=make(),initial=await (await call('/open-plans')).json();await client.cultPlanSync.remember(initial);
 const reader=await (await call('/church/home/song/a')).json(),studio=await (await call('/church/home/studio/a')).json();await client.cultOffline.save({id:plan.id,plan:initial.plans[0],choices:initial.songs,songs:[{id:'a',reader,studio}],savedAt:Date.now()});
 return {...client,initial,make,call,get db(){return database},change:fn=>fn(database),transport:value=>transport=value,network:value=>network=value};
}
const input=(title='Repertório offline')=>({title,date:'2026-12-21',time:'18:30',type:'Ensaio',items:[{id:'b-first',songId:'b'},{id:'a-middle',songId:'a'},{id:'b-repeat',songId:'b'}]});
test('offline creation, additions and ordering survive reload and synchronize as one stable repertoire',async()=>{
 const f=await fixture(),created=await f.cultPlanSync.queue(null,input(),f.initial.songs),reload=f.make();
 let local=(await reload.cultRead('/open-plans/'+created.id)).data;assert.equal(local.plan.id,created.id);assert.deepEqual(Array.from(local.plan.items,i=>i.songId),['b','a','b']);
 const edit={...local.plan,title:'Versão final',items:[local.plan.items[2],local.plan.items[1],local.plan.items[0]]};await reload.cultPlanSync.queue(local.plan,edit,local.songs);
 const again=f.make();again.env.navigator.onLine=true;await again.cultSync.sync();assert.equal((await again.cultSync.list()).length,0);
 const plan=f.db.bands[0].state.plans.find(p=>p.id===created.id);assert.equal(plan.title,'Versão final');assert.deepEqual(plan.items.map(i=>i.id),['b-repeat','a-middle','b-first']);assert.equal(f.db.bands[0].state.plans.length,2);assert.equal(f.db.users.length,1);
 const cached=(await again.cultOffline.lookup('/open-plans/'+created.id)).data.plan;assert.equal(cached.title,'Versão final');assert.equal(typeof cached.revision,'string');
 const offlineSong=await again.cultOffline.lookup('/church/home/song/a',created.id);assert.equal(offlineSong.data.target,'D');
 assert.equal(await again.cultOffline.lookup('/church/home/studio/c',created.id),null);
});
test('editing a shared repertoire preserves private scheduling fields and existing item identities',async()=>{
 const f=await fixture(),plan=f.initial.plans[0];await f.cultPlanSync.queue(plan,{...plan,title:'Ensaio editado',items:[plan.items[1],{id:'repeat',songId:'a'},plan.items[0]]},f.initial.songs);f.env.navigator.onLine=true;await f.cultSync.sync();
 const saved=f.db.bands[0].state.plans[0];assert.equal(saved.notes,'Nota privada');assert.deepEqual(saved.team,['person']);assert.equal(saved.items[2].note,'Entrada privada');assert.equal(saved.items[2].key,'G');assert.deepEqual(saved.items.map(i=>i.id),['two','repeat','one']);assert.equal(f.db.bands[0].recoveryHistory[0].kind,'plans');
 const visible=await (await f.call('/open-plans/existing')).json();for(const secret of ['Nota privada','Pessoa privada','Entrada privada'])assert.equal(JSON.stringify(visible).includes(secret),false);
});
test('a lost create acknowledgement retries without duplicate plans, items or history',async()=>{
 const f=await fixture(),created=await f.cultPlanSync.queue(null,input(),f.initial.songs);f.transport(async(url,options)=>{await f.call(url.replace('/api/band',''),JSON.parse(options.body));throw new TypeError('Lost acknowledgement')});f.env.navigator.onLine=true;await f.cultSync.sync();assert.equal((await f.cultSync.list()).length,1);
 f.transport(null);const reload=f.make();reload.env.navigator.onLine=true;await reload.cultSync.sync();assert.equal((await reload.cultSync.list()).length,0);assert.equal(f.db.bands[0].state.plans.filter(p=>p.id===created.id).length,1);assert.equal(f.db.bands[0].recoveryHistory,undefined);
});
test('a newer local edit during create survives the acknowledgement and then updates the same server plan',async()=>{
 const f=await fixture(),created=await f.cultPlanSync.queue(null,input(),f.initial.songs);let release,entered;const start=new Promise(r=>entered=r);
 f.transport(async(url,options)=>{const response=await f.call(url.replace('/api/band',''),JSON.parse(options.body));entered();await new Promise(r=>release=r);return response});f.env.navigator.onLine=true;const sync=f.cultSync.sync();await start;
 const local=(await f.cultRead('/open-plans/'+created.id)).data;await f.cultPlanSync.queue(local.plan,{...local.plan,title:'Nova edição durante envio'},local.songs);release();await sync;
 assert.equal((await f.cultSync.list())[0].value.title,'Nova edição durante envio');assert.equal(typeof (await f.cultSync.list())[0].baseRevision,'string');f.transport(null);await f.cultSync.sync();assert.equal((await f.cultSync.list()).length,0);assert.equal(f.db.bands[0].state.plans.find(p=>p.id===created.id).title,'Nova edição durante envio');
});
test('remote order conflicts preserve both versions and can produce a new copy instead of overwriting',async()=>{
 const f=await fixture(),plan=f.initial.plans[0];await f.cultPlanSync.queue(plan,{...plan,title:'Minha ordem',items:plan.items.slice().reverse()},f.initial.songs);f.change(db=>{db.bands[0].state.plans[0].title='Ordem da outra pessoa';});f.env.navigator.onLine=true;await f.cultSync.sync();
 const pending=(await f.cultSync.list())[0];assert.equal(pending.state,'conflict');assert.equal(pending.remote.title,'Ordem da outra pessoa');assert.equal(pending.value.title,'Minha ordem');
 f.env.navigator.onLine=false;const copy=await f.cultPlanSync.copy(pending);await f.cultSync.resolve(pending.id,'remote',pending.opId);assert.equal((await f.cultSync.list('archive'))[0].value.title,'Minha ordem');f.env.navigator.onLine=true;await f.cultSync.sync();
 assert.equal(f.db.bands[0].state.plans[0].title,'Ordem da outra pessoa');assert.equal(f.db.bands[0].state.plans.find(p=>p.id===copy.id).title,'Minha ordem (cópia)');assert.deepEqual(f.db.bands[0].state.plans.find(p=>p.id===copy.id).items.map(i=>i.songId),['b','a']);
});
test('two local editors never silently overwrite a newer draft; saving a copy preserves the stale form',async()=>{
 const f=await fixture(),plan=f.initial.plans[0];await f.cultPlanSync.queue(plan,{...plan,title:'Primeira aba'},f.initial.songs);
 await assert.rejects(f.cultPlanSync.queue(plan,{...plan,title:'Segunda aba'},f.initial.songs),/outra aba/);assert.equal((await f.cultSync.list())[0].value.title,'Primeira aba');
 const copy=await f.cultPlanSync.queue(null,{...plan,title:'Segunda aba'},f.initial.songs);assert.notEqual(copy.id,plan.id);assert.equal((await f.cultSync.list()).length,2);
});
test('a missing song blocks sync without losing the draft and the editor can remove it and retry',async()=>{
 const f=await fixture(),created=await f.cultPlanSync.queue(null,{...input(),items:[{id:'gone',songId:'removed'},{id:'kept',songId:'a'}]},f.initial.songs);f.env.navigator.onLine=true;await f.cultSync.sync();assert.equal((await f.cultSync.list())[0].state,'blocked');
 f.env.navigator.onLine=false;const local=(await f.cultRead('/open-plans/'+created.id)).data;assert.equal(local.plan.items.length,2);await f.cultPlanSync.queue(local.plan,{...local.plan,items:local.plan.items.slice(1)},local.songs);f.env.navigator.onLine=true;await f.cultSync.sync();assert.equal((await f.cultSync.list()).length,0);assert.equal(f.db.bands[0].state.plans.find(p=>p.id===created.id).items[0].id,'kept');
});
test('repertoire metadata editing keeps the tuning of prepared material until the material is updated',async()=>{
 const f=await fixture(),metadata=structuredClone(f.initial);metadata.songs[0].key='F#';metadata.songs[0].capo=5;metadata.plans[0].items[0].key='F#';metadata.plans[0].items[0].capo=5;await f.cultPlanSync.remember(metadata);
 let view=(await f.cultOffline.lookup('/open-plans/existing')).data;assert.equal(view.plan.items[0].key,'D');assert.equal(view.plan.items[0].capo,2);
 await f.cultPlanSync.queue(view.plan,{...view.plan,title:'Título offline'},view.songs);view=(await f.cultOffline.lookup('/open-plans/existing')).data;assert.equal(view.plan.items[0].key,'D');assert.equal((await f.cultOffline.lookup('/church/home/song/a','existing')).data.target,'D');
});
test('upgrading offline storage keeps prepared plans and pending settings',async()=>{
 const indexedDB=new IDBFactory();await new Promise((resolve,reject)=>{const r=indexedDB.open('louvor-cult-offline',2);r.onupgradeneeded=()=>{for(const name of ['plans','changes','heads','archive'])r.result.createObjectStore(name,{keyPath:'id'})};r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,tx=db.transaction(['plans','changes'],'readwrite');tx.objectStore('plans').put({id:'keep',songs:[],choices:[],plan:{id:'keep',items:[]},savedAt:1});tx.objectStore('changes').put({id:'s/tone/',kind:'tone',songId:'s',value:'D',state:'pending'});tx.oncomplete=()=>{db.close();resolve()}}});
 const env=vm.createContext({indexedDB,DOMException,Error,Date,crypto,structuredClone,navigator:{onLine:false}}),api=vm.runInContext(source+'\n({cultOffline,cultSync})',env);assert.equal((await api.cultOffline.all())[0].id,'keep');assert.equal((await api.cultSync.list())[0].value,'D');assert.equal((await api.cultSync.list('drafts')).length,0);assert.equal((await api.cultSync.list('catalog')).length,0);
});
test('late acknowledgements cannot replace a newer confirmed plan or the remote version chosen in a conflict',async()=>{
 const f=await fixture();await f.cultPlanSync.queue(f.initial.plans[0],{...f.initial.plans[0],title:'Primeira edição'},f.initial.songs);const first=(await f.cultSync.list())[0];f.env.navigator.onLine=true;await f.cultSync.sync();const accepted=(await (await f.call('/open-plans/existing')).json()).plan,oldResult={status:'applied',value:accepted,revision:accepted.revision,serverRevision:f.db.bands[0].revision};
 f.env.navigator.onLine=false;await f.cultPlanSync.queue(accepted,{...accepted,title:'Minha segunda edição'},f.initial.songs);f.change(db=>{db.bands[0].state.plans[0].title='Versão do site escolhida';db.bands[0].revision++});f.env.navigator.onLine=true;await f.cultSync.sync();const conflict=(await f.cultSync.list())[0];await f.cultSync.resolve(conflict.id,'remote',conflict.opId);
 await f.cultSync.acknowledge(first,oldResult);assert.equal((await f.cultOffline.lookup('/open-plans/existing')).data.plan.title,'Versão do site escolhida');assert.equal((await f.cultSync.list('archive'))[0].value.title,'Minha segunda edição');
});
