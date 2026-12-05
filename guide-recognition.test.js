import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('guide-recognition.js',import.meta.url),'utf8');
const {spokenPart,guideFrames,guideRegions,matchGuideSections}=new Function(code+';return {spokenPart,guideFrames,guideRegions,matchGuideSections}')();
test('nomes falados em português aceitam números e ignoram frases desconhecidas',()=>{
 assert.equal(spokenPart(' Pré-refrão!'),'Pré-refrão');assert.equal(spokenPart('Verso dois.'),'Verso 2');
 assert.equal(spokenPart('um dois três quatro'),'');assert.equal(spokenPart('hoje a banda vai cantar'),'');
});
test('chamada conhecida gera marcador no próximo compasso e coincidências ambíguas são descartadas',()=>{
 const voice=new Float32Array(4000);
 for(let i=800;i<3200;i++)voice[i]=.4*Math.sin(i*.25);
 const frames=guideFrames(voice),region=guideRegions(frames.energy)[0];
 const template={frames,region,name:'Verso 2'},guide=new Float32Array(32000);
 guide.set(voice,8000);const input=guideFrames(guide);
 assert.deepEqual(matchGuideSections(input,[template],2,0,4),[{start:2,end:4,name:'Verso 2',text:''}]);
 assert.deepEqual(matchGuideSections(input,[template,{...template,name:'Ponte'}],2,0,4),[]);
});
