const readerScrollSpeeds=Array.from({length:10},(_,index)=>(index+1)/2);
function readerScrollSpeed(value){const number=Number(value);return readerScrollSpeeds.includes(number)?number:1}
function startReaderScroll(speed,onStop){
 let active=true,frame=0,last=null,remainder=0;const rate=readerScrollSpeed(speed)/45;
 function cleanup(){active=false;if(frame)cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',visibility)}
 function finish(){if(!active)return;cleanup();onStop()}
 function visibility(){if(document.hidden)finish()}
 function tick(time){
  if(!active)return;if(window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-2){finish();return}
  if(last!==null){remainder+=Math.max(0,Math.min(100,time-last))*rate;const pixels=Math.floor(remainder+1e-7);remainder-=pixels;if(pixels)window.scrollBy(0,pixels)}
  last=time;frame=requestAnimationFrame(tick);
 }
 document.addEventListener('visibilitychange',visibility);frame=requestAnimationFrame(tick);return cleanup;
}
