import {createBandHandler} from '../band-server.js';
import {createCloudStorage} from '../cloud-storage.js';
import {createSupabaseAuth} from '../supabase-auth.js';
import worker from '../dist/server/index.js';
export default {
 async fetch(original){
  try{
   const url=new URL(original.url),route=url.searchParams.get('path');
   if(route){url.pathname='/api/'+route;url.searchParams.delete('path')}
   const headers=new Headers(original.headers);headers.set('x-client-ip',headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim()||'unknown');
   const request=new Request(url,{method:original.method,headers,body:['GET','HEAD'].includes(original.method)?undefined:original.body,duplex:'half'});
   if(url.pathname==='/api/health')return Response.json({ok:true,bandConfigured:Boolean(process.env.SUPABASE_URL&&process.env.SUPABASE_SERVICE_ROLE_KEY)},{headers:{'cache-control':'no-store'}});
   const storage=createCloudStorage(),band=await createBandHandler({storage,authProvider:createSupabaseAuth()});
   let answer;
   if(url.pathname==='/api/guia'){
    if(request.method==='POST'){const session=await band(new Request(new URL('/api/band/session',url),{headers}));if(!session.ok)return session}
    answer=await worker.fetch(request,process.env);
   }else answer=await band(request);
   if(!answer)return Response.json({error:'Recurso não encontrado.'},{status:404});
   const responseHeaders=new Headers(answer.headers);responseHeaders.set('x-content-type-options','nosniff');responseHeaders.set('referrer-policy','same-origin');return new Response(answer.body,{status:answer.status,headers:responseHeaders});
  }catch(e){return Response.json({error:e.status?e.message:'Não foi possível acessar a banda online.'},{status:e.status||503,headers:{'cache-control':'no-store'}})}
 }
};
