import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {validate} from './dist/server/validate.js';
const store=await readFile(new URL('./store.js',import.meta.url),'utf8'),source=await readFile(new URL('./print-source.js',import.meta.url),'utf8')+'\n'+(await readFile(new URL('./print-studio.js',import.meta.url),'utf8')).split('function printGuide(')[0];
function fixture(){
 const linked={id:'linked',title:'Canto de teste',artist:'Exemplo',tag:'Abertura',path:'/exemplo/canto/',version:'guitar',target:'D',capo:2,versions:{main:{key:'',pre:''},guitar:{key:'D',pre:'<b>D</b>\nCifra da guitarra',bandNotes:[{id:'note',label:'Verso',occurrence:1,text:'Entrar suave'}]}}};
 const ready={id:'ready',title:'Outra música',artist:'Exemplo',tag:'',path:'',version:'main',target:'C',versions:{main:{key:'C',pre:'<b>C</b>\nCifra pronta'}}};
 return {format:3,songs:[linked,ready],people:[],plans:[{id:'program',title:'Culto',type:'Culto',date:'2026-12-06',time:'19:00',notes:'',team:[],items:[{id:'a',songId:'linked',version:'main',key:'Bb',note:'Abertura'},{id:'b',songId:'linked',version:'guitar',key:'F#m',note:'Segunda ocorrência'},{id:'c',songId:'ready',version:'main',key:'C',note:''}]}]};
}
function harness(){
 let form,callback,fields={},failed=false,refreshes=0,writes=0;const elements={},messages=[];
 const dialog={open:false,close(){this.open=false;if(form)form.isConnected=false}};
 const context=vm.createContext({structuredClone,Blob,Event,URL,db:fixture(),localStorage:{getItem:()=>null,setItem(){}},clubViews:{main:'Principal',guitar:'Guitarra'},clubAddress:()=>null,
  $:id=>elements[id],dialog,notice:message=>messages.push(message),location:{hash:'#imprimir'},main:{querySelector:()=>({focus(){}})},
  parse:version=>version.pre.replace(/<b>/g,'\x01').replace(/<\/b>/g,'\x02').split('\n'),
  picker(label,name,value){fields[name]=value;return ''},selectKeys:value=>value,area(label,name,value){fields[name]=value;return ''},
  form(title,html,onSave){if(form)form.isConnected=false;form={isConnected:true,classList:{add(){}},elements:Object.fromEntries(Object.entries(fields).map(([name,value])=>[name,{value,dispatchEvent(){}}]))};fields={};callback=onSave;dialog.open=true;elements.printChartFile={value:'',files:[]};elements.formError={textContent:''};return form},
  chartEditor(input,existing){const start=input.value;return {value:()=>input.value===start?existing.pre:vm.runInContext('encodeChart(rawChart)',Object.assign(context,{rawChart:input.value}))}},
  saveContext(){const current=form;return ()=>current.isConnected&&dialog.open},
  async commit(change,active){if(failed||!active())return false;const next=structuredClone(context.db);change(next);validate(next);context.db=next;writes++;return true},
  readChartFile:file=>file.pending||Promise.resolve(file.text),
  onRefresh:()=>refreshes++,
 });
 context.music=id=>context.db.songs.find(s=>s.id===id);context.plan=id=>context.db.plans.find(p=>p.id===id);context.forItem=item=>({...context.music(item.songId),version:item.version,target:item.key||context.music(item.songId).versions[item.version].key,printNote:item.note});
 vm.runInContext(store.split('let db,stored')[0]+'\n'+source,context);
 vm.runInContext('printStudio=onRefresh;queue=[{id:"ready",itemId:"c"},{id:"linked",itemId:"a"},{id:"linked",itemId:"b"}];printPlanId="program";paperSettings={size:"12",mode:"full",flow:"separate",ink:"color"}',context);
 const run=code=>vm.runInContext(code,context),snapshot=()=>JSON.parse(run('JSON.stringify({queue,printPlanId,paperSettings})'));
 return {run,context,dialog,messages,snapshot,get form(){return form},get refreshes(){return refreshes},get writes(){return writes},get error(){return elements.formError.textContent},
  open:index=>run('editPrintChart('+index+')'),fail:()=>failed=true,
  save:async(values={})=>{for(const [key,value] of Object.entries(values))form.elements[key].value=value;return callback(Object.fromEntries(Object.entries(form.elements).map(([key,input])=>[key,input.value])))},
  choose:file=>elements.printChartFile.onchange({target:{files:file?[file]:[]}})};
}
test('salvar cifra da fila preserva ordem, ocorrências, tom do culto e versão padrão da biblioteca',async()=>{
 const h=harness(),draft=h.snapshot(),before=structuredClone(h.context.db);h.open(1);await h.save({key:'C',chart:'[Verso]\nC    G\nTexto de teste'});
 assert.deepEqual(h.snapshot(),draft);assert.deepEqual(h.context.db.plans,before.plans);assert.equal(h.context.db.songs[0].version,'guitar');assert.equal(h.context.db.songs[0].target,'D');assert.deepEqual(h.context.db.songs[0].versions.guitar,before.songs[0].versions.guitar);assert.match(h.context.db.songs[0].versions.main.pre,/<b>C<\/b>/);assert.equal(h.refreshes,1);assert.equal(h.dialog.open,false);
});
test('falha ao gravar mantém o editor e o texto, sem trocar a fila ou anunciar sucesso',async()=>{const h=harness(),before=structuredClone(h.context.db),draft=h.snapshot();h.open(1);h.fail();await h.save({key:'C',chart:'C\nTexto não salvo'});assert.deepEqual(h.context.db,before);assert.deepEqual(h.snapshot(),draft);assert.equal(h.dialog.open,true);assert.equal(h.form.elements.chart.value,'C\nTexto não salvo');assert.equal(h.refreshes,0);assert.equal(h.messages.length,0)});
test('arquivo importado volta à prévia somente depois de salvar',async()=>{const h=harness(),draft=h.snapshot();h.open(1);await h.choose({text:'C/E  F#m  Bb\nTexto importado'});assert.equal(h.writes,0);assert.equal(h.dialog.open,true);await h.save({key:'C'});assert.equal(h.writes,1);assert.equal(h.refreshes,1);assert.deepEqual(h.snapshot(),draft);assert.match(h.context.db.songs[0].versions.main.pre,/<b>C\/E<\/b>/)});
test('leitura pendente bloqueia salvar e nunca substitui texto digitado durante a espera',async()=>{const h=harness();h.open(1);let release;const pending=h.choose({pending:new Promise(resolve=>release=resolve)});await assert.rejects(h.save({key:'C'}),/Aguarde/);h.form.elements.chart.value='Meu rascunho';release('C\nArquivo atrasado');await pending;assert.equal(h.form.elements.chart.value,'Meu rascunho');assert.match(h.error,/não substituiu/);assert.equal(h.writes,0)});
test('fechar o editor ou escolher outro arquivo descarta resultados antigos',async()=>{const h=harness();h.open(1);let release;const first=h.choose({pending:new Promise(resolve=>release=resolve)});await h.choose({text:'C\nArquivo atual'});release('G\nArquivo antigo');await first;assert.equal(h.form.elements.chart.value,'C\nArquivo atual');h.form.elements.chart.value='';let closeRelease;const later=h.choose({pending:new Promise(resolve=>closeRelease=resolve)});h.dialog.close();closeRelease('D\nArquivo após fechar');await later;assert.equal(h.form.elements.chart.value,'');assert.equal(h.writes,0);assert.equal(h.refreshes,0)});
test('fila alterada ou cifra vazia não grava nem apaga dados',async()=>{const h=harness();h.open(1);await assert.rejects(h.save({chart:'  '}),/Cole uma cifra/);h.run('queue.splice(1,1)');await assert.rejects(h.save({key:'C',chart:'C\nTexto'}),/fila de impressão mudou/);assert.equal(h.writes,0);assert.equal(h.dialog.open,true)});
test('editar cifra existente sem mudar o texto preserva marcação e orientações',async()=>{const h=harness();h.open(2);const before=structuredClone(h.context.db.songs[0].versions.guitar);await h.save();assert.deepEqual(structuredClone(h.context.db.songs[0].versions.guitar),{...before,unknown:false});assert.equal(h.context.db.plans[0].items[1].key,'F#m')});

test('shared print selection and editing use church charts without replacing or writing the local library',()=>{
 const h=harness(),before=structuredClone(h.context.db);let editor;
 h.context.openChurchEditor=(id,options)=>{editor={id,options}};
 h.run('printLibrary={songs:[{id:"church-song",title:"Da igreja",version:"main",target:"D",capo:2,versions:{main:{key:"C",pre:"C"}}}],plans:[]};queue=[{id:"church-song",itemId:""}];printPlanId=""');
 assert.equal(h.run('queuedSongs()[0].target'),'D');assert.equal(h.run('queuedSongs()[0].capo'),2);
 h.open(0);assert.equal(editor.id,'church-song');assert.equal(editor.options.lockVersion,true);assert.equal(editor.options.version,'main');assert.equal(h.writes,0);assert.deepEqual(h.context.db,before);
});

test('complete offline repertoire keeps every occurrence, order, tone and capo beyond eight songs',async()=>{
 const h=harness(),songs=Array.from({length:13},(_,i)=>({id:'song-'+i,title:'Música '+i,artist:'Equipe',version:'main',target:i%2?'D':'G',capo:i%5,versions:{main:{key:'C',pre:'<b>C</b>\nTexto '+i}}})),items=[...songs,...[songs[1],songs[0]]].map((s,i)=>({id:'item-'+i,songId:s.id,version:'main',key:s.target,capo:s.capo})),p={id:'complete',title:'Culto completo',items};
 h.context.bandSession=null;h.context.location.protocol='https:';h.context.query=()=>['imprimir','complete'];h.context.node=()=>({isConnected:true});h.context.main.replaceChildren=()=>{};h.context.legacyReactPage=fn=>fn();h.context.cultPrint={read:async()=>({data:{songs,plans:[p]},offline:true})};
 await h.run('openPrintStudio()');assert.equal(h.snapshot().queue.length,15);assert.deepEqual(h.snapshot().queue.map(q=>q.itemId),items.map(i=>i.id));const result=JSON.parse(h.run('JSON.stringify(queuedSongs().map(s=>[s.id,s.target,s.capo]))'));assert.deepEqual(result,items.map(i=>[i.songId,i.key,i.capo]));
 h.run('printOptions(queuedSongs(),printProgram("complete"));savePrintDraft()');const saved=h.snapshot();assert.equal(saved.queue.length,15);
 const restored=vm.createContext({localStorage:{getItem:()=>JSON.stringify({...saved,planId:saved.printPlanId,settings:saved.paperSettings,layout:2})}}),initialization='let queue ='+source.split('let queue =')[1].split('function printOptions(')[0];
 vm.runInContext(initialization,restored);assert.equal(vm.runInContext('queue.length',restored),15);assert.equal(h.messages.length,0);
});
