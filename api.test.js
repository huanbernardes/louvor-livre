import {test} from 'node:test';
import assert from 'node:assert/strict';
import api from './api/index.js';
test('adapter Vercel responde health e falha claramente quando nuvem não foi configurada',async()=>{
 const envUrl=process.env.SUPABASE_URL,envKey=process.env.SUPABASE_SERVICE_ROLE_KEY;delete process.env.SUPABASE_URL;delete process.env.SUPABASE_SERVICE_ROLE_KEY;
 try{const health=await api.fetch(new Request('https://louvor.vercel.app/api/index?path=health'));assert.equal((await health.json()).bandConfigured,false);const session=await api.fetch(new Request('https://louvor.vercel.app/api/index?path=band/session'));assert.equal(session.status,503);assert.match((await session.json()).error,/Supabase/)}finally{if(envUrl!==undefined)process.env.SUPABASE_URL=envUrl;if(envKey!==undefined)process.env.SUPABASE_SERVICE_ROLE_KEY=envKey}
});
