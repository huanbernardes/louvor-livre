import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const source=await readFile(new URL('./medley-service.js',import.meta.url),'utf8');
function fixture(){
 const song={id:'song',title:'Teste',artist:'Equipe',version:'main',target:'C',versions:{main:{key:'C',pre:'[Intro]\nC G\nLinha\n[Refrão]\nAm F\nOutra linha'}}};
 const plan={id:'plan',title:'Culto',date:'2026-12-13',items:[{id:'item',songId:'song',version:'main',key:'C',note:''}],team:[],notes:''};
 const context={db:{songs:[song],plans:[plan]},bandSession:null,sharp:'C C# D D# E F F# G G# A A# B'.split(' '),clubViews:{main:'Principal'},uid:()=>crypto.randomUUID(),structuredClone,URLSearchParams,keyOK:key=>/^[A-G][#b]?m?$/.test(key),parse:version=>version.pre.split('\n'),idx:key=>'C C# D D# E F F# G G# A A# B'.split(' ').indexOf(key.replace(/m$/,'')),youtubeId:raw=>{try{return new URL(raw).searchParams.get('v')||''}catch{return ''}},esc:text=>text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')};
 context.commit=async change=>{const next=structuredClone(context.db);try{change(next);context.db=next;return true}catch{return false}};
 vm.createContext(context);vm.runInContext(source+'\nglobalThis.createModel=createMedleyModel;',context);
 return {context,model:context.createModel(plan)};
}
test('medley salva separado do repertório e preserva alterações concorrentes em orientações',async()=>{
 const {context,model}=fixture(),draft=structuredClone(model.initial);
 context.db.plans[0].notes='Nova orientação de outra tela';
 draft.title='Medley de teste';draft.entries[0].sections=['Refrão#1'];
 const saved=await model.save(draft);
 assert.equal(saved.revision,1);
 assert.equal(context.db.plans[0].notes,'Nova orientação de outra tela');
 assert.equal(context.db.plans[0].items[0].id,'item');
 assert.equal(context.db.plans[0].medley.entries[0].sections[0],'Refrão#1');
});
test('medley rejeita gravação desatualizada sem substituir a edição mais recente',async()=>{
 const {context,model}=fixture(),draft=structuredClone(model.initial);
 context.db.plans[0].medley={...draft,revision:4,title:'Outra edição'};
 await assert.rejects(model.save(draft));
 assert.equal(context.db.plans[0].medley.title,'Outra edição');
});
test('referência YouTube exige intervalo válido e pode ser usada sem cifras',()=>{
 const {model}=fixture(),draft={...model.initial,source:'youtube',youtube:'https://www.youtube.com/watch?v=abcdefghijk',start:15,end:40,entries:[]};
 assert.match(model.embedUrl(draft),/start=15&end=40/);
 assert.equal(model.validate(draft).entries.length,0);
 assert.throws(()=>model.validate({...draft,end:10}));
});
test('seleção de partes rejeita uma seção removida da cifra',()=>{
 const {model}=fixture(),draft=structuredClone(model.initial);
 draft.entries[0].sections=['Ponte#1'];
 assert.throws(()=>model.validate(draft),/parte da cifra mudou/);
});
