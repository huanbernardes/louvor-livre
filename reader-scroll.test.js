import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./reader-scroll.js',import.meta.url),'utf8');
function fixture(speed){
 const frames=new Map(),listeners=new Map(),moves=[];let id=0,stops=0;
 const document={hidden:false,documentElement:{scrollHeight:5000},addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:name=>listeners.delete(name)};
 const window={innerHeight:800,scrollY:0,scrollBy:(x,y)=>{moves.push(y);window.scrollY+=y}};
 const api=vm.runInNewContext(source+'\n({startReaderScroll,readerScrollSpeed,readerScrollSpeeds})',{document,window,requestAnimationFrame:fn=>{frames.set(++id,fn);return id},cancelAnimationFrame:id=>frames.delete(id)});
 const cleanup=api.startReaderScroll(speed,()=>stops++);
 return {api,window,document,moves,frames,listeners,cleanup,stops:()=>stops,step(time){const work=[...frames.values()];frames.clear();work.forEach(fn=>fn(time))}};
}
test('scroll speeds include half steps and 1.5x moves 50 percent farther than 1x',()=>{
 const normal=fixture(1),fast=fixture(1.5);for(const time of [0,45,90,135,180]){normal.step(time);fast.step(time)}
 assert.equal(normal.window.scrollY,4);assert.equal(fast.window.scrollY,6);assert.deepEqual(Array.from(fast.api.readerScrollSpeeds),[.5,1,1.5,2,2.5,3,3.5,4,4.5,5]);assert.equal(fast.api.readerScrollSpeed(9),1);normal.cleanup();fast.cleanup();
});
test('manual scrolling remains respected and hiding the page stops the animation',()=>{
 const f=fixture(2.5);f.step(0);f.window.scrollY=500;f.step(90);assert.equal(f.window.scrollY,505);
 f.document.hidden=true;f.listeners.get('visibilitychange')();assert.equal(f.stops(),1);assert.equal(f.frames.size,0);assert.equal(f.listeners.size,0);
});
test('scroll stops at the end and cleanup cancels frames without updating the UI',()=>{
 const f=fixture(3);f.window.scrollY=4200;f.step(0);assert.equal(f.stops(),1);assert.equal(f.moves.length,0);
 const other=fixture(1);other.cleanup();assert.equal(other.frames.size,0);assert.equal(other.stops(),0);
});
