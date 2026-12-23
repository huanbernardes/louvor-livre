import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('./app.js',import.meta.url),'utf8');
const renderSource=app.slice(app.indexOf('function render(){'),app.indexOf("window.addEventListener('hashchange'"));
function route(page, parts=[], bandSession=null, song=null){
 const calls=[],classList={remove(){},toggle(){}};
 const context={query:()=>[page,...parts],main:{classList,insertAdjacentHTML(){}},bandSession,bandSnapshot:bandSession?{}:null,music:()=>song,plan:()=>null,labels:{inicio:'Início',louvores:'Louvores',musicas:'Músicas',cultos:'Repertórios',visao:'Início'},document:{body:{classList},querySelectorAll:()=>[]},$:()=>({classList}),location:{replace(){}},stopLessonAudio(){},stopMusicPractice(){},stopRehearsalScroll(){},storageFault:false,searchPage:()=>calls.push('search'),accountPage:()=>calls.push('account'),churchPage:(_token,id)=>calls.push(id?'church:'+id:'collection'),sharedPlansPage:(id,item)=>calls.push('shared:'+id+'/'+item),mountSongScreen:s=>calls.push('local:'+s.id),legacyReactPage:draw=>draw(),playlistFoldersPage:id=>calls.push('folders:'+(id||'')),reactAppPage:page=>calls.push(page||'inicio')};
 vm.runInNewContext(renderSource+'\nrender()',context);return calls;
}
test('anonymous home and its aliases open the home screen, while Buscar and old Louvores links open search',()=>{
 assert.deepEqual(route('inicio'),['inicio']);assert.deepEqual(route(''),['inicio']);assert.deepEqual(route('visao'),['visao']);assert.deepEqual(route('louvores'),['search']);assert.deepEqual(route('musicas'),['collection']);assert.deepEqual(route('buscar'),['search']);assert.deepEqual(route('conta'),['account']);
});
test('anonymous home loads the next shared encounters in order without replacing the local library',async()=>{
 const local={songs:[],plans:[{id:'local',date:'2099-01-01',time:'19:00',title:'Local example',items:[]}],people:[]},before=structuredClone(local),calls=[];
 const plans=[{id:'later',date:'2026-12-03',time:'19:00',items:[]},{id:'next',date:'2026-12-02',time:'19:00',items:[]},{id:'past',date:'2026-11-01',time:'19:00',items:[]}];
 const source=readFileSync(new URL('./app-pages-service.js',import.meta.url),'utf8');
 const editors=[];const model=vm.runInNewContext(source+"\ncreateAppPageModel('inicio')",{location:{protocol:'https:'},bandSession:null,bandSnapshot:null,nowDate:()=> '2026-12-01',sortedPlans:()=>local.plans,musicScope:()=> 'local',db:local,dateText:date=>date,personalPlaylists:()=>[],openSharedPlanEditor:(plan,songs)=>editors.push([plan,songs]),cultRead:async route=>{calls.push(route);return {data:{plans,songs:[]}}}});
 const upcoming=await model.loadUpcoming();assert.deepEqual(Array.from(upcoming,p=>p.id),['next','later']);assert.deepEqual(calls,['/open-plans']);assert.deepEqual(local,before);
 await model.createPlan();assert.equal(editors.length,1);assert.equal(editors[0][0],null);assert.equal(editors[0][1].length,0);assert.deepEqual(local,before);
});

test('explicit shared playback and missing private songs resolve the same way for an administrator',()=>{
 const admin={role:'leader',band:{name:'Banda'}};
 assert.deepEqual(route('cultos',['plan','musica','item'],admin),['shared:plan/item']);
 assert.deepEqual(route('musicas',['song'],admin),['church:song']);
 assert.deepEqual(route('musicas',['song'],admin,{id:'song'}),['local:song']);
 assert.deepEqual(route('cultos',[],admin),['cultos']);
});

test('personal folders live under Repertórios while older folder links remain valid',()=>{
 const admin={role:'leader',band:{name:'Banda'}};
 assert.deepEqual(route('cultos',['pastas']),['folders:']);
 assert.deepEqual(route('cultos',['pastas'],admin),['folders:']);
 assert.deepEqual(route('setlists'),['folders:']);
 assert.deepEqual(route('sequencia',['folder'],admin),['folders:folder']);
});
