function readerFontSize(value){
 const number=Number(value);return Number.isFinite(number)?Math.round(Math.max(12,Math.min(40,number))*2)/2:17;
}
function mountReaderZoom(element,{getSize,onStart=()=>{},onCommit=()=>{}}){
 let pinch=null,frame=0,pending=null,suppressUntil=0;
 const distance=touches=>Math.hypot(touches[0].clientX-touches[1].clientX,touches[0].clientY-touches[1].clientY);
 const midpoint=touches=>({x:(touches[0].clientX+touches[1].clientX)/2,y:(touches[0].clientY+touches[1].clientY)/2});
 const prevent=event=>{if(event.cancelable)event.preventDefault()};
 function apply(){
  frame=0;if(!pinch||pending===null)return;const size=pending;pending=null;pinch.size=size;
  element.style.setProperty('--chart-size',size+'px');
  const bounds=element.getBoundingClientRect();element.scrollLeft=pinch.contentX*size/pinch.initialSize-(pinch.center.x-bounds.left);
  if(pinch.anchor?.isConnected){const rect=pinch.anchor.getBoundingClientRect();window.scrollBy(0,rect.top+pinch.anchorRatio*rect.height+pinch.anchorOffset-pinch.center.y)}
 }
 function start(event){
  if(event.touches.length!==2||pinch)return;const span=distance(event.touches);if(span<10)return;
  prevent(event);const center=midpoint(event.touches),bounds=element.getBoundingClientRect(),hit=document.elementFromPoint(center.x,center.y),candidate=hit?.closest('.phrase,.lyricsText');let anchor=candidate&&element.contains(candidate)?candidate:null;
  if(!anchor){let nearest=Infinity;for(const row of element.querySelectorAll?.('.phrase,.lyricsText')||[]){if(row.querySelector('.phrase'))continue;const r=row.getBoundingClientRect(),gap=Math.max(r.top-center.y,center.y-r.bottom,0);if(gap<nearest){nearest=gap;anchor=row}}}
  const rect=anchor?.getBoundingClientRect(),size=readerFontSize(getSize()),anchorRatio=rect?.height?Math.max(0,Math.min(1,(center.y-rect.top)/rect.height)):0;
  pinch={distance:span,initialSize:size,size,center,contentX:center.x-bounds.left+element.scrollLeft,anchor,anchorRatio,anchorOffset:rect?center.y-rect.top-anchorRatio*rect.height:0};onStart();
 }
 function move(event){
  if(!pinch){if(event.touches.length===2)start(event);return}
  prevent(event);if(event.touches.length!==2)return;pinch.center=midpoint(event.touches);pending=readerFontSize(pinch.initialSize*distance(event.touches)/pinch.distance);
  if(!frame)frame=requestAnimationFrame(apply);
 }
 function finish(event){
  if(!pinch||event?.touches?.length>=2)return;
  if(frame){cancelAnimationFrame(frame);frame=0}apply();const size=pinch.size;pinch=null;pending=null;suppressUntil=Date.now()+400;onCommit(size);
 }
 function click(event){if(pinch||Date.now()<suppressUntil){event.preventDefault();event.stopImmediatePropagation()}}
 function gesture(event){prevent(event)}
 element.addEventListener('touchstart',start,{passive:false});element.addEventListener('touchmove',move,{passive:false});
 element.addEventListener('touchend',finish);element.addEventListener('touchcancel',finish);
 element.addEventListener('gesturestart',gesture,{passive:false});element.addEventListener('gesturechange',gesture,{passive:false});
 element.addEventListener('click',click,true);
 return ()=>{if(frame)cancelAnimationFrame(frame);pinch=null;pending=null;element.removeEventListener('touchstart',start);element.removeEventListener('touchmove',move);element.removeEventListener('touchend',finish);element.removeEventListener('touchcancel',finish);element.removeEventListener('gesturestart',gesture);element.removeEventListener('gesturechange',gesture);element.removeEventListener('click',click,true)};
}
