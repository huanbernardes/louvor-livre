import test from 'node:test';import assert from 'node:assert/strict';import {createBandHandler} from './band-server.js';
function fixture(){let database={format:1,users:[{id:'owner',email:'owner@example.com',name:'Responsável',bandId:'home'}],bands:[{id:'home',name:'Igreja',leader:'owner',revision:1,state:{format:3,songs:[],plans:[],people:[]}}],media:[],churchHomeBandId:'home'};const identities={owner:{id:'auth-owner',email:'owner@example.com',email_confirmed_at:'2026-12-22',user_metadata:{name:'Responsável'}},normal:{id:'auth-normal',email:'normal@example.com',email_confirmed_at:'2026-12-22',user_metadata:{role:'admin',name:'Músico'}}};const provider={login:async email=>email==='owner@example.com'?identities.owner:identities.normal,signup:async()=>({user:identities.normal,session:null}),user:async token=>token==='verified'?identities.normal:{...identities.normal,email_confirmed_at:null}};const storage={load:async()=>structuredClone(database),transaction:async change=>{const next=structuredClone(database),value=await change(next);database=next;return {database:next,value}}};return {storage,provider,get database(){return database}}}
test('Supabase identities preserve the existing administrator and cannot promote a normal signup through metadata',async()=>{
 const f=fixture(),handler=await createBandHandler({storage:f.storage,authProvider:f.provider}),call=(route,body,cookie)=>handler(new Request('https://louvor.test/api/band'+route,{method:'POST',headers:{origin:'https://louvor.test','content-type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(body)}));
 const owner=await call('/login',{email:'owner@example.com',password:'password-valid'});assert.equal(owner.status,200);const view=await owner.json();assert.equal(view.user.id,'owner');assert.equal(view.role,'leader');assert.equal(view.capabilities.editChurch,true);
 assert.equal((await call('/account/signup',{email:'owner@example.com',password:'password-valid',name:'Outra pessoa'})).status,409);
 const signup=await call('/account/signup',{email:'normal@example.com',password:'password-valid',name:'Músico',role:'admin'});assert.equal(signup.status,201);assert.equal((await signup.json()).confirmationRequired,true);assert.equal(signup.headers.get('set-cookie'),null);
 const normal=await call('/account/exchange',{accessToken:'verified'}),member=await normal.json();assert.equal(member.role,'member');assert.equal(member.capabilities.editChurch,false);const cookie=normal.headers.get('set-cookie').split(';')[0];const edit=await call('/open-plans',{title:'Não autorizado'},cookie);assert.equal(edit.status,403);assert.equal(f.database.bands[0].leader,'owner');assert.equal(f.database.users.length,2);
 assert.equal((await call('/account/exchange',{accessToken:'unconfirmed'})).status,401);
});
test('an additional administrator signs in through the regular login and can edit the church collection',async()=>{
 const f=fixture();
 await f.storage.transaction(next=>{
  next.users.push({id:'admin',email:'normal@example.com',authUserId:'auth-normal',name:'Administrador',bandId:'home'});
  next.bands[0].adminIds=['admin'];
 });
 const handler=await createBandHandler({storage:f.storage,authProvider:f.provider});
 const call=(route,body,cookie)=>handler(new Request('https://louvor.test/api/band'+route,{method:'POST',headers:{origin:'https://louvor.test','content-type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(body)}));
 const login=await call('/login',{email:'normal@example.com',password:'password-valid'});
 assert.equal(login.status,200);
 const profile=await login.json();
 assert.equal(profile.role,'leader');
 assert.equal(profile.capabilities.editChurch,true);
 const cookie=login.headers.get('set-cookie').split(';')[0];
 const created=await call('/open-plans',{title:'Ensaio',type:'Ensaio',date:'2027-01-01',time:'19:00',items:[]},cookie);
 assert.equal(created.status,201);
 assert.equal(f.database.bands[0].leader,'owner');
});
