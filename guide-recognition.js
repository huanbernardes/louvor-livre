// Match isolated spoken calls to the guide samples already stored on this device.
// Each frame contains normalized band energy. Silence and close runners-up are rejected.
function guideFrames(samples){
 const hop=160,bands=[180,360,600,900,1350,2000,2800].map(hz=>2*Math.cos(2*Math.PI*hz/8000));
 const length=Math.floor(samples.length/hop),energy=new Float32Array(length),features=new Float32Array(length*bands.length);
 for(let frame=0;frame<length;frame++){
  const start=frame*hop;
  let sum=0;for(let j=0;j<hop;j++)sum+=samples[start+j]**2;
  energy[frame]=Math.sqrt(sum/hop);if(energy[frame]<.0003)continue;
  for(let band=0;band<bands.length;band++){
   let a=0,b=0;
   for(let j=0;j<hop;j++){const next=samples[start+j]+bands[band]*a-b;b=a;a=next}
   features[frame*bands.length+band]=Math.sqrt(Math.max(0,a*a+b*b-bands[band]*a*b));
  }
 }
 return {energy,features,bands:bands.length};
}
function guideRegions(energy){
 let peak=0;for(const value of energy)peak=Math.max(peak,value);
 const threshold=Math.max(.001,peak*.035),result=[];let start=-1,last=-1;
 for(let i=0;i<=energy.length;i++){
  if(i<energy.length&&energy[i]>=threshold){if(start<0)start=i;last=i}
  else if(start>=0&&(i-last>=10||i===energy.length)){
   if(last-start>=5&&last-start<200)result.push({start,end:last+1});
   start=-1;
  }
 }
 return result;
}
function guideSimilarity(a,ar,b,br){
 const len=ar.end-ar.start,other=br.end-br.start;
 if(Math.abs(len-other)>Math.max(3,len*.12))return 0;
 let dot=0,aa=0,bb=0;
 for(let j=0;j<len;j++){
  const ai=(ar.start+j)*a.bands,bi=(br.start+Math.min(other-1,Math.floor(j*other/len)))*b.bands;
  for(let k=0;k<a.bands;k++){const x=a.features[ai+k],y=b.features[bi+k];dot+=x*y;aa+=x*x;bb+=y*y}
 }
 return aa&&bb?dot/Math.sqrt(aa*bb):0;
}
function matchGuideSections(input,templates,bar,offset,duration){
 if(!(bar>0))return [];
 const calls=[];
 for(const region of guideRegions(input.energy)){
  const scores=new Map();
  for(const t of templates){
   const score=guideSimilarity(input,region,t.frames,t.region);
   scores.set(t.name,Math.max(scores.get(t.name)||0,score));
  }
  const [best,second]=[...scores].sort((a,b)=>b[1]-a[1]);
  if(!best||best[1]<.88||best[1]-(second?.[1]||0)<.045)continue;
  const start=Number((offset+Math.ceil((region.end*.02-offset)/bar)*bar).toFixed(4));
  if(start>=duration||calls.at(-1)?.start===start)continue;
  calls.push({start,end:duration,name:best[0],text:''});
  if(calls.length===100)break;
 }
 for(let i=1;i<calls.length;i++)calls[i-1].end=calls[i].start;
 return calls;
}
async function recognizeGuide(blob,bar,offset,duration,active){
 const records=(await sampleStore('readonly',s=>s.getAll())).filter(s=>s.kind==='guide'&&/^(introdução|intro|verso|verse|pré-refrão|pre chorus|refrão|chorus|ponte|bridge|final|outro|instrumental|interlúdio|interlude)(?: \d+)?$/i.test(s.name));
 if(!records.length||!active())return [];
 async function features(blob){
  const ctx=new OfflineAudioContext(1,1,8000),buffer=await ctx.decodeAudioData(await blob.arrayBuffer());
  return guideFrames(buffer.getChannelData(0));
 }
 const templates=[];
 for(const record of records){
  if(!active())return [];
  try{const frames=await features(record.blob),regions=guideRegions(frames.energy);
   if(regions.length)templates.push({name:record.name,frames,region:{start:regions[0].start,end:regions.at(-1).end}});
  }catch{}
 }
 if(!active()||!templates.length)return [];
 return matchGuideSections(await features(blob),templates,bar,offset,duration);
}
function spokenPart(text){
 const words=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9 -]/g,' ').replace(/[-\s]+/g,' ').trim();
 const match=/^(intro|introducao|verso|estrofe|pre refrao|pre coro|refrao|coro|ponte|instrumental|interludio|final)(?: (um|uma|dois|duas|tres|quatro|cinco|seis|[1-6]))?$/.exec(words);
 if(!match)return '';
 const names={intro:'Introdução',introducao:'Introdução',verso:'Verso',estrofe:'Verso','pre refrao':'Pré-refrão','pre coro':'Pré-refrão',refrao:'Refrão',coro:'Refrão',ponte:'Ponte',instrumental:'Instrumental',interludio:'Interlúdio',final:'Final'};
 const numbers={um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6};
 return names[match[1]]+(match[2]?' '+(numbers[match[2]]||match[2]):'');
}
async function transcribeGuide(blob,bar,offset,duration,signal,status){
 const decoder=new OfflineAudioContext(1,1,16000),buffer=await decoder.decodeAudioData(await blob.arrayBuffer());
 if(signal.aborted)throw new DOMException('Cancelado','AbortError');
 const samples=buffer.getChannelData(0),frames=new Float32Array(Math.floor(samples.length/320));
 for(let i=0;i<frames.length;i++){
  let energy=0;for(let j=0;j<320;j+=4)energy+=samples[i*320+j]**2;
  frames[i]=Math.sqrt(energy/80);
 }
 const regions=guideRegions(frames),phrases=[];
 for(const region of regions){
  const last=phrases.at(-1);
  if(last&&region.start-last.end<18&&region.end-last.start<200)last.end=region.end;
  else phrases.push({...region});
 }
 if(!phrases.length)return [];
 const workerCode=`
 import {pipeline,env} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';
 env.allowLocalModels=false;env.backends.onnx.wasm.numThreads=1;
 let model;self.onmessage=async({data})=>{
  try{
   model??=await pipeline('automatic-speech-recognition','Xenova/whisper-base',{revision:'64da57285918e20ea79ea5c88eed7197933abaa8',dtype:'q8',device:'wasm'});
   const out=await model(data,{language:'portuguese',task:'transcribe',max_new_tokens:20});
   self.postMessage({text:out.text});
  }catch(e){self.postMessage({error:e.message})}
 };`;
 const url=URL.createObjectURL(new Blob([workerCode],{type:'text/javascript'}));
 let worker;
 try{
  worker=new Worker(url,{type:'module'});
  const parts=[];
  for(const [i,p] of phrases.entries()){
   if(signal.aborted)throw new DOMException('Cancelado','AbortError');
   status(i?'Analisando chamada '+(i+1)+' de '+phrases.length:'Carregando reconhecimento de voz no aparelho…');
   const clip=samples.slice(Math.max(0,p.start*320-3200),Math.min(samples.length,p.end*320+4800));
   const text=await new Promise((resolve,reject)=>{
    const finish=(fn,value)=>{clearTimeout(timer);signal.removeEventListener('abort',cancel);fn(value)};
    const cancel=()=>finish(reject,new DOMException('Cancelado','AbortError'));
    const timer=setTimeout(()=>finish(reject,Error('Tempo de reconhecimento excedido.')),180000);
    signal.addEventListener('abort',cancel,{once:true});
    worker.onmessage=e=>e.data.error?finish(reject,Error(e.data.error)):finish(resolve,e.data.text);
    worker.onerror=()=>finish(reject,Error('Motor de reconhecimento indisponível.'));
    worker.postMessage(clip,[clip.buffer]);
   });
   const name=spokenPart(text),start=Number((offset+Math.ceil((p.end*.02-offset)/bar)*bar).toFixed(4));
   if(name&&start<duration&&parts.at(-1)?.start!==start){if(parts.length)parts.at(-1).end=start;parts.push({name,start,end:duration,text:''})}
   if(parts.length>=100)break;
  }
  return parts;
 }finally{worker?.terminate();URL.revokeObjectURL(url)}
}
