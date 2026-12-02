import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCloudStorage} from './cloud-storage.js';
import {createBandHandler} from './band-server.js';
const config={SUPABASE_URL:'https://louvor-test.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'test-server-key'};
test('CAS da nuvem reaplica a alteração após conflito, sem perder a atualização concorrente',async()=>{
 let row={revision:0,payload:{count:0,other:false}},writes=0;
 const fetcher=async(url,options)=>{assert.equal(options.headers.apikey,'test-server-key');if(url.includes('louvor_store'))return Response.json([structuredClone(row)]);const body=JSON.parse(options.body);if(!writes++){row={revision:1,payload:{count:0,other:true}};return Response.json(false)}assert.equal(body.expected_revision,1);row={revision:2,payload:body.next_payload};return Response.json(true)};
 const storage=createCloudStorage(config,fetcher),result=await storage.transaction(next=>++next.count);assert.equal(result.database.count,1);assert.equal(result.database.other,true);assert.equal(result.value,1);
});
test('URLs privadas são assinadas para upload e download sem devolver chave de serviço',async()=>{
 const storage=createCloudStorage(config,async(url,options)=>{assert.equal(options.method,'POST');return Response.json(url.includes('/upload/sign/')?{url:'/object/upload/sign/louvor-audio/band/track.audio?token=upload-token'}:{signedURL:'/object/sign/louvor-audio/band/track.audio?token=download-token'})});
 const upload=await storage.signUpload('band/track.audio'),download=await storage.signDownload('band/track.audio');assert.match(upload,/\/storage\/v1\/object\/upload\/sign\//);assert.match(download,/token=download-token/);assert.ok(!upload.includes('test-server-key'));
});
test('banda serverless mantém sessão entre instâncias e só publica áudio após confirmar upload',async()=>{
 let database={format:1,users:[],bands:[],media:[]},queue=Promise.resolve(),uploaded=false;
 const storage={maximumAudioBytes:50_000_000,load:async()=>structuredClone(database),transaction(change){const work=queue.then(async()=>{const next=structuredClone(database),value=await change(next);database=next;return {database:next,value}});queue=work.catch(()=>{});return work},signUpload:async()=> 'https://storage.example.test/upload',stat:async()=>uploaded?{size:12,type:'audio/wav'}:null,signDownload:async()=> 'https://storage.example.test/download',remove:async()=>{}};
 async function call(path,method='GET',body,cookie=''){const handler=await createBandHandler({storage});const response=await handler(new Request('https://louvor.example.test/api/band'+path,{method,headers:{origin:'https://louvor.example.test',cookie,'content-type':'application/json','x-client-ip':'test-ip'},body:body?JSON.stringify(body):undefined}));return {status:response.status,body:response.status===302?null:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0],headers:response.headers}}
 const registered=await call('/register','POST',{name:'Teste',email:'test@example.test',password:'senha-teste-123',bandName:'Banda'});assert.equal(registered.status,201);assert.equal(registered.body.capabilities.directUploads,true);const cookie=registered.cookie;
 assert.equal((await call('/session','GET',null,cookie)).status,200);assert.ok(!JSON.stringify(database).includes(cookie.split('=')[1]));
 const snapshot=(await call('/state','GET',null,cookie)).body;snapshot.state.songs.push({id:'song',title:'Exemplo',artist:'Autor',tag:'',path:'',version:'main',target:'C',versions:{main:{key:'C',pre:'<b>C</b>'}}});assert.equal((await call('/state','PUT',{state:snapshot.state,revision:snapshot.revision},cookie)).status,200);
 const prepared=await call('/media/prepare','POST',{songId:'song',name:'test.wav',size:12,type:'audio/wav'},cookie);assert.equal(prepared.status,201);assert.equal((await call('/media?songId=song','GET',null,cookie)).body.length,0);assert.equal((await call('/media/complete','POST',{id:prepared.body.id},cookie)).status,400);
 uploaded=true;assert.equal((await call('/media/complete','POST',{id:prepared.body.id},cookie)).status,201);assert.equal((await call('/media?songId=song','GET',null,cookie)).body.length,1);const audio=await call('/audio/'+prepared.body.id,'GET',null,cookie);assert.equal(audio.status,302);assert.match(audio.headers.get('location'),/storage.example.test/);
 await call('/logout','POST',{},cookie);assert.equal((await call('/session','GET',null,cookie)).status,401);
});
