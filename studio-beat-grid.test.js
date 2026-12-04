import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validate} from './dist/server/validate.js';
const source=(await Promise.all(['audio-edit.js','studio-beat-grid.js','studio-click.js'].map(f=>readFile(new URL(f,import.meta.url),'utf8')))).join('\n');
const {detectStudioPulses,snapStudioGrid,studioPulseIndex,studioClickBuffer,validateStudioPulses}=new Function(source+';return {detectStudioPulses,snapStudioGrid,studioPulseIndex,studioClickBuffer,validateStudioPulses};')();
function buffer(channels,length,rate){const data=Array.from({length:channels},()=>new Float32Array(length));return {length,numberOfChannels:channels,sampleRate:rate,duration:length/rate,getChannelData:c=>data[c]}}
function click(times){const b=buffer(2,8*8000,8000);for(const [beat,t] of times.entries())for(let i=0;i<160;i++){const value=(beat%2?.3:.8)*Math.sin(2*Math.PI*1000*i/8000)*Math.exp(-i/30);b.getChannelData(0)[Math.round(t*8000)+i]=value;b.getChannelData(1)[Math.round(t*8000)+i]=-value}return b}
test('detecta click estéreo em oposição de fase e acompanha andamento variável',async()=>{
 const times=[.25,.75,1.25,1.75,2.15,2.55,2.95,3.35],b=click(times),found=await detectStudioPulses(b);assert.equal(found.length,times.length);for(let i=0;i<times.length;i++)assert.ok(Math.abs(found[i]-times[i])<.003);
 const grid={pulses:found};assert.equal(snapStudioGrid(2.39,grid,true),found[5]);assert.equal(snapStudioGrid(2.39,grid,false),2.39);assert.equal(snapStudioGrid(0,grid,true),0);assert.equal(snapStudioGrid(7,grid,true),7);assert.equal(studioPulseIndex(found,2.56),5);
});
test('silêncio, mix contínuo, poucos pulsos e cancelamento não produzem grade inventada',async()=>{
 await assert.rejects(detectStudioPulses(buffer(1,8000,8000)),/silenciosa/);const continuous=buffer(1,8000,8000);continuous.getChannelData(0).fill(.5);await assert.rejects(detectStudioPulses(continuous),/pulsos isolados/);await assert.rejects(detectStudioPulses(click([1,2,3])),/pulsos isolados/);
 const controller=new AbortController(),pending=detectStudioPulses(click([1,2,3,4]),{signal:controller.signal,progress:()=>controller.abort()});await assert.rejects(pending,{name:'AbortError'});
});
test('click sintetizado usa os tempos reais, sem preencher as pausas com batidas extras',()=>{
 const times=[.25,.75,1.25,2.1,2.5],b=studioClickBuffer({createBuffer:buffer},3,{pulses:times,bpm:120,beats:3,offset:.25});const data=b.getChannelData(0);for(const time of times)assert.ok(data.slice(time*8000,time*8000+240).some(x=>Math.abs(x)>.1));assert.ok(data.slice(1.7*8000,2*8000).every(x=>x===0));
});
test('backup aceita grade revisada e rejeita tempos duplicados, negativos ou fonte inválida',()=>{
 const state={format:3,songs:[{id:'s',title:'Teste',artist:'',tag:'',path:'',version:'main',target:'C',versions:{main:{key:'C',pre:'C'}},studio:{sections:[],grid:{beats:4,offset:.25,pulses:[.25,.75,1.2,1.6],source:'track',revision:0}}}],plans:[],people:[]};assert.equal(validate(state),state);
 for(const pulses of [[1,1],[1,.5],[-1,1],[1,3601],[1,1.1]]){assert.throws(()=>validateStudioPulses(pulses));state.songs[0].studio.grid.pulses=pulses;assert.throws(()=>validate(state))}
 state.songs[0].studio.grid.pulses=[1,2];state.songs[0].studio.grid.revision=-1;assert.throws(()=>validate(state));
});
