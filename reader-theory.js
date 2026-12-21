// Pure music calculations shared by diagrams, context and degree notation.
function readerChord(name){
 const m=/^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(name);if(!m)return null;
 const root=idx(m[1]),q=m[2],minor=/^(m(?!aj)|min)/.test(q),dim=/^(dim|º|°|ø)/.test(q),aug=/^(aug|\+)/.test(q);
 if(!/^(?:(?:maj|min|sus|dim|aug|add|omit|m|M|º|°|ø|[0-9#b+()\-]))*$/.test(q)||/omit/.test(q))return null;
 let intervals=q==='5'?[0,7]:[0,/sus2/.test(q)?2:/sus/.test(q)?5:minor||dim?3:4,dim?6:aug?8:7];
 if(/b5/.test(q))intervals[2]=6;if(/#5/.test(q))intervals[2]=8;
 if(/(?:7|9|11|13)/.test(q)&&!/add/.test(q))intervals.push(/^(dim|º|°)/.test(q)?9:/(maj|M)/.test(q)?11:10);
 if(/6/.test(q)&&!/13/.test(q))intervals.push(9);
 if(/9|add2/.test(q))intervals.push(/b9/.test(q)?1:/#9/.test(q)?3:2);
 if(/11|add4/.test(q))intervals.push(/#11/.test(q)?6:5);
 if(/13/.test(q))intervals.push(/b13/.test(q)?8:9);
 const pitches=[...new Set(intervals.map(i=>(root+i)%12))],bass=m[3]?idx(m[3]):root;
 const names=(m[1].includes('b')||m[1]==='F')?flat:sharp;
 return {name,root,quality:q,minor,intervals,pitches,bass,notes:pitches.map(p=>names[p]),bassName:m[3]||m[1]};
}
function readerDegree(name,key){
 const root=idx(key);if(root<0)return name;
 const scale=key.endsWith('m')?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11];
 const romans=['I','II','III','IV','V','VI','VII'];
 const degree=note=>{const delta=(idx(note)-root+12)%12,index=scale.indexOf(delta);if(index>=0)return romans[index];const below=scale.findIndex(n=>(n+1)%12===delta);return below>=0?'♯'+romans[below]:'♭'+romans[scale.findIndex(n=>(n+11)%12===delta)]};
 return name.replace(/(^|\/)([A-G][#b]?)/g,(_,prefix,n)=>prefix+degree(n));
}
function readerHarmony(name,key){
 const chord=readerChord(name),root=idx(key);if(!chord||root<0)return null;
 const minor=key.endsWith('m'),scale=minor?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11],qualities=minor?['m','dim','','m','m','','']:['','m','m','','','m','dim'];
 const names=key.includes('b')||key==='F'?flat:sharp;
 const field=scale.map((n,i)=>names[(root+n)%12]+qualities[i]),degree=scale.indexOf((chord.root-root+12)%12);
 const diatonic=chord.pitches.every(p=>scale.includes((p-root+12)%12));
 const functions=minor?['Tônica','Subdominante','Tônica','Subdominante','Dominante','Subdominante','Dominante']:['Tônica','Subdominante','Tônica','Subdominante','Dominante','Tônica','Dominante'];
 return {field,degree:readerDegree(name,key),diatonic,function:diatonic&&degree>=0?functions[degree]:'Fora do campo diatônico',description:diatonic?'Função de referência no campo '+(minor?'menor natural.':'maior.'):'Pode ser empréstimo, dominante secundário ou passagem. A função depende da progressão.'};
}
function readerFingering(name,instrument){
 const chord=readerChord(name);if(!chord)return null;
 const tuning=instrument==='cavaco'?[50,55,59,62]:[40,45,50,55,59,64];
 if(instrument!=='cavaco'&&shapes[name])return {tuning,frets:[...shapes[name]].map(f=>f==='x'?-1:Number(f))};
 let best=null,bestCost=Infinity;
 for(let position=0;position<=9;position++){
  const options=tuning.map(note=>[-1,...Array.from({length:4},(_,i)=>position+i),...(position?[0]:[])].filter(f=>f<0||chord.pitches.includes((note+f)%12)||((note+f)%12===chord.bass)));
  function search(frets){
   if(frets.length<tuning.length){for(const fret of options[frets.length])search([...frets,fret]);return}
   const played=frets.flatMap((f,i)=>f<0?[]:[tuning[i]+f]);if(played.length<3||Math.min(...played)%12!==chord.bass||!chord.pitches.every(p=>played.some(n=>n%12===p)))return;
   const pressed=frets.filter(f=>f>0);if(pressed.length&&Math.max(...pressed)-Math.min(...pressed)>3)return;
   const cost=frets.filter(f=>f<0).length*5+pressed.reduce((a,b)=>a+b,0)+new Set(pressed).size*2;
   if(cost<bestCost){bestCost=cost;best={tuning,frets}}
  }search([]);
 }return best;
}
