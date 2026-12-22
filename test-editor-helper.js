// Authenticated test fixtures for the shared-editor routes. Never bundled.
import {createHash} from 'node:crypto';
import {createBandHandler} from './band-server.js';
const token='a'.repeat(48),hash=createHash('sha256').update(token).digest('hex');
function seed(database){
 const band=database.bands.find(b=>b.id===database.churchHomeBandId);if(!band)return database;
 band.leader||='fixture-editor';if(!database.users.some(u=>u.id===band.leader))database.users.push({id:band.leader,bandId:band.id,name:'Editor de teste',email:'editor@example.test'});
 database.sessions||={};database.sessions[hash]={userId:band.leader,expires:Date.now()+3600000};return database;
}
export async function createEditorHandler(options){
 const storage=options.storage,handler=await createBandHandler({...options,storage:{...storage,load:async()=>seed(await storage.load()),transaction:change=>storage.transaction(database=>change(seed(database)))}});
 return request=>{const headers=new Headers(request.headers);headers.set('cookie','louvor_session='+token);return handler(new Request(request,{headers}))};
}
