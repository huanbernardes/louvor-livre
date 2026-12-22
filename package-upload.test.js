import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./package-upload.js',import.meta.url),'utf8');
function fixture(){
 const requests=[];
 class Request{constructor(){this.upload={};requests.push(this)}open(method,url){this.method=method;this.url=url}setRequestHeader(){}send(blob){this.blob=blob}abort(){this.aborted=true;this.onabort?.()}}
 const api=vm.runInNewContext(source+';({uploadPackageAudio,packageBytes})',{XMLHttpRequest:Request,DOMException,Intl});
 return {...api,requests};
}
test('package audio reports actual byte progress and completes only after a successful response',async()=>{
 const {uploadPackageAudio,requests}=fixture(),bytes=[],blob=new Blob(['test audio']),controller=new AbortController();let done=false;
 const operation=uploadPackageAudio('https://storage.test/upload',blob,{signal:controller.signal,onProgress:n=>bytes.push(n)}).then(()=>done=true);
 const request=requests[0];assert.equal(request.method,'PUT');assert.equal(request.blob,blob);
 request.upload.onprogress({loaded:4});assert.deepEqual(bytes,[4]);assert.equal(done,false);
 request.status=200;request.onload();await operation;assert.equal(bytes.at(-1),blob.size);assert.equal(done,true);
 controller.abort();assert.equal(request.aborted,undefined);
});
test('package audio handles cancellation, rejected storage responses and connection failure',async()=>{
 for(const kind of ['cancel','http','network','timeout']){
  const {uploadPackageAudio,requests}=fixture(),controller=new AbortController(),pending=uploadPackageAudio('/upload',new Blob(['audio']),{signal:controller.signal});
  const request=requests[0];if(kind==='cancel')controller.abort();if(kind==='http'){request.status=500;request.onload()}if(kind==='network')request.onerror();if(kind==='timeout')request.ontimeout();
  await assert.rejects(pending,kind==='cancel'?{name:'AbortError'}:/conexão|envio/);if(kind==='cancel')assert.equal(request.aborted,true);
 }
 const {uploadPackageAudio,requests}=fixture(),controller=new AbortController();controller.abort();await assert.rejects(uploadPackageAudio('/upload',new Blob(['audio']),{signal:controller.signal}),{name:'AbortError'});assert.equal(requests.length,0);
});

test('online uploads request authentication before opening the import flow',async()=>{
 const context=vm.createContext({bandSession:null,churchUploadsAvailable:false,location:{protocol:'https:'},document:{addEventListener(){}},fetch:async()=>({ok:true,json:async()=>({uploads:true})}),modal:()=>{throw Error('Login must not be requested')},opened:0,requested:0});
 vm.runInContext(readFileSync(new URL('./package-ui.js',import.meta.url),'utf8')+';requestSharedEditor=()=>{requested++};openPackageImportLocal=()=>{opened++};',context);
 await vm.runInContext('openPackageImport()',context);assert.equal(context.opened,0);assert.equal(context.requested,1);
});
