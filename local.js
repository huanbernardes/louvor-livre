import http from 'node:http';
import {spawn} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';
import worker from './dist/server/index.js';
import {createBandHandler} from './band-server.js';
export async function createLouvorServer(options={}){
 const band=await createBandHandler({...options,allowLocalCifralize:true});
 return http.createServer(async(req,res)=>{
  try{
   const allowedOrigin=options.publicOrigin||process.env.PUBLIC_ORIGIN;
   const host=req.headers.host||'';
   if(allowedOrigin&&new URL(allowedOrigin).host!==host){res.writeHead(403);res.end('Host não permitido.');return}
   if(!allowedOrigin&&!/^(localhost|127\.0\.0\.1|\[::1\]|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?$/.test(host)){res.writeHead(403);res.end('Configure PUBLIC_ORIGIN para este endereço.');return}
   const origin=allowedOrigin||'http://'+host;
   const isBody=['POST','PUT','PATCH','DELETE'].includes(req.method),chunks=[];let size=0;
   if(isBody){const limit=(req.url==='/api/band/media'||req.url.startsWith('/api/band/catalog/upload/'))?160*1024*1024:req.url.startsWith('/api/band/')?16*1024*1024:300000;for await(const chunk of req){size+=chunk.length;if(size>limit){res.writeHead(413);res.end('Arquivo grande demais.');return}chunks.push(chunk)}}
   const headers=new Headers();for(const [key,value] of Object.entries(req.headers))if(value!==undefined)headers.set(key,Array.isArray(value)?value.join(','):value);headers.set('x-client-ip',req.socket.remoteAddress||'local');
   const request=new Request(new URL(req.url,origin),{method:req.method,headers,body:isBody&&chunks.length?Buffer.concat(chunks):undefined});
   let answer;
   if(req.method==='GET'&&/^\/(?:[a-z0-9-]+\/[a-z0-9-]+)?$/.test(new URL(request.url).pathname))answer=new Response(await readFile(new URL('./dist/public/index.html',import.meta.url)),{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-cache'}});
   if(req.method==='GET'&&new URL(request.url).pathname==='/sw.js')answer=new Response(await readFile(new URL('./dist/public/sw.js',import.meta.url)),{headers:{'content-type':'text/javascript; charset=utf-8','cache-control':'no-cache'}});
   if(new URL(request.url).pathname==='/api/guia'&&req.method==='POST'&&process.env.OPENAI_API_KEY){
    const session=await band(new Request(origin+'/api/band/session',{headers}));
    if(!session?.ok)answer=Response.json({error:'Entre na conta da banda para usar a IA do servidor.'},{status:401});
   }
   answer||=await band(request)||await worker.fetch(request,{OPENAI_API_KEY:process.env.OPENAI_API_KEY,OPENAI_MODEL:process.env.OPENAI_MODEL});
   res.writeHead(answer.status,{...Object.fromEntries(answer.headers),'x-content-type-options':'nosniff','referrer-policy':'same-origin','x-frame-options':'SAMEORIGIN'});res.end(Buffer.from(await answer.arrayBuffer()));
  }catch(e){console.error('HTTP:',e);if(!res.headersSent)res.writeHead(500);res.end('Não foi possível concluir a operação.')}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||4176),url='http://127.0.0.1:'+port+'/';
 const server=await createLouvorServer();
 function open(){if(process.argv.includes('--open')&&process.platform==='win32')spawn('explorer.exe',[url],{detached:true,stdio:'ignore'}).unref()}
 server.on('error',async err=>{if(err.code==='EADDRINUSE'){try{const page=await fetch(url);if((await page.text()).includes('louvor.ministerio.v3')){open();return}}catch{}}console.error('Não foi possível abrir o Louvor Livre: '+err.message);process.exitCode=1});
 server.listen(port,host,()=>{console.log('Louvor Livre: '+url);open()});
}
