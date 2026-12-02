function pastedChords(html,plain){
 const template=document.createElement('template');
 template.innerHTML=html;
 template.content.querySelectorAll('script,style,noscript,title,template,[hidden]').forEach(el=>el.remove());
 const walker=document.createTreeWalker(template.content,NodeFilter.SHOW_TEXT);
 const ranges=[],parts=[];let offset=0,textNode;
 while((textNode=walker.nextNode())){
  const text=textNode.data,compact=text.replace(/\s/g,'');
  parts.push(compact);
  if(compact&&textNode.parentElement?.closest('b,strong,font[color],[style*="color" i],[data-chord],[class*="chord" i]')){
   let pos=offset;
   for(const m of text.matchAll(/\S+/g)){
    if(chordPattern.test(m[0]))ranges.push([pos,pos+m[0].length]);
    pos+=m[0].length;
   }
  }
  offset+=compact.length;
 }
 if(!ranges.length||parts.join('')!==plain.replace(/\s/g,''))return [];
 const index=[];for(let i=0;i<plain.length;i++)if(!/\s/.test(plain[i]))index.push(i);
 return ranges.map(([a,b])=>[index[a],index[b-1]+1]);
}
function chartEditor(input,existing){
 const wrapper=node('span','','chartInput'),mirror=node('pre','');mirror.setAttribute('aria-hidden','true');
 input.before(wrapper);wrapper.append(mirror,input);input.wrap='off';input.spellcheck=false;
 let previous=input.value,marks=[],pending=null,beforeEdit=null,dirty=false;
 if(existing){
  let cursor=0;
  for(const part of parse(existing).join('\n').split(/(\x01[^\x02]*\x02)/)){
   if(part.startsWith('\x01')){const length=part.length-2;marks.push([cursor,cursor+length]);cursor+=length}else cursor+=part.length;
  }
 }
 function sync(){
  mirror.style.width=(input.clientWidth+2)+'px';mirror.style.height=(input.clientHeight+2)+'px';
  mirror.scrollTop=input.scrollTop;mirror.scrollLeft=input.scrollLeft;
 }
 function paint(){mirror.innerHTML=encodeChart(input.value,marks,true)+'\u200b';sync()}
 input.addEventListener('beforeinput',()=>{beforeEdit={start:input.selectionStart,end:input.selectionEnd}});
 input.addEventListener('paste',e=>{
  const data=e.clipboardData;if(!data)return;
  const plain=data.getData('text/plain').replace(/\r\n?/g,'\n'),html=data.getData('text/html');
  pending=html&&plain?{start:input.selectionStart,end:input.selectionEnd,plain,marks:pastedChords(html,plain)}:null;
 });
 input.addEventListener('input',()=>{
  const next=input.value;let a=0,b=previous.length,c=next.length;
  const exactPaste=pending&&next===previous.slice(0,pending.start)+pending.plain+previous.slice(pending.end);
  if(exactPaste){a=pending.start;b=pending.end;c=a+pending.plain.length}
  else if(beforeEdit&&next.startsWith(previous.slice(0,beforeEdit.start))&&next.endsWith(previous.slice(beforeEdit.end))&&next.length>=beforeEdit.start+previous.length-beforeEdit.end){
   a=beforeEdit.start;b=beforeEdit.end;c=next.length-(previous.length-b);
  }else{while(a<b&&a<c&&previous[a]===next[a])a++;while(b>a&&c>a&&previous[b-1]===next[c-1]){b--;c--}}
  const delta=c-b;
  marks=marks.filter(([start,end])=>end<=a||start>=b).map(([start,end])=>start>=b?[start+delta,end+delta]:[start,end]);
  if(exactPaste)marks.push(...pending.marks.map(([start,end])=>[a+start,a+end]));
  marks.sort((x,y)=>x[0]-y[0]);pending=null;beforeEdit=null;dirty=true;previous=next;paint();
 });
 input.addEventListener('scroll',sync);
 const resize=new ResizeObserver(sync);resize.observe(input);
 const observer=new MutationObserver(()=>{if(!input.isConnected){resize.disconnect();observer.disconnect()}});
 observer.observe($('dialogBody'),{childList:true});
 paint();
 return {value:()=>existing&&!dirty?existing.pre:encodeChart(input.value,marks)};
}
