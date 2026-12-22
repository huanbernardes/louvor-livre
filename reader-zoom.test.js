import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./reader-zoom.js',import.meta.url),'utf8');
function fixture(){
 const listeners=new Map(),frames=new Map(),commits=[],scrolls=[],styles={};let nextFrame=0,starts=0;
 const anchor={isConnected:true,getBoundingClientRect:()=>({top:100,height:Number.parseFloat(styles['--chart-size']||17)*2})};
 const element={scrollLeft:0,style:{setProperty:(k,v)=>styles[k]=v},getBoundingClientRect:()=>({left:0,top:0}),contains:value=>value===anchor,addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:name=>listeners.delete(name)};
 const api=vm.runInNewContext(source+'\n({mountReaderZoom,readerFontSize})',{Math,Number,Date,document:{elementFromPoint:()=>({closest:()=>anchor})},window:{scrollBy:(x,y)=>scrolls.push([x,y])},requestAnimationFrame:fn=>{frames.set(++nextFrame,fn);return nextFrame},cancelAnimationFrame:id=>frames.delete(id)});
 const cleanup=api.mountReaderZoom(element,{getSize:()=>17,onStart:()=>starts++,onCommit:size=>commits.push(size)});
 function event(name,points){let prevented=false;const e={touches:points.map(([clientX,clientY])=>({clientX,clientY})),cancelable:true,preventDefault:()=>prevented=true};listeners.get(name)?.(e);return prevented}
 return {api,element,styles,commits,scrolls,listeners,frames,cleanup,event,starts:()=>starts,flush(){const callbacks=[...frames.values()];frames.clear();callbacks.forEach(fn=>fn())}};
}
test('one-finger reading remains native; pinch scales the text and commits once on release',()=>{
 const f=fixture();assert.equal(f.event('touchstart',[[100,120]]),false);assert.equal(f.event('touchmove',[[100,150]]),false);assert.equal(f.starts(),0);
 assert.equal(f.event('touchstart',[[100,120],[200,120]]),true);
 f.event('touchmove',[[75,120],[225,120]]);assert.equal(f.commits.length,0);f.flush();
 assert.equal(f.styles['--chart-size'],'25.5px');assert.equal(f.element.scrollLeft,75);assert.equal(f.scrolls.at(-1)[1],10);
 f.event('touchend',[[75,120]]);assert.deepEqual(f.commits,[25.5]);assert.equal(f.starts(),1);
});
test('last pending frame is applied on release and font sizes stay within readable limits',()=>{
 const f=fixture();f.event('touchstart',[[100,120],[200,120]]);f.event('touchmove',[[0,120],[600,120]]);f.event('touchend',[]);assert.deepEqual(f.commits,[40]);assert.equal(f.frames.size,0);
 f.event('touchstart',[[0,120],[300,120]]);f.event('touchmove',[[100,120],[110,120]]);f.event('touchcancel',[]);assert.deepEqual(f.commits,[40,12]);
 assert.equal(f.api.readerFontSize(17.4),17.5);assert.equal(f.api.readerFontSize(NaN),17);
});
test('pinching does not open a chord accidentally and unmount removes listeners without committing',()=>{
 const f=fixture();f.event('touchstart',[[100,120],[200,120]]);f.event('touchmove',[[90,120],[210,120]]);
 let prevented=false,stopped=false;f.listeners.get('click')({preventDefault:()=>prevented=true,stopImmediatePropagation:()=>stopped=true});assert.ok(prevented&&stopped);
 f.cleanup();assert.equal(f.listeners.size,0);assert.equal(f.frames.size,0);assert.equal(f.commits.length,0);
});
