const sampleLanguages={pt:'Português',en:'Inglês',es:'Espanhol',fr:'Francês',click:'Click',other:'Outros'};
function sampleInfo(path){
 if(!/\.(wav|mp3|m4a|ogg|flac)$/i.test(path)||path.startsWith('__MACOSX/')||/\/(?:Processed|Freeze)\//i.test(path))return null;
 const language=/Portug[ue]se|Portuguese/i.test(path)?'pt':/English/i.test(path)?'en':/Spanish/i.test(path)?'es':/French/i.test(path)?'fr':/Click Tracks\//i.test(path)?'click':'other';
 const kind=language==='click'?'click':'guide',original=path.split('/').at(-1),raw=original.replace(/\.[^.]+$/,'').replace(/^(?:Portug[ue]se|Portuguese|English(?: Female)?|French(?: Guide)?|Spanish(?: Guide)?|New Click)\s*-\s*/i,'').trim();
 const labels={'Pre Chorus':'Pré-refrão','Post Chorus':'Pós-refrão',Chorus:'Refrão',Verse:'Verso',Bridge:'Ponte',Intro:'Introdução',Outro:'Final',Ending:'Encerramento',Keys:'Teclado',Bass:'Baixo',Drums:'Bateria',Guitar:'Guitarra','All In':'Todos entram','Drums In':'Entra bateria','Last Time':'Última vez','Key Change Up':'Subir o tom','Key Change Down':'Descer o tom',Softly:'Suave','Big Ending':'Final forte',Instrumental:'Instrumental',Solo:'Solo',Break:'Pausa',Build:'Crescer','Slowly Build':'Crescer aos poucos',Hold:'Sustentar',Interlude:'Interlúdio',Refrain:'Refrão'};
 const match=/^(.*?)(\s+\d+)?$/.exec(raw),name=language==='pt'?(labels[match[1]]||match[1])+(match[2]||''):raw;
 return {name,original,language,kind,category:/Dynamic Cues|Guide Cues/i.test(path)?'Entradas e dinâmica':kind==='click'?'Sons de click':'Partes e contagem'};
}
function sampleDatabase(){return new Promise((resolve,reject)=>{const request=indexedDB.open('louvor-livre-samples',1);request.onupgradeneeded=()=>request.result.createObjectStore('samples',{keyPath:'id'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})}
async function sampleStore(mode,operation,{signal}={}){const connection=await sampleDatabase();try{return await new Promise((resolve,reject)=>{
 if(signal?.aborted){reject(new DOMException('Importação cancelada.','AbortError'));return}
 const transaction=connection.transaction('samples',mode),abort=()=>transaction.abort();signal?.addEventListener('abort',abort,{once:true});let request;
 const cleanup=()=>signal?.removeEventListener('abort',abort);
 transaction.oncomplete=()=>{cleanup();resolve(request?.result)};transaction.onabort=()=>{cleanup();reject(signal?.aborted?new DOMException('Importação cancelada.','AbortError'):transaction.error||Error('Não foi possível guardar as amostras.'))};transaction.onerror=()=>{};
 try{request=operation(transaction.objectStore('samples'))}catch(error){transaction.abort();cleanup();reject(error)}
 })}finally{connection.close()}}
async function sampleImport(entries,{language='pt',signal,active=()=>true,progress=()=>{}}={}){
 const files=entries.map(entry=>({entry,info:sampleInfo(entry.name)})).filter(({info})=>info&&(language==='all'||info.language===language||info.kind==='click'));
 if(!files.length)throw Error('Nenhuma amostra encontrada para esse idioma.');if(files.length>512||files.reduce((n,f)=>n+f.entry.size,0)>150*1024*1024||files.some(f=>f.entry.size>10000000))throw Error('Use até 512 amostras, 10 MB por arquivo e 150 MB no total.');
 const staged=[];
 for(const [index,{entry,info}] of files.entries()){
  if(signal?.aborted||!active())throw new DOMException('Importação cancelada.','AbortError');progress(index,files.length,info.name);
  const blob=await extractPackageFile(entry,{signal}),digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()),hash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  staged.push({...info,id:info.language+'-'+info.kind+'-'+hash,blob,sourcePath:entry.name});
 }
 if(signal?.aborted||!active())throw new DOMException('Importação cancelada.','AbortError');
 // Publish the complete batch in one transaction; a failed import preserves the existing bank.
 await sampleStore('readwrite',store=>{for(const sample of staged)store.put(sample)},{signal});progress(files.length,files.length,'Pronto');return files.length;
}
let sampleBankBusy=false;
async function openSampleBank(file=null,prepared=null){
 if(sampleBankBusy){notice('Aguarde a importação das amostras.');return}
 studioSession?.mixer.pause();
 modal('Sons de guia e click',`<p class="sampleHelp">Guarde as falas e os sons de click que você já tem. Eles ficam neste navegador, separados das multitracks. Essas amostras não tocam automaticamente com a música.</p><label>Importar pacote de amostras ZIP<input id="sampleZip" type="file" accept=".zip,application/zip"></label><label>O que importar<select id="sampleImportLanguage"><option value="pt">Português e click</option><option value="all">Todos os idiomas e click</option><option value="en">Inglês e click</option><option value="es">Espanhol e click</option><option value="fr">Francês e click</option></select></label><p id="sampleBankStatus" role="status"></p><progress id="sampleBankProgress" hidden></progress><div class="sampleFilters"><label>Idioma<select id="sampleLanguage">${Object.entries(sampleLanguages).map(([value,label])=>opt(value,label,'pt')).join('')}${opt('all','Todos','pt')}</select></label><label>Buscar<input id="sampleSearch" type="search" placeholder="Intro, refrão, 1…"></label></div><audio id="samplePreview" controls hidden></audio><div id="sampleRows" class="sampleRows"></div><p class="sampleHelp">Este banco serve para consultar e ouvir as amostras. Uma guia completa que já vem na multitrack é importada junto com o ZIP da música. Falas avulsas não contêm os tempos de entrada da canção.</p>`);
 const owner=$('sampleRows'),controller=new AbortController();let url=null,records=[];const alive=()=>dialog.open&&owner.isConnected;
 const player=$('samplePreview'),cleanup=()=>{controller.abort();player.pause();if(url)URL.revokeObjectURL(url);dialog.removeEventListener('close',onClose)},onClose=()=>{if(dialog.open&&owner.isConnected)return;cleanup()};dialog.addEventListener('close',onClose);
 async function draw(){records=await sampleStore('readonly',store=>store.getAll());if(!alive())return;const filter=$('sampleLanguage').value,search=$('sampleSearch').value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();const shown=records.filter(s=>(filter==='all'||s.language===filter)&&(!search||(s.name+' '+s.original).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().includes(search))).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR',{numeric:true}));owner.innerHTML=shown.map(sample=>`<div class="sampleRow"><span><strong>${esc(sample.name)}</strong><small>${esc(sampleLanguages[sample.language])} · ${esc(sample.category)}</small></span><button data-preview-sample="${sample.id}" aria-label="Ouvir ${esc(sample.name)}">Ouvir</button><button data-remove-sample="${sample.id}" aria-label="Remover amostra ${esc(sample.name)}">Remover</button></div>`).join('')||'<p>Nenhuma amostra neste filtro. Importe seu ZIP para preencher a biblioteca.</p>';
  owner.querySelectorAll('[data-preview-sample]').forEach(button=>button.onclick=async()=>{const sample=records.find(s=>s.id===button.dataset.previewSample),player=$('samplePreview');player.pause();if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(sample.blob);player.src=url;player.dataset.sampleId=sample.id;player.hidden=false;try{await player.play()}catch(error){if(alive())$('sampleBankStatus').textContent=error.message}});
  owner.querySelectorAll('[data-remove-sample]').forEach(button=>button.onclick=async()=>{try{button.disabled=true;await sampleStore('readwrite',store=>store.delete(button.dataset.removeSample));await draw()}catch(error){if(alive())$('sampleBankStatus').textContent=error.message}});
 }
 async function importFile(zip,entries=null){
  if(sampleBankBusy||!zip)return;sampleBankBusy=true;$('sampleZip').disabled=true;$('sampleImportLanguage').disabled=true;
  try{const items=entries||await readPackageZip(zip);if(!alive())return;$('sampleBankProgress').hidden=false;const count=await sampleImport(items,{language:$('sampleImportLanguage').value,signal:controller.signal,active:alive,progress:(index,total,name)=>{if(alive()){$('sampleBankProgress').max=total;$('sampleBankProgress').value=index;$('sampleBankStatus').textContent='Importando '+index+' de '+total+' · '+name}}});if(alive()){$('sampleBankStatus').textContent=count+' arquivos processados. Sons repetidos não criam cópias.';await draw()}}
  catch(error){if(alive())$('sampleBankStatus').textContent=error.name==='AbortError'?'Importação cancelada.':error.message}
  finally{sampleBankBusy=false;if(alive()){$('sampleZip').disabled=false;$('sampleImportLanguage').disabled=false;$('sampleZip').value=''}}
 }
 $('sampleLanguage').onchange=()=>draw().catch(error=>notice(error.message));$('sampleSearch').oninput=()=>draw().catch(error=>notice(error.message));$('sampleZip').onchange=e=>importFile(e.target.files[0]);await draw();if(file&&alive())await importFile(file,prepared);
}
document.addEventListener('click',e=>{if(e.target.closest('[data-sample-bank]'))openSampleBank().catch(error=>notice(error.message))});
