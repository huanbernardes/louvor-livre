import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createBandHandler} from './band-server.js';

test('only the owner publishes; visitors can read the persisted song and its audio',async t=>{
 const directory=await mkdtemp(path.join(tmpdir(),'louvor-public-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const options={directory,ownerKey:'disposable-owner-key'};
 let handler=await createBandHandler(options);
 const origin='http://localhost';
 const request=(route='',method='GET',body,key)=>handler(new Request(origin+'/api/band/catalog'+route,{
  method,headers:{origin,...(key?{authorization:'Bearer '+key}:{})},
  body:Buffer.isBuffer(body)?body:JSON.stringify(body)
 }));
 const audio=Buffer.from('test audio'),hash=createHash('sha256').update(audio).digest('hex');
 const song={id:'sample',title:'Amostra',artist:'Teste',chart:'C    G',key:'C',tracks:[{name:'Voz',hash,size:audio.length}]};
 assert.equal((await request('/publish','POST',song)).status,403);
 assert.equal((await request('/prepare','POST',song.tracks[0],'wrong')).status,403);
 assert.equal((await request('/publish','POST',song,options.ownerKey)).status,409);
 assert.deepEqual(await (await request()).json(),[]);
 assert.equal((await request('/upload/'+hash,'PUT',audio,options.ownerKey)).status,200);
 assert.equal((await request('/audio/'+hash)).status,404);
 assert.equal((await request('/publish','POST',song,options.ownerKey)).status,200);
 handler=await createBandHandler(options);
 assert.deepEqual(await (await request()).json(),[{id:'sample',title:'Amostra',artist:'Teste',key:'C',kind:'chart'}]);
 assert.equal((await (await request('/song/sample')).json()).chart,song.chart);
 assert.deepEqual(Buffer.from(await (await request('/audio/'+hash)).arrayBuffer()),audio);
 assert.equal((await request('/publish','POST',{...song,title:'Atualizada'},options.ownerKey)).status,200);
 assert.equal((await (await request()).json()).length,1);
});
