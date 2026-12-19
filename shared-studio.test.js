import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

test('shared studio fetches song and audio without a session and never uses local audio or band credentials',async()=>{
 const song={id:'online',title:'Multitrack online',versions:{main:{key:'C',pre:'C'}}},calls=[],opened=[],owner={isConnected:true},blob=new Blob(['audio']);
 const context=vm.createContext({navigator:{onLine:true},music:()=>undefined,node:()=>owner,main:{replaceChildren(){}},legacyReactPage:fn=>fn(),studioPage:s=>opened.push(s),$:()=>null,fetch:async(url,options)=>{calls.push({url,options});return {ok:true,status:200,json:async()=>({song,records:[{id:'piano',name:'Piano.wav',approved:true}],guideValid:true,songs:[{id:song.id,title:song.title}]}),blob:async()=>blob}}});
 vm.runInContext((await readFile(new URL('./cult-offline.js',import.meta.url),'utf8'))+'\n'+await readFile(new URL('./studio.js',import.meta.url),'utf8'),context);
 const api=vm.runInContext('({sharedStudioPage,studioTracks,studioBlob,studioMayRemove,studioMusic,refreshSavedStudioGuide})',context);
 await api.sharedStudioPage('online');assert.equal(opened[0],song);assert.equal(api.studioMusic('online'),song);
 const records=await api.studioTracks('online');assert.equal(records.length,1);assert.equal(records[0].shared,true);assert.equal(api.studioMayRemove(records[0],null),false);
 assert.equal(await api.studioBlob(records[0]),blob);
 const mix={tracks:[{id:'piano',buffer:{duration:10}}],offset:0,loop:null,mix(){}};api.refreshSavedStudioGuide(song,{mixer:mix,records:[]});assert.equal(mix.duration,10);
 assert.deepEqual(calls.map(c=>c.url),['/api/band/church/home/studio/online','/api/band/church/home/audio/piano']);
 assert.ok(calls.every(c=>c.options.credentials==='omit'));
});

test('a late shared studio response cannot replace a newer screen',async()=>{
 let resolve,opened=0;const owner={isConnected:true};
 const context=vm.createContext({navigator:{onLine:true},node:()=>owner,main:{replaceChildren(){}},legacyReactPage:fn=>fn(),studioPage:()=>opened++,fetch:()=>new Promise(r=>resolve=r)});
 vm.runInContext((await readFile(new URL('./cult-offline.js',import.meta.url),'utf8'))+'\n'+await readFile(new URL('./studio.js',import.meta.url),'utf8'),context);
 const pending=vm.runInContext("sharedStudioPage('old')",context);owner.isConnected=false;
 resolve({ok:true,json:async()=>({song:{id:'old'},records:[]})});await pending;assert.equal(opened,0);
});

test('repertoire studios verify the item and load a fresh independent mix for every song',async()=>{
 const owner={isConnected:true},opened=[],plan={id:'plan',title:'Culto',items:[{id:'first',songId:'a',audioCount:1},{id:'second',songId:'b',audioCount:1},{id:'repeat',songId:'a',audioCount:1}]};
 const env=vm.createContext({navigator:{onLine:true},music:()=>undefined,node:()=>owner,main:{replaceChildren(){}},legacyReactPage:fn=>fn(),studioPage:s=>opened.push(s.id),fetch:async url=>({ok:true,status:200,json:async()=>url.includes('open-plans')?{plan}:{song:{id:url.endsWith('/a')?'a':'b',studio:{mixOutput:url.endsWith('/a')?'split':'stereo',outputRevision:2}},records:[{id:url.endsWith('/a')?'track-a':'track-b',sharedMix:{volume:url.endsWith('/a')?.3:.7,mute:false,solo:false,monitorOnly:false,pan:0}}]}})});
 vm.runInContext((await readFile(new URL('./cult-offline.js',import.meta.url),'utf8'))+'\n'+await readFile(new URL('./studio.js',import.meta.url),'utf8'),env);
 const load=vm.runInContext('sharedStudioPage',env);
 await load('a',undefined,{planId:'plan',itemId:'repeat'});
 const a=vm.runInContext('sharedStudio',env);assert.equal(a.repertoire.itemId,'repeat');assert.equal(a.records[0].sharedMix.volume,.3);assert.equal(a.song.studio.mixOutput,'split');
 await load('b',undefined,{planId:'plan',itemId:'second'});
 const b=vm.runInContext('sharedStudio',env);assert.equal(b.records[0].sharedMix.volume,.7);assert.equal(b.song.studio.mixOutput,'stereo');assert.equal(a.records[0].sharedMix.volume,.3);
 await load('a',undefined,{planId:'plan',itemId:'second'});assert.deepEqual(opened,['a','b']);assert.match(owner.textContent,/saiu do repertório/);
});
