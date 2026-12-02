const partTypes=[
 ['pre',/^(?:pre[ -]?(?:refrao|chorus)|pre estribilho)/],
 ['chorus',/^(?:refrao|chorus|estribilho)/],
 ['intro',/^(?:intro|introducao)/],['solo',/^(?:solo|riff)/],
 ['bridge',/^(?:ponte|bridge)/],['end',/^(?:final|outro|coda|encerramento)/],
 ['verse',/^(?:verso|verse|estrofe|parte|(?:primeira|segunda|terceira|quarta) parte)/],
 ['interlude',/^(?:interludio|instrumental)/]
];
const normalizePart=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
function partHeading(line){
 const bracket=line.match(/^\s*\[([^\]]+)\]\s*/);
 if(bracket)return {label:bracket[1],rest:line.slice(bracket[0].length)};
 const title=line.trim().replace(/:$/,'');
 if(/^(?:introducao|intro|verso|verse|estrofe|(?:primeira|segunda|terceira|quarta) parte|parte|pre[ -]?(?:refrao|chorus)|refrao|chorus|estribilho|ponte|bridge|riff|solo|interludio|instrumental|final|outro|coda)(?:\s+\d+)?(?:\s*\(\d+x\))?$/i.test(normalizePart(title)))return {label:title,rest:''};
 return null;
}
function guitarInput(song,mode){
 const version=song.versions[song.version],lines=parse(version);
 const shapeKey=playingKey(song),delta=version.key&&shapeKey?idx(shapeKey)-idx(version.key):0;
 const marked=lines.some(line=>partHeading(line));
 const structure=[];let current;
 for(const line of lines){
   const heading=partHeading(line);
   if(heading||(!current&&line.trim())){
     current={label:heading?.label||'Trecho '+(structure.length+1),chords:[]};
     structure.push(current);
   }
   if(!line.trim()&&!marked){current=null;continue}
   if(!current)continue;
   for(const match of (heading?.rest??line).matchAll(/\x01([^\x02]+)\x02/g)){
     const chord=shift(match[1],delta,shapeKey);
     if(current.chords.at(-1)!==chord)current.chords.push(chord);
   }
 }
 return {title:song.title,mode,chart:lines.join('\n').replace(/[\x01\x02]/g,''),originalKey:version.key||'',
   soundingKey:song.target||version.key||'',shapeKey:shapeKey||'',capo:song.capo||0,bpm:song.bpm||null,structure};
}
function playableRoot(chord,strings){
 const pitch=idx(chord);
 if(pitch<0)return null;
 return strings.map(([name,open])=>({name,fret:(pitch-open+12)%12})).sort((a,b)=>a.fret-b.fret)[0];
}
const trebleStrings=[['Si (2ª)',11],['Sol (3ª)',7],['Mi aguda (1ª)',4]];
function noteLocation(chord){
 const p=playableRoot(chord,trebleStrings);
 return p?p.name+', '+(p.fret?'casa '+p.fret:'solta'):'cordas agudas';
}
function localDirections(part,input,index){
 const type=partTypes.find(([,pattern])=>pattern.test(normalizePart(part.label)))?.[0]||'other';
 const full=input.mode==='Completo', first=part.chords[0], root=first?.match(/^[A-G][b#]?/)?.[0];
 const neck=root?'Comece em '+root+' na corda '+noteLocation(root)+'.':'Use as cordas Sol, Si e Mi aguda de um acorde que você já conhece.';
 const base={index:index+1,dynamic:'Suave',action:full?'Arpeje o acorde nas cordas mais finas.':'Sustente uma nota de cada acorde.',rhythm:'Toque na mudança de acorde e deixe soar até a próxima troca.',neck,
   tone:'Som limpo, com pouco reverb. Deixe a primeira palhetada aparecer.',cue:'Ouça a mão direita do violão e encaixe sua entrada no espaço entre duas batidas.'};
 const repeatedVerse=type==='verse'&&input.structure.slice(0,index).some(p=>partTypes.find(([,pattern])=>pattern.test(normalizePart(p.label)))?.[0]==='verse');
 if(repeatedVerse)return {...base,action:'Responda à voz só no fim de uma frase.',rhythm:'Espere o cantor respirar. Toque uma nota do acorde que estiver soando e volte ao silêncio.',cue:'Peça ao vocalista para cantar o verso inteiro e escolha com ele uma única respiração para sua entrada.'};
 if(type==='verse')return {...base,dynamic:'Pausa',action:'Deixe a voz e o violão começarem sozinhos.',rhythm:'Conte a pulsação em silêncio durante esta parte.',neck:'Abafe as cordas com a mão. Prepare o primeiro acorde da próxima parte.',tone:'Deixe o som limpo preparado para a entrada.',cue:'Combine com o baterista uma virada curta para avisar quando entrar.'};
 if(type==='intro')return {...base,action:full?'Toque as três cordas agudas do acorde, uma de cada vez.':'Faça uma camada suave com uma nota longa.',rhythm:'Palhete uma vez por troca. Se tiver pedal de volume, suba o som depois da palhetada.',cue:'Escute a entrada da voz e corte a última nota antes da primeira frase.'};
 if(type==='pre'||type==='bridge')return {...base,dynamic:'Média',action:full?'Arpeje as cordas Sol, Si e Mi aguda do acorde.':'Toque uma nota por troca e cresça junto com a bateria.',rhythm:'Comece com um ataque por acorde. Acrescente um segundo ataque quando a banda crescer.',cue:'Combinem em qual repetição a bateria vai abrir o chimbal. Aumente a intensidade nessa volta.'};
 if(type==='chorus'){
   if(full)return {...base,dynamic:'Forte',action:'Use as três notas agudas do acorde como uma abertura para o refrão.',rhythm:'Ataque as três cordas na entrada e toque cada uma separadamente nas trocas seguintes.',tone:'Drive leve. Regule o volume para a voz continuar à frente.',cue:'Entre junto com o primeiro ataque do prato e deixe o violão sustentar a batida.'};
   const simplePower=first&&part.chords.every(c=>/^[A-G][#b]?(?:m|maj7|7|m7|5|sus[24]?)?(?:\/[A-G][#b]?)?$/.test(c));
   const p=simplePower&&playableRoot(root,[['Mi grave (6ª)',4],['Lá (5ª)',9]]);
   return {...base,dynamic:'Forte',action:p?'Toque duas cordas por acorde (power chord).':'Marque cada troca com a nota principal do acorde.',
     rhythm:'Dê uma palhetada para baixo por troca. Segure o som enquanto o violão mantém o ritmo.',
     neck:p?'No '+first+', toque a corda '+p.name+' na casa '+p.fret+' e a corda vizinha mais fina na casa '+(p.fret+2)+'. Casa 0 é corda solta.':neck,
     tone:'Use drive leve, com volume parecido com o som limpo.',cue:'Marque a primeira troca junto com o bumbo. Se embolar com o baixo, sustente só a nota mais aguda.'};
 }
 if(type==='solo'){
   const p=input.shapeKey&&playableRoot(input.shapeKey,trebleStrings);
   return {...base,dynamic:'Média',action:'Experimente uma resposta de duas notas e deixe uma pausa.',
     rhythm:'Toque a primeira nota, segure a segunda e espere a próxima frase.',
     neck:p?'Na pentatônica de '+input.shapeKey+', experimente a corda '+p.name+', casas '+p.fret+' e '+(p.fret+(input.shapeKey.endsWith('m')?3:2))+'.':neck,
     tone:'Use um pouco de sustain e reverb curto.',cue:'Combine com o vocalista onde sua frase instrumental termina.'};
 }
 if(type==='end')return {...base,action:'Sustente o último acorde e encerre junto com a banda.',rhythm:'Uma palhetada no último acorde. Espere o sinal da bateria para abafar.',neck:part.chords.length?'No último acorde, experimente a nota principal na corda '+noteLocation(part.chords.at(-1))+'.':neck,cue:'Ensaiem só o último ataque e o corte até os dois acontecerem juntos.'};
 return base;
}
function lessonPhrase(input){
 const {originalKey,soundingKey,capo}=input;
 if(!originalKey||!soundingKey||originalKey.endsWith('m')!==soundingKey.endsWith('m'))return [];
 const minor=soundingKey.endsWith('m'),root=idx(soundingKey);
 const position=playableRoot(input.shapeKey,trebleStrings);
 const names=soundingKey.includes('b')?flat:sharp;
 return [0,minor?3:4,0].map(interval=>({
   name:interval===0?soundingKey.replace(/m$/,''):names[(root+interval)%12],
   string:position.name,fret:position.fret+interval
 }));
}
const lessonTempo=60;
const openStringMidi={'Mi aguda (1ª)':64,'Si (2ª)':59,'Sol (3ª)':55};
let lessonPlayback=null;
function stopLessonAudio(){
 const play=lessonPlayback;
 if(!play)return;
 lessonPlayback=null;
 play.stopButton.disabled=true;
 clearTimeout(play.timer);
 play.output?.disconnect();
 play.context.close().catch(()=>{});
 play.status.textContent='';
}
function stopLessonSection(button,keyboardActivation){
 if(lessonPlayback?.stopButton!==button)return;
 const repeat=keyboardActivation&&button.ownerDocument.activeElement===button
   ?button.parentElement.querySelector('[data-lesson="play"]'):null;
 stopLessonAudio();
 if(repeat?.isConnected)repeat.focus({preventScroll:true});
}
async function hearLesson(phrase,capo,status,active){
 stopLessonAudio();
 if(!phrase.length||!active())return;
 let play;
 try{
   const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
   if(!Audio)throw Error();
   const stopButton=status.parentElement.querySelector('[data-lesson="stop"]');
   play={context:new Audio(),status,stopButton};
   lessonPlayback=play;
   stopButton.disabled=false;
   const ctx=play.context;
   if(ctx.state!=='running')await ctx.resume();
   if(lessonPlayback!==play)return;
   if(!active()){stopLessonAudio();return}
   play.output=ctx.createGain();
   play.output.gain.value=0.055;
   play.output.connect(ctx.destination);
   const start=ctx.currentTime+0.025,beat=60/lessonTempo;
   phrase.forEach((note,i)=>{
     const midi=openStringMidi[note.string]+capo+note.fret;
     const tone=ctx.createOscillator(),envelope=ctx.createGain();
     const on=start+i*beat,off=on+beat;
     tone.type='sine';
     tone.frequency.value=440*2**((midi-69)/12);
     tone.connect(envelope);envelope.connect(play.output);
     envelope.gain.setValueAtTime(0,on);
     envelope.gain.linearRampToValueAtTime(1,on+0.015);
     envelope.gain.linearRampToValueAtTime(0,off);
     tone.start(on);tone.stop(off);
   });
   status.textContent='Tocando a frase.';
   play.timer=setTimeout(()=>{if(lessonPlayback===play)stopLessonAudio()},(start-ctx.currentTime+4*beat)*1000);
 }catch{
   if(play&&lessonPlayback!==play)return;
   stopLessonAudio();
   status.textContent='Áudio indisponível. Acompanhe os quatro pulsos da aula escrita.';
 }
}
function sectionLesson(part,input,phrase){
 const instrumental=/^(solo|interl[uú]dio|instrumental)\b/i.test(normalizePart(part.label));
 const cue=instrumental?'Espere a voz terminar. Combine uma deixa, como uma virada do baterista, e entre no primeiro pulso seguinte.':'Enquanto houver voz, escute ou fique na base. Reserve a frase para um espaço instrumental combinado com a banda.';
 const chords=part.chords;
 const accompaniment=chords.length?'Formas da cifra, na ordem das mudanças: '+chords.join(' → ')+'.':'Sem acordes marcados aqui. Marque o pulso com cordas abafadas até confirmar a harmonia.';
 const beats=Array.from({length:4},(_,i)=>{
   const note=phrase[i];
   const label=i===3?'Pausa':note?note.name:'Abafado';
   const position=note?'Corda '+note.string+' · casa '+note.fret:i===3?'Abafe e espere':'Ataque curto';
   return `<li><small>Pulso ${i+1}</small><strong>${esc(label)}</strong><span>${esc(position)}</span></li>`;
 }).join('');
 return `<div class="lessonCues"><p><b>Entrada</b> ${esc(cue)}</p><p><b>Volta</b> Ao sinal da banda ou antes da voz, termine a frase e retome a base.</p></div>
 <p><strong>Violão</strong> · ${phrase.length?'No treino, sustente a forma de '+esc(input.shapeKey)+'. ':''}Bata no 1 e no 3. Deixe soar no 2 e no 4.</p>
 <p><strong>Guitarra</strong> · ${phrase.length?'Treine a frase sobre esse acorde.':'Confirme o tom com a banda. Até lá, use cordas abafadas.'}</p>
 <ol class="lessonBeats" aria-label="Quatro pulsos de treino">${beats}</ol>
 ${phrase.length?`<div>Treino a ${lessonTempo} BPM · um pulso por segundo. <button type="button" data-lesson="play">Ouvir frase</button> <button type="button" data-lesson="stop" disabled>Parar</button> <span role="status"></span></div>`:''}
 <details class="lessonMore"><summary>Acordes e orientações da seção</summary><p>${esc(accompaniment)}</p>`;
}
function bindGuitarGuide(song,mount){
 mount.innerHTML='<summary>Guia de guitarra e violão · aula prática por seção</summary><div class="guitarBody"></div>';
 const content=mount.querySelector('.guitarBody');
 let mode='Simplificado',revision=0;
 async function draw(){
   stopLessonAudio();
   const drawId=++revision, data=guitarInput(song,mode),version=song.versions[song.version];
   const active=()=>mount.isConnected&&revision===drawId;
   const structure=data.structure, typed=structure.some(p=>!/^Trecho \d+$/.test(p.label));
   const tooLarge=data.chart.length>32000||structure.length>32||structure.some(p=>p.label.length>250);
   const apiData={...data,structure:structure.map(p=>({...p,chords:p.chords.slice(0,48)}))};
   content.innerHTML=`<div class="guitarBar"><label>Como tocar<select class="guideMode">${opt('Simplificado','Simplificado',mode)}${opt('Completo','Completo',mode)}</select></label><span>${esc(chartInfo(song))}</span></div>
   ${!typed?'<p>Os trechos seguem os blocos da cifra. Marque [Verso], [Refrão] ou [Solo] no editor para receber dicas específicas.</p>':''}
   ${data.capo?'<p>Conte as casas a partir do capotraste. Casa 0 é a corda solta com o capo.</p>':''}
   <p>A frase é um exercício original para o ensaio. Os quatro pulsos são uma contagem de treino. Confira a métrica e as entradas da gravação com a banda. Use afinação padrão (6ª à 1ª: Mi, Lá, Ré, Sol, Si, Mi). Casa 0 significa corda solta.</p>
   <div class="guideSource"><strong class="guideLabel">Sugestões locais</strong><button type="button" class="generateGuide" hidden>Personalizar com IA</button></div>
   <p class="guideStatus" role="status"></p><div class="guideParts"></div>`;
   const button=content.querySelector('.generateGuide'),status=content.querySelector('.guideStatus');
   content.querySelector('.guideMode').onchange=e=>{mode=e.target.value;draw()};
   const labeled=namedSections(structure);
   const phrase=lessonPhrase(data);
   content.onclick=e=>{
     const control=e.target.closest('[data-lesson]');
     if(!control)return;
     if(control.dataset.lesson==='stop')stopLessonSection(control,e.detail===0);
     else hearLesson(phrase,data.capo,control.parentElement.querySelector('[role=status]'),()=>active()&&mount.open&&control.isConnected);
   };
   function cards(rows){
     if(lessonPlayback&&content.contains(lessonPlayback.status))stopLessonAudio();
     content.querySelector('.guideParts').innerHTML=structure.map((part,i)=>{
       const g=rows[i],isSolo=/^(solo|riff)/i.test(part.label.trim());
       const agreed=(version.bandNotes||[]).filter(n=>sameSection(n,labeled[i])).map(n=>'<p class="agreed"><strong>Combinado da banda</strong><br>'+esc(n.text)+'</p>').join('');
       const sequence=part.chords.slice(0,12).join(' → ')+(part.chords.length>12?' …':'');
       const roots=[...new Set(part.chords.map(chord=>chord.match(/^[A-G][b#]?/)?.[0]).filter(Boolean))];
       const notes=g.dynamic!=='Pausa'&&roots.length?'<details class="guideNotes"><summary>Onde achar as notas de apoio</summary><ul>'+roots.map(root=>'<li><b>'+esc(root)+'</b> · corda '+esc(noteLocation(root))+'</li>').join('')+'</ul></details>':'';
       return `<article class="guidePart"><header><h3>${esc(part.label)}</h3><span class="guitarLevel ${g.dynamic==='Pausa'?'rest':''}">${esc(g.dynamic)}</span></header>
         ${agreed}${sectionLesson(part,data,phrase)}<p class="guideAction">${esc(g.action)}</p>${sequence?'<p class="guideChords">'+esc(sequence)+'</p>':''}
         <dl>${[['Ritmo',g.rhythm],['No braço',g.neck],['Timbre',g.tone],['No ensaio',g.cue]].map(([k,v])=>'<dt>'+k+'</dt><dd>'+esc(v)+'</dd>').join('')}</dl>${notes}
         ${isSolo?'<p>Frase sugerida para o ensaio. <a target="_blank" rel="noopener" href="https://www.songsterr.com/?pattern='+encodeURIComponent(song.title+' '+song.artist)+'">Buscar a tablatura original no Songsterr ↗</a></p>':''}</details></article>`;
     }).join('');
   }
   cards(structure.map((part,i)=>localDirections(part,data,i)));
   const cached=version.guitarGuides?.[mode];
   let signature;
   if(crypto.subtle && !tooLarge){
     const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(apiData)));
     if(!active())return;
     signature=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
     if(cached?.signature===signature && validGuide(cached,structure.length)){
       cards(cached.sections);content.querySelector('.guideLabel').textContent='Guia de IA salvo';return;
     }
   }
   if(tooLarge||!structure.length){status.textContent='O guia local cobre a cifra inteira. A personalização por IA aceita até 32 seções e 32 mil caracteres.';return}
   let enabled=false;
   if(/^https?:$/.test(location.protocol)){
     try{const response=await fetch('/api/guia',{signal:AbortSignal.timeout(4000)});enabled=response.ok&&(await response.json()).enabled===true}catch{}
   }
   if(!active())return;
   if(!enabled){status.textContent='Para personalizar com IA, abra o app pelo servidor local com a chave da OpenAI configurada.';return}
   button.hidden=false;status.textContent='Ao gerar, a cifra, o tom e as seções são enviados à OpenAI.';
   button.onclick=async()=>{
     button.disabled=true;status.textContent='Preparando as orientações por seção…';
     try{
       const response=await fetch('/api/guia',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(apiData),signal:AbortSignal.timeout(85000)});
       const guide=await response.json();
       if(!response.ok)throw Error(guide.message||'Não foi possível gerar o guia.');
       if(!validGuide(guide,structure.length))throw Error('A IA retornou seções incompletas. Tente novamente.');
       if(!active())return;
       const saved=signature&&await commit(n=>{
         const v=n.songs.find(s=>s.id===song.id).versions[song.version];
         v.guitarGuides={...v.guitarGuides,[mode]:{signature,sections:guide.sections}};
       },active);
       if(!active())return;
       if(saved)version.guitarGuides={...version.guitarGuides,[mode]:{signature,sections:guide.sections}};
       cards(guide.sections);content.querySelector('.guideLabel').textContent=saved?'Guia de IA salvo':'Guia de IA';
       status.textContent=saved?'Disponível neste navegador para o próximo ensaio.':'Guia disponível nesta tela. Não foi possível gravar uma cópia local.';
       button.hidden=true;
     }catch(err){if(active())status.textContent=(err.name==='TimeoutError'?'A geração demorou mais que o esperado.':err.message)+' As sugestões locais continuam disponíveis.'}
     finally{button.disabled=false}
   };
 }
 mount.addEventListener('toggle',()=>{
   if(!mount.open&&lessonPlayback&&content.contains(lessonPlayback.status))stopLessonAudio();
   if(mount.open&&!content.childElementCount)draw();
 });
}
