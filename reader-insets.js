function mountReaderInsets(){
 const main=document.querySelector('main');if(!main)return;
 const previous=main.style.paddingBottom;let frame=0;
 const update=()=>{frame=0;let inset=96;for(const element of document.querySelectorAll('.appBottomNavigation,.readerAudioPanel,.performanceDock')){const rect=element.getBoundingClientRect();if(rect.height&&getComputedStyle(element).position==='fixed')inset=Math.max(inset,innerHeight-rect.top)}main.style.paddingBottom=Math.ceil(inset+24)+'px'};
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(update)};
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
 document.querySelectorAll('.appBottomNavigation,.readerAudioPanel,.performanceDock').forEach(element=>observer?.observe(element));window.addEventListener('resize',schedule);schedule();
 return ()=>{if(frame)cancelAnimationFrame(frame);observer?.disconnect();window.removeEventListener('resize',schedule);main.style.paddingBottom=previous};
}
