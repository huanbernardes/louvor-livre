function personalToneKey(id,version,scope){
 return ['louvor.tom.v1',scope,bandSession?.user.id||'local',id,version].join('.');
}
function readPersonalTone(key,original){
 try{const value=localStorage.getItem(key);return original&&keyOK(value)&&value.endsWith('m')===original.endsWith('m')?value:''}catch{return ''}
}
function savePersonalTone(key,value){
 try{localStorage.setItem(key,value);return true}catch{notice('Não foi possível salvar seu tom neste aparelho.');return false}
}
function practiceSong(original){
 const preference=personalToneKey(original.id,original.version,musicScope());
 const song={...original,target:readPersonalTone(preference,original.versions[original.version].key)||original.target};
 if(bandSession){
  try{const value=localStorage.getItem(preference+'.capo');if(value!==null&&/^(?:[0-9]|1[01])$/.test(value))song.capo=Number(value)}catch{}
 }
 return song;
}
function enhanceSongView(original){
 const song=practiceSong(original);
 enhanceSong(song);
 const tools=main.querySelector('.tools');
 tools.insertAdjacentHTML('beforeend',link('Abrir estúdio','estudio/'+song.id,'button primary'));
 if(location.protocol!=='file:')tools.append(publishSongButton(original));
 main.querySelector('.head').append(favoriteButton(original,musicScope()));
 mountPracticeTools(tools,()=>song,song.bpm);
 if(hasChart(song))renderPracticeChords(song,$('chips'));
}
let practiceCleanup=new Set();
function stopMusicPractice(){
 for(const stop of [...practiceCleanup])stop();
}
window.addEventListener('pagehide',stopMusicPractice);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMusicPractice()});
function practiceVoice(ctx,hz,start,duration,level,type='sine'){
 const osc=ctx.createOscillator(),gain=ctx.createGain();
 osc.frequency.value=hz;osc.type=type;osc.connect(gain);gain.connect(ctx.destination);
 gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(level,start+0.01);
 osc.start(start);
 if(duration){gain.gain.exponentialRampToValueAtTime(.0001,start+duration);osc.stop(start+duration+.01)}
}
function renderPracticeChords(song,container){
 container.replaceChildren();
 const names=new Set([...parse(song.versions[song.version]).join('\n').matchAll(/\x01([^\x02\n]+)\x02/g)].map(m=>m[1]));
 const key=playingKey(song),base=song.versions[song.version].key;
 for(const original of names){
  const name=shift(original,key&&base?idx(key)-idx(base):0,key);
  const card=chordCard(name),shape=shapes[name];container.append(card);
  if(!shape)continue;
  const button=node('button','Ouvir');button.setAttribute('aria-label','Ouvir '+name);card.append(button);
  button.onclick=async()=>{
   const ctx=new AudioContext();const close=()=>{if(practiceCleanup.delete(close))ctx.close().catch(()=>{})};practiceCleanup.add(close);
   try{await ctx.resume();if(!practiceCleanup.has(close))return;
    [...shape].forEach((f,i)=>{if(f==='x')return;const midi=[40,45,50,55,59,64][i]+Number(f)+Number(song.capo||0);practiceVoice(ctx,440*2**((midi-69)/12),ctx.currentTime+.04*i,.75,.045,'triangle')});
    setTimeout(close,1100);
   }catch{close();notice('Não foi possível tocar o acorde.')}
  };
 }
}
function mountPracticeTools(host,getSong,tempo){
 const panel=node('div','','tools practiceTools'),status=node('output');panel.setAttribute('aria-label','Ferramentas de ensaio');
 const bpm=node('input');bpm.type='number';bpm.required=true;bpm.min=30;bpm.max=300;bpm.value=Number(tempo)||72;
 const label=node('label','BPM');label.append(bpm);panel.append(label);host.after(panel);
 for(const mode of ['Metrônomo','Pad','Afinador','Achar o tom']){
  const button=node('button',mode);button.setAttribute('aria-pressed','false');panel.append(button);
  let active=null;
  button.onclick=async()=>{
   if(active){active();return}
   const song=getSong(),key=song?.target||song?.versions[song.version].key;
   if(mode==='Pad'&&!key){notice('Escolha o tom da música para usar o pad.');return}
   if(mode==='Metrônomo'&&!bpm.reportValidity())return;
   let ctx,stream,timer,timeout;
   function stop(){if(active!==stop)return;clearInterval(timer);clearTimeout(timeout);stream?.getTracks().forEach(t=>t.stop());ctx?.close().catch(()=>{});practiceCleanup.delete(stop);active=null;button.setAttribute('aria-pressed','false');status.textContent=''}
   active=stop;practiceCleanup.add(stop);button.setAttribute('aria-pressed','true');
   try{
    ctx=new AudioContext();await ctx.resume();if(active!==stop)return;
    if(mode==='Metrônomo'){
     const tick=()=>practiceVoice(ctx,1100,ctx.currentTime,.055,.14);
     const schedule=()=>{tick();timer=setTimeout(()=>{if(active===stop)schedule()},60000/Math.max(30,Math.min(300,Number(bpm.value)||72)))};schedule();return;
    }
    if(mode==='Pad'){
     for(const interval of [0,key.endsWith('m')?3:4,7])practiceVoice(ctx,130.8128*2**((idx(key)+interval)/12),ctx.currentTime,0,.035,'triangle');
     return;
    }
    const input=await navigator.mediaDevices.getUserMedia({audio:true});
    if(active!==stop){input.getTracks().forEach(t=>t.stop());return}
    stream=input;const analyser=ctx.createAnalyser();analyser.fftSize=8192;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const spectrum=new Float32Array(analyser.frequencyBinCount),weights=Array(12).fill(0);
    status.textContent=mode==='Afinador'?'Toque uma corda solta.':'Cante ou toque por 15 segundos.';
    timer=setInterval(()=>{
     analyser.getFloatFrequencyData(spectrum);
     const bin=ctx.sampleRate/analyser.fftSize;
     let peak=Math.ceil(65/bin);
     for(let i=peak+1;i<1100/bin;i++)if(spectrum[i]>spectrum[peak])peak=i;
     if(spectrum[peak]<-55)return;
     const left=spectrum[peak-1],center=spectrum[peak],right=spectrum[peak+1];
     const offset=.5*(left-right)/(left-2*center+right);
     const midi=69+12*Math.log2((peak+(Number.isFinite(offset)?offset:0))*bin/440);
     const note=Math.round(midi),pitch=(note+120)%12;weights[pitch]++;
     if(mode==='Afinador')status.textContent=sharp[pitch]+(Math.floor(note/12)-1)+' · '+Math.round((midi-note)*100)+' cents';
    },120);
    if(mode==='Achar o tom')timeout=setTimeout(()=>{
     const result=estimatePracticeKey(weights);stop();status.textContent=result?'Tom provável: '+result:'Notas insuficientes para estimar o tom.';
    },15000);
   }catch{stop();status.textContent='Recurso indisponível. Confira o áudio e a permissão do microfone.'}
  };
 }
 panel.append(status);
}
function estimatePracticeKey(weights){
 if(weights.filter(n=>n>=2).length<3)return '';
 const profiles=[[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],[6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17]];
 let best=-Infinity,key='';
 profiles.forEach((profile,minor)=>{
  const mean=profile.reduce((a,b)=>a+b)/12,norm=Math.sqrt(profile.reduce((sum,n)=>sum+(n-mean)**2,0));
  for(let root=0;root<12;root++){
   const score=weights.reduce((sum,w,i)=>sum+w*(profile[(i-root+12)%12]-mean)/norm,0);
   if(score>best){best=score;key=sharp[root]+(minor?'m':'')}
  }
 });
 return key;
}
function practiceHome(header){
 const area=node('details','','panel practiceHome');area.append(node('summary','Ferramentas livres de ensaio'));header.after(area);
 const tone=node('select');tone.setAttribute('aria-label','Tom do pad');
 for(const key of allKeys)tone.add(new Option(key,key));tone.value='C';
 const label=node('label','Tom do pad');label.append(tone);area.append(label);
 mountPracticeTools(label,()=>({target:tone.value}),72);
 const books=node('div','','tools');books.innerHTML=link('Treino por instrumento','aprender','button')+link('Ler Violão do zero','livros','button');area.append(books);
}
function practiceBookPage(){
 main.innerHTML=heading('Violão do zero','Caderno de exercícios · Louvor Livre');
 const area=node('section','','panel');main.append(area);
 const lessons=[
  ['1 · Leia o diagrama','Leia da sexta corda (mais grave) à primeira. O círculo marca a corda solta e o × indica a corda abafada.',['Em','E']],
  ['2 · Toque três acordes','Toque cada corda separadamente. Compare com o áudio e ajuste os dedos até todas soarem.',['Am','A','D']],
  ['3 · Pratique as trocas','Com o metrônomo a 60 BPM, toque quatro pulsos de cada acorde. Repita e diminua o tempo entre as trocas.',['C','G','Bm7']],
  ['4 · Os oito juntos','Escolha dois acordes, alterne entre eles e depois pratique os demais.',['Em','E','Am','A','D','C','G','Bm7']]
 ];
 for(const [name,guide,chords] of lessons){
  const chapter=node('details');chapter.append(node('summary',name),node('p',guide));
  const diagrams=node('div','','practiceChords');chapter.append(diagrams);area.append(chapter);
  renderPracticeChords({version:'main',target:'C',versions:{main:{key:'C',pre:chords.map(c=>'<b>'+c+'</b>').join(' ')}}},diagrams);
 }
}
function instrumentPracticePage(){
 main.innerHTML=heading('Aprender','Escolha seu instrumento para praticar.');
 const panel=node('section','','panel'),choice=node('select'),label=node('label','Instrumento'),exercise=node('section');
 const lessons={
  'Violão':['Alterne Em, G, D e C. Faça quatro batidas por acorde e confira cada corda.',[0,7,12]],
  'Guitarra':['Na primeira corda, toque as casas 0, 3, 5 e 7. Ouça a frase em Mi e repita devagar.',[0,3,5,7]],
  'Baixo':['Na corda Lá, toque as casas 0, 2, 3 e 5. Mantenha cada nota por dois pulsos.',[0,2,3,5]],
  'Teclado':['Toque Dó, Mi e Sol em sequência. Depois toque Mi, Sol e Dó para praticar a primeira inversão.',[0,4,7,4,7,12]],
  'Sopros':['Ouça a frase em som de concerto e repita de ouvido. Sustente a última nota por quatro pulsos.',[0,2,4,5,7]],
  'Bateria':['Conte um, dois, três, quatro. Marque o bumbo em um e três e a caixa em dois e quatro. Use o metrônomo.',[]],
  'Canto':['Ouça a frase, escolha uma oitava confortável e cante os graus um, três, cinco, três e um.',[0,4,7,4,0]],
  'Libras':['Abra a letra do louvor. Divida o refrão em ideias, marque as pausas e ensaie a interpretação com uma pessoa fluente em Libras.',[]]
 };
 for(const instrument of Object.keys(lessons))choice.add(new Option(instrument,instrument));
 label.append(choice);panel.append(label,exercise);main.append(panel);
 function draw(){
  stopMusicPractice();const instrument=choice.value,[instruction,steps]=lessons[instrument];
  exercise.replaceChildren(node('h2',instrument),node('p',instruction));
  const root={Guitarra:64,Baixo:45,Violão:52}[instrument]||60;
  if(steps.length){
   const listen=node('button','Ouvir exercício');exercise.append(listen);
   listen.onclick=async()=>{
    stopMusicPractice();const ctx=new AudioContext();
    const stop=()=>{if(practiceCleanup.delete(stop))ctx.close().catch(()=>{})};practiceCleanup.add(stop);
    try{await ctx.resume();if(!practiceCleanup.has(stop))return;
     steps.forEach((step,i)=>practiceVoice(ctx,440*2**((root+step-69)/12),ctx.currentTime+.5*i,.46,.1,'triangle'));
     setTimeout(stop,steps.length*500+100);
    }catch{stop();notice('Áudio indisponível.')}
   };
  }
  if(instrument==='Violão')exercise.insertAdjacentHTML('beforeend',link('Abrir caderno de violão','livros','button'));
  if(instrument==='Libras')exercise.insertAdjacentHTML('beforeend',link('Escolher letra para ensaiar','musicas','button'));
  const tools=node('div');exercise.append(tools);mountPracticeTools(tools,()=>({target:sharp[root%12]}),60);
 }
 choice.onchange=draw;draw();practiceHome(panel);
}
function medleyPage(plan){
 main.innerHTML=link('Voltar ao repertório','cultos/'+plan.id,'back')+heading(plan.title,'Medley · '+plan.items.length+' música(s)');
 const tools=node('div','','tools'),list=node('section','','panel medleyReader');main.append(tools,list);
 const scope=['louvor.medley.v1',musicScope(),bandSession?.user.id||'local',plan.id].join('.');
 const read=k=>{try{return localStorage.getItem(scope+k)||''}catch{return ''}};
 const write=(k,v)=>{try{localStorage.setItem(scope+k,v)}catch{notice('A preferência vale apenas nesta leitura.')}};
 function picker(title,options,saved){
  const label=node('label',title),select=node('select');for(const [value,name] of options)select.add(new Option(name,value));
  if(options.some(([value])=>value===saved))select.value=saved;label.append(select);tools.append(label);return select;
 }
 const tone=picker('Tom do medley',[['','Tom de cada música'],...keys.map(k=>[k,k])],read('.tom'));
 const view=picker('Minha parte',[['cifra','Cifra'],['voz','Voz · letra'],['violao','Violão · diagramas'],['teclado','Teclado · notas']],read('.parte'));
 const suggest=node('button','Sugerir tom');tools.append(suggest);
 const roots=plan.items.map(i=>idx(forItem(i).target||'')).filter(n=>n>=0);
 suggest.disabled=!roots.length;
 suggest.onclick=()=>{
  const cost=n=>roots.reduce((sum,r)=>sum+Math.min((n-r+12)%12,(r-n+12)%12),0);
  tone.value=keys.reduce((best,k)=>cost(idx(k))<cost(idx(best))?k:best,keys[0]);tone.onchange();
 };
 tone.onchange=()=>{write('.tom',tone.value);drawSongs()};view.onchange=()=>{write('.parte',view.value);drawSongs()};
 let cursor=-1;
 const prev=node('button','Linha anterior'),next=node('button','Próxima linha');tools.append(prev,next);
 function visibleRows(container){
  return [...container.querySelectorAll('.block:not([hidden]) .phrase')].filter(row=>!row.querySelector('.phrase')&&row.textContent.trim()&&row.getClientRects().length);
 }
 let follow=false,broadcast=false,pending=Promise.resolve(),lastCue='';
 function highlight(line,send=true){
  const rows=visibleRows(list);if(!rows.length)return;
  cursor=Math.max(0,Math.min(rows.length-1,line));const row=rows[cursor];
  list.querySelector('.liveLine')?.classList.remove('liveLine');row.classList.add('liveLine');row.scrollIntoView({block:'center'});
  if(send&&broadcast){
   const article=row.closest('article'),body={planId:plan.id,itemId:article.dataset.item,line:Number(row.dataset.line)};
   pending=pending.then(()=>list.isConnected&&bandApi('/stage',{method:'POST',body})).catch(e=>notice(e.message));
  }
 }
 prev.onclick=()=>highlight(cursor-1);next.onclick=()=>highlight(cursor+1);
 if(bandSession&&!bandSession.offline&&(bandSession.role==='leader'||plan.team.includes(bandSession.user.id))){
  const leader=bandSession.role==='leader',live=node('button',leader?'Conduzir banda':'Acompanhar líder');tools.append(live);
  live.setAttribute('aria-pressed','false');
  live.onclick=()=>{
   if(leader){broadcast=!broadcast;live.setAttribute('aria-pressed',String(broadcast));if(broadcast)highlight(Math.max(0,cursor));return}
   follow=!follow;lastCue='';live.setAttribute('aria-pressed',String(follow));clearTimeout(bandTimer);
   async function poll(){
    if(!follow||!list.isConnected)return;
    try{
     const cue=await bandApi('/stage?planId='+encodeURIComponent(plan.id));
     if(!follow||!list.isConnected)return;
     if(cue&&lastCue!==JSON.stringify(cue)){
      const article=[...list.children].find(a=>a.dataset.item===cue.itemId);
      const rows=visibleRows(article||list),row=rows.find(r=>Number(r.dataset.line)>=cue.line)||rows.at(-1);
      if(article&&row){highlight(visibleRows(list).indexOf(row),false);lastCue=JSON.stringify(cue)}
     }
    }catch(e){follow=false;live.setAttribute('aria-pressed','false');notice(e.message)}
    if(follow&&list.isConnected)bandTimer=setTimeout(poll,1500);
   }
   if(follow)poll();
  };
 }
 function drawSongs(){
 list.replaceChildren();cursor=-1;

 for(const [index,item] of plan.items.entries()){
  const song=forItem(item),article=node('article');article.dataset.item=item.id;
  if(tone.value&&song.versions[song.version].key)song.target=tone.value+(song.versions[song.version].key.endsWith('m')?'m':'');
  article.append(node('h2',(index+1)+' · '+song.title),node('p',chartInfo(song)));
  if(!hasChart(song)){article.append(node('p','Cifra indisponível nesta versão.'));list.append(article);continue}
  const chart=node('div','','paper');renderChart(song,chart);
  let lineIndex=0;for(const row of chart.querySelectorAll('.phrase'))if(!row.querySelector('.phrase'))row.dataset.line=String(lineIndex++);
  if(view.value==='voz')chart.querySelectorAll('.chord').forEach(c=>c.remove());
  if(view.value==='violao'||view.value==='teclado'){
   const diagrams=node('div','','practiceChords');
   if(view.value==='violao')renderPracticeChords(song,diagrams);
   else{
    for(const name of new Set([...chart.querySelectorAll('.chord')].map(c=>c.textContent))){
     const shape=shapes[name];
     const notes=shape?[...new Set([...shape].flatMap((f,i)=>f==='x'?[]:[sharp[([40,45,50,55,59,64][i]+Number(f)+Number(song.capo||0))%12]]))]:[];
     diagrams.append(node('span',name+(notes.length?' · '+notes.join(' '):''),'voicing'));
    }
   }
   article.append(diagrams);
  }
  const blocks=[...chart.querySelectorAll('.block')].filter(b=>b.textContent.trim());
  const select=node('select'),label=node('label','Trecho');label.append(select);select.add(new Option('Música inteira',''));
  const sections=[];
  for(const block of blocks){
   const heading=block.querySelector('.section');
   if(heading||!sections.length)sections.push({title:heading?.textContent.trim()||'Início',blocks:[]});
   sections.at(-1).blocks.push(block);
  }
  sections.forEach((section,i)=>select.add(new Option(section.title,String(i))));
  const key=['louvor.medley.v1',musicScope(),bandSession?.user.id||'local',plan.id,item.id,item.version].join('.');
  try{const saved=localStorage.getItem(key);if(saved)select.value=String(sections.findIndex(s=>s.title===saved))}catch{}
  const draw=()=>sections.forEach((section,i)=>section.blocks.forEach(b=>b.hidden=Boolean(select.value)&&i!==Number(select.value)));
  select.onchange=()=>{draw();try{localStorage.setItem(key,sections[Number(select.value)]&&select.value?sections[Number(select.value)].title:'')}catch{notice('O trecho ficará selecionado apenas nesta leitura.')}};
  draw();article.append(label,chart);list.append(article);
 }
 }
 drawSongs();
}
