const $=id=>document.getElementById(id);
const sharp='C C# D D# E F F# G G# A A# B'.split(' '),flat='C Db D Eb E F Gb G Ab A Bb B'.split(' ');
const idx=n=>{const m=/^([A-G])([b#]?)/.exec(n);return m?(sharp.indexOf(m[1])+(m[2]==='#'?1:m[2]==='b'?-1:0)+12)%12:-1};
const node=(tag,txt,cls)=>{const e=document.createElement(tag);e.textContent=txt;if(cls)e.className=cls;return e};
function decode(s){const t=document.createElement('textarea');t.innerHTML=s.replace(/</g,'&lt;');return t.value}
function parse(data){
 const text=decode(data.pre.replace(/[\u200b-\u200d\ufeff]/g,'').replace(/<br\s*\/?>/gi,'\n').replace(/<(b|strong)\b[^>]*>/gi,'\x01').replace(/<\/(b|strong)>/gi,'\x02').replace(/<[^>]*>/g,'')).replace(/\r/g,'').replace(/\u00a0/g,' ');
 return text.trimEnd().split('\n');
}
function shift(chord,d,key){if(!d)return chord;const scale=key.includes('b')||key==='F'?flat:sharp;return chord.replace(/(^|\/)([A-G][#b]?)/g,(_,prefix,n)=>prefix+scale[(idx(n)+d+12)%12])}
function simplifyChord(chord){
 const match=/^([A-G][#b]?)(.*?)(\/[A-G][#b]?)?$/.exec(chord);if(!match)return chord;
 const [,root,quality,bass='']=match;
 if(!chordPattern.test(chord))return chord;
 if((quality.match(/\(/g)||[]).length!==(quality.match(/\)/g)||[]).length)return chord;
 let simple='';
 if(/^(?:m|min)/.test(quality)&&!/^maj/.test(quality))simple=/b5/.test(quality)?'dim':'m';
 else if(/^(?:dim|º|°|ø)/.test(quality))simple=quality.match(/^(?:dim|º|°|ø)/)[0];
 else if(/^(?:aug|\+)/.test(quality))simple=quality.match(/^(?:aug|\+)/)[0];
 const suspended=quality.match(/sus[24]?/);if(suspended)simple+=suspended[0];
 // Acordes com quinta alterada não são convertidos para uma tríade maior por engano.
 if(/[#b]5/.test(quality)&&simple!=='dim')return chord;
 return root+simple+bass;
}
function simplifiedArrangement(data){
 const pre=/<(?:b|strong)\b/i.test(data.pre)?data.pre:encodeChart(data.pre);
 return {key:data.key,pre:pre.replace(/<(b|strong)\b[^>]*>([^<]+)<\/\1>/gi,(_,tag,chord)=>{
  const simple=simplifyChord(chord);return '<b>'+simple+'</b>'+' '.repeat(Math.max(0,chord.length-simple.length));
 }),simplifiedFrom:'main'};
}
function playingKey(song){
 const sounding=song.target||song.versions[song.version].key;
 if(!sounding||!song.capo)return sounding;
 const root=(idx(sounding)-song.capo+12)%12;
 return (['C','Db','D','Eb','E','F','F#','G','Ab','A','Bb','B'][root])+(sounding.endsWith('m')?'m':'');
}
function chartInfo(song){
 const key=song.target||song.versions[song.version].key;
 return [key?'Tom '+key:'Tom a definir',key&&song.capo?'Toque em '+playingKey(song)+' com capo na '+song.capo+'ª casa':'',song.bpm?song.bpm+' BPM':''].filter(Boolean).join(' · ');
}
// Cifras coladas podem ter sido salvas sem as marcas <b> nos acordes (ex.:
// caracteres invisíveis impediram o reconhecimento na hora de salvar).
// Na leitura, uma linha só de acordes volta a ser tratada como acordes:
// negrito/cor no mesmo padrão das demais e transposição funcionando.
const chartChordPattern=/^[A-G][#b]?(?:(?:maj|min|sus|dim|aug|add|omit|maj7|m|M|º|°|ø|[0-9#b+()\-]|\/(?=\d))*)(?:\/[A-G][#b]?)?$/;
function markChordLine(line){
 if(line.includes('\x01'))return line;
 const parts=line.trim().split(/\s+/).filter(Boolean);
 const chordLine=parts.some(p=>chartChordPattern.test(p))&&parts.every(p=>chartChordPattern.test(p)||/^[()|:%·-]+$/.test(p));
 if(!chordLine)return line;
 return line.replace(/\S+/g,token=>chartChordPattern.test(token)?'\x01'+token+'\x02':token);
}
function visual(line,d,key,formatChord=value=>value){
 const row=node('div','','phrase');let offset=0,end=0;
 for(const token of line.split(/(\x01[^\x02]*\x02)/g)){
 if(token.startsWith('\x01')){const old=token.slice(1,-1),name=shift(old,d,key),v=formatChord(name),chord=node('b',v,'chord');chord.dataset.chord=name;row.append(chord);offset+=old.length;end+=v.length}
 else{const margin=token.match(/^ */)[0].length;const betweenChords=margin>0&&margin===token.length&&end>0;
 const gap=Math.max(betweenChords?1:0,offset+margin-end);row.append(document.createTextNode(' '.repeat(gap)+token.slice(margin)));offset+=token.length;end+=gap+token.length-margin}}
 if(/^\s*\[/.test(line))row.classList.add('section');return row
}
function renderChart(s,dest,formatChord,options={}){
 dest.replaceChildren();const data=s.versions[s.version];if(!data){dest.append(node('h3','Introdução'),node('div',['A','D/F#','E','D2'].map(c=>shift(c,idx(s.target)-9,s.target)).join('     '),'phrase chord'),node('p','Carregue a cifra para ver a letra, as seções e a tablatura disponível.'));return}
 const lines=parse(data),base=idx(data.key),key=playingKey(s),d=base<0||!key?0:idx(key)-base;let block=node('div','','block');dest.append(block);
 // Keep a chord line with its lyric, and a tablature system together.
 let pair=null,tabGroup=null;
 for(let line of lines){if(!line.trim()){block=node('div','','block');dest.append(block);pair=null;tabGroup=null;continue}
 const section=options.sectionHeadings&&line.match(/^(\s*\[[^\]]+\])\s*(.*)$/);if(section){block.append(visual(section[1],0,key));pair=null;tabGroup=null;line=section[2];if(!line.trim())continue}
 const tab=/^\s*[eBGDAE]?\s*\|[-\d]/i.test(line);
 if(tab){if(!tabGroup){tabGroup=node('div','','phrase');block.append(tabGroup);if(d)tabGroup.append(node('div','Tab no tom original','section'))}tabGroup.append(visual(line,0,s.target));pair=null;continue}
 tabGroup=null;
 line=markChordLine(line);
 if(line.includes('\x01')){pair=node('div','','phrase');block.append(pair);pair.append(visual(line,d,key,formatChord))}
 else{(pair||block).append(visual(line,d,key,formatChord));pair=null}}
}
const shapes = {
 A:'x02220', Am:'x02210', A7:'x02020', B:'x24442', Bm:'x24432', Bm7:'x24232', Em7:'022030', C9:'x32333',
 C:'x32010', C7:'x32310', D:'xx0232', Dm:'xx0231', D2:'xx0230',
 Dsus2:'xx0230', Dsus4:'xx0233', 'D/F#':'200232', E:'022100',
 Em:'022000', E7:'020100', F:'133211', Fm:'133111', 'F#m':'244222',
 G:'320003', G7:'320001', 'A/C#':'x42220', 'E/G#':'422100'
};
function chordCard(name){
 const card=node('div','','voicing');
 card.append(node('b',name));
 const shape=shapes[name];
 if(!shape)return card;
 const grid=node('div','','neck');
 grid.setAttribute('role','img');
 grid.setAttribute('aria-label','Da sexta à primeira corda: '+[...shape].map(f=>f==='x'?'abafada':f==='0'?'○':'×'+f).join(', '));
 [...shape].forEach((f,i)=>{
   const open=f==='x'||f==='0';
   const mark=node('span',open?(f==='0'?'○':'×'):'',open?'mark':'mark dot');
   mark.style.left=(1+i*9)+'px';mark.style.top=(open?0:14+(Number(f)-1)*10)+'px';
   grid.append(mark);
 });
 card.append(grid);return card;
}
