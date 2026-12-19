function packageBytes(bytes){return new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1}).format(bytes/(bytes<1000000?1000:1000000))+(bytes<1000000?' KB':' MB')}
function uploadPackageAudio(url,blob,{signal,onProgress=()=>{}}={}){
 return new Promise((resolve,reject)=>{
  const cancelled=()=>new DOMException('Envio cancelado.','AbortError');
  if(signal?.aborted){reject(cancelled());return}
  const request=new XMLHttpRequest();let settled=false;
  const finish=error=>{if(settled)return;settled=true;signal?.removeEventListener('abort',abort);request.upload.onprogress=null;error?reject(error):resolve();};
  const abort=()=>{request.abort();finish(cancelled())};
  request.open('PUT',url);request.timeout=600000;request.setRequestHeader('content-type',blob.type||'application/octet-stream');
  request.upload.onprogress=event=>onProgress(Math.min(blob.size,event.loaded));
  request.onload=()=>{if(request.status>=200&&request.status<300){onProgress(blob.size);finish()}else finish(Error('Falha no envio. Confira sua conexão e tente novamente.'))};
  request.onerror=()=>finish(Error('A conexão caiu durante o envio. Tente novamente.'));
  request.ontimeout=()=>finish(Error('O envio demorou demais. Confira sua conexão e tente novamente.'));
  request.onabort=()=>finish(cancelled());signal?.addEventListener('abort',abort,{once:true});try{request.send(blob)}catch(error){finish(error)}
 });
}
