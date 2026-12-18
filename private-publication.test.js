import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogRequest} from './catalog-server.js';

test('public server refuses a private band chart even if an older client omits its source marker',async()=>{
 const song={id:'private',title:'Ensaio',artist:'Equipe',key:'G',chart:'G   D',tracks:[]};
 let written=false;
 const request=new Request('http://localhost/api/band/catalog/publish',{method:'POST',headers:{authorization:'Bearer disposable-publish-key'}});
 await assert.rejects(()=>catalogRequest({route:'/catalog/publish',method:'POST',request,database:{catalog:[],bands:[{state:{songs:[{...song,privateChartSource:{scope:'church-private'}}]}}]},transaction:()=>{written=true},ownerKey:'disposable-publish-key',body:async()=>song,json:Response.json}),error=>error.status===403&&/interno/.test(error.message));
 assert.equal(written,false);
});
