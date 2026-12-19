import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./cult-audio.js',import.meta.url),'utf8');
const {prepareCult,cultAudioCache}=vm.runInNewContext(source+'\n({prepareCult,cultAudioCache})',{Blob,Response,URL,DOMException,location:{origin:'https://louvor.test'}});
const item=(id,songId=id)=>({id,songId,audioCount:1,materials:{chart:{ready:true},key:{ready:true},capo:{ready:true},audio:{missing:0}}});
function fixture(items=[item('a'),item('repeat','a'),item('b')]){
 const plan={id:'p',items},cache=new Map(),calls=[],controller=new AbortController(),manifestCalls=[];
 const records={a:[{id:'one',name:'Piano',size:3}],b:[{id:'two',name:'Click',size:3}]};
 const deps={manifest:async id=>{manifestCalls.push(id);return {records:records[id]||[]}},read:async r=>cache.get(r.id),download:async(r,signal,progress)=>{calls.push(r.id);progress(3,3);return new Blob(['abc'])},verify:async()=>{},save:async(r,blob)=>cache.set(r.id,blob),refreshPlan:async()=>plan,update:()=>{}};
 return {plan,cache,calls,controller,records,deps,manifestCalls,run:opts=>prepareCult(plan,deps,controller.signal,opts)};
}
test('prepares unique songs in saved order, verifies files and reuses them on retry and inspection',async()=>{
 const f=fixture(),verified=[];f.deps.verify=async blob=>verified.push(await blob.text());
 assert.equal((await f.run()).ready,true);assert.deepEqual(f.calls,['one','two']);assert.deepEqual(verified,['abc','abc']);
 assert.equal((await f.run({inspect:true})).ready,true);assert.deepEqual(f.calls,['one','two']);
 assert.deepEqual(f.plan.items.map(i=>i.id),['a','repeat','b']);
 const fresh=fixture();const inspected=await fresh.run({inspect:true});assert.equal(inspected.ready,false);assert.equal(inspected.states.get('a').state,'waiting');assert.equal(fresh.calls.length,0);
});
test('never marks broken, truncated, missing or unverified audio ready and retries only failures',async()=>{
 const f=fixture([item('a'),item('b')]);f.deps.download=async r=>new Blob([r.id==='one'?'abc':'a']);
 const first=await f.run();assert.equal(first.ready,false);assert.equal(first.states.get('a').state,'ready');assert.equal(first.states.get('b').state,'error');assert.equal(f.cache.has('two'),false);
 f.deps.download=async r=>{f.calls.push(r.id);return new Blob(['abc'])};assert.equal((await f.run()).ready,true);assert.deepEqual(f.calls,['two']);
 const bad=fixture([item('a')]);bad.deps.verify=async()=>{throw Error('Formato inválido')};assert.equal((await bad.run()).ready,false);assert.equal(bad.cache.size,0);
 bad.deps.verify=async()=>{};bad.deps.save=async()=>{throw Error('Sem espaço')};assert.equal((await bad.run()).ready,false);
 const missing=fixture([item('a')]);missing.plan.items[0].materials.audio.missing=1;assert.equal((await missing.run()).ready,false);assert.equal(missing.calls.length,0);
});
test('live songs are explicit, empty plans are not ready and stale plans or tracks cannot be certified',async()=>{
 const live=fixture([item('live')]);live.plan.items[0].audioCount=0;assert.equal((await live.run()).states.get('live').state,'live');assert.equal((await live.run()).ready,true);
 const empty=fixture([]);assert.equal((await empty.run()).ready,false);
 const stale=fixture();stale.deps.refreshPlan=async()=>({...stale.plan,items:[]});await assert.rejects(stale.run(),/mudaram/);
 const changed=fixture([item('a')]);let n=0;changed.deps.manifest=async()=>({records:++n===1?changed.records.a:[]});assert.equal((await changed.run()).ready,false);
 const unavailable=fixture([item('a')]);unavailable.records.a=[];assert.equal((await unavailable.run()).ready,false);
});
test('cancellation prevents verification and cache writes for unfinished downloads',async()=>{
 const f=fixture();let verified=0;f.deps.download=async()=>{f.controller.abort();return new Blob(['abc'])};f.deps.verify=async()=>verified++;
 await assert.rejects(f.run(),{name:'AbortError'});assert.equal(f.cache.size,0);assert.equal(verified,0);
});
test('prepared cache validates sizes and verified marker and clears only its own cache',async()=>{
 const store=new Map(),deleted=[];
 const adapter={keys:async()=>[...store.keys()].map(url=>({url:new URL(url,'https://louvor.test').href})),match:async key=>store.get(typeof key==='string'?key:new URL(key.url).pathname+new URL(key.url).search)?.clone(),put:async(key,value)=>store.set(key,value)};
 const {cultAudioCache:cache}=vm.runInNewContext(source+'\n({cultAudioCache})',{Blob,Response,URL,DOMException,location:{origin:'https://louvor.test'},caches:{open:async name=>{assert.equal(name,cultAudioCache.name);return adapter},delete:async name=>deleted.push(name)}});
 const record={id:'one',size:3};assert.equal(await cache.read(record),null);await cache.save(record,new Blob(['abc']));assert.equal(await (await cache.read(record)).text(),'abc');
 assert.equal(await cache.read({...record,size:4}),null);
 store.set(cache.key(record),new Response('abc'));assert.equal(await cache.read(record),null);
 cache.limit=2;await assert.rejects(cache.save(record,new Blob(['abc'])),/limite/);
 await cache.clear();assert.deepEqual(deleted,[cache.name]);
});
test('shared studio reuses prepared blobs and falls back to downloading if storage is unavailable',async()=>{
 const studioSource=readFileSync(new URL('./studio.js',import.meta.url),'utf8');let downloads=0;
 const blob=new Blob(['abc']),context={cultAudioCache:{read:async()=>blob},fetch:async()=>{downloads++;return {ok:true,blob:async()=>blob}}};
 const studioBlob=vm.runInNewContext(studioSource+'\nstudioBlob',context),record={id:'one',size:3,shared:true,audioUrl:'/api/band/church/home/audio/one'};
 assert.equal(await studioBlob(record),blob);assert.equal(downloads,0);
 context.cultAudioCache.read=async()=>{throw Error('Storage unavailable')};assert.equal(await studioBlob(record),blob);assert.equal(downloads,1);
});
