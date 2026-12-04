import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('./offline-sw.js',import.meta.url),'utf8');
function fixture(){const handlers={},saved=new Map(),removed=[];let online=true;
 const cache={async put(key,response){saved.set(key,response)},async match(key){return saved.get(key)}};
 const env=vm.createContext({URL,self:{location:{origin:'https://louvor.test'},clients:{async claim(){}},addEventListener:(type,callback)=>handlers[type]=callback},
  caches:{open:async()=>cache,keys:async()=>['louvor-shell-old','cache-de-outro-app','louvor-shell-LOUVOR_SW_VERSION_PLACEHOLDER'],delete:async key=>removed.push(key)},
  fetch:async()=>{if(!online)throw Error('offline');return new Response('aplicativo público',{status:200})}
 });vm.runInContext(source,env);return {handlers,saved,removed,offline:()=>online=false};
}
test('service worker não intercepta API, áudio privado ou URLs externas',()=>{
 const {handlers}=fixture();for(const [url,mode,method] of [['https://louvor.test/api/band/state','navigate','GET'],['https://louvor.test/api/band/audio/id','navigate','GET'],['https://outro.test/','navigate','GET'],['https://louvor.test/','cors','GET'],['https://louvor.test/','navigate','POST']]){let intercepted=false;handlers.fetch({request:{url,mode,method},respondWith(){intercepted=true}});assert.equal(intercepted,false)}
});
test('navegação usa rede quando disponível e abre somente a página pública salva sem internet',async()=>{
 const h=fixture();const request={url:'https://louvor.test/',mode:'navigate',method:'GET'};let answer;h.handlers.fetch({request,respondWith:p=>answer=p});assert.equal(await (await answer).text(),'aplicativo público');assert.equal(h.saved.size,1);h.offline();h.handlers.fetch({request,respondWith:p=>answer=p});assert.equal(await (await answer).text(),'aplicativo público');
});
test('ativação limpa somente versões antigas do shell deste aplicativo',async()=>{
 const h=fixture();let pending;h.handlers.activate({waitUntil:p=>pending=p});await pending;assert.deepEqual(h.removed,['louvor-shell-old']);
});
test('build publica o mesmo identificador no aplicativo e no service worker',async()=>{
 const html=await readFile(new URL('./dist/public/index.html',import.meta.url),'utf8'),worker=await readFile(new URL('./dist/public/sw.js',import.meta.url),'utf8');const version=/const offlineShellVersion='([a-f0-9]{16})'/.exec(html)?.[1];assert.ok(version);assert.ok(worker.includes('louvor-shell-'+version));assert.ok(!worker.includes('PLACEHOLDER'));
});
