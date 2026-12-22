function moveSongEntry(items,from,to){
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=items.length||to>=items.length||from===to)return false;
 const [entry]=items.splice(from,1);items.splice(to,0,entry);return true;
}
function songOrderHandle(list,row,index,label,onMove){
 row.dataset.songOrder=String(index);
 const handle=node('button','','songDragHandle');handle.type='button';handle.title='Arraste para mudar a ordem';handle.setAttribute('aria-label','Mover '+label+' · arraste ou use as setas');
 for(let i=0;i<6;i++)handle.append(node('i'));row.prepend(handle);
 let drag=null,frame=0;
 const clear=()=>{if(frame)cancelAnimationFrame(frame);frame=0;row.classList.remove('isDragging');list.querySelectorAll('.songDropTarget').forEach(e=>e.classList.remove('songDropTarget'));};
 const finish=async(cancel=false)=>{if(!drag)return;const current=drag;drag=null;clear();try{if(handle.hasPointerCapture?.(current.id))handle.releasePointerCapture(current.id);if(!cancel&&current.to!==index)await onMove(index,current.to)}catch(error){notice(error.message)}};
 handle.onpointerdown=event=>{if(event.button!==0)return;event.preventDefault();drag={id:event.pointerId,y:event.clientY,to:index};handle.setPointerCapture(event.pointerId);row.classList.add('isDragging');};
 function update(){frame=0;if(!drag)return;const rows=[...list.querySelectorAll('[data-song-order]')].filter(e=>!e.hidden);let target=null,distance=Infinity;for(const candidate of rows){const rect=candidate.getBoundingClientRect(),delta=Math.abs(drag.y-rect.top-rect.height/2);if(delta<distance){target=candidate;distance=delta}}if(target){drag.to=Number(target.dataset.songOrder);list.querySelectorAll('.songDropTarget').forEach(e=>e.classList.remove('songDropTarget'));if(target!==row)target.classList.add('songDropTarget')}
  const scroller=list.closest('dialog')||document.scrollingElement,rect=scroller===document.scrollingElement?{top:0,bottom:innerHeight}:scroller.getBoundingClientRect();if(drag.y<rect.top+65||drag.y>rect.bottom-65){scroller.scrollBy(0,drag.y<rect.top+65?-10:10);frame=requestAnimationFrame(update)}
 }
 handle.onpointermove=event=>{if(!drag||event.pointerId!==drag.id)return;event.preventDefault();drag.y=event.clientY;if(!frame)frame=requestAnimationFrame(update)};
 handle.onpointerup=()=>{if(drag){update();void finish()}};handle.onpointercancel=()=>void finish(true);handle.onlostpointercapture=()=>void finish(true);
 handle.onkeydown=async event=>{const delta=event.key==='ArrowUp'?-1:event.key==='ArrowDown'?1:0;if(!delta)return;event.preventDefault();const to=index+delta;if(!list.querySelector('[data-song-order="'+to+'"]'))return;try{await onMove(index,to);list.querySelector('[data-song-order="'+to+'"] .songDragHandle')?.focus({preventScroll:true})}catch(error){notice(error.message)}};
 return handle;
}
