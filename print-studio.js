let queue = [], printPlanId='', paperSettings={size:'10',mode:'full',flow:'continuous',ink:'mono'};
let currentSheets=[];
const paperDraftKey='louvor.impressao.v1';
try {
  const draft=JSON.parse(localStorage.getItem(paperDraftKey));
  if(draft && Array.isArray(draft.queue)){
    queue=draft.queue.filter(q=>q&&typeof q.id==='string'&&typeof q.itemId==='string').slice(0,8);
    printPlanId=typeof draft.planId==='string'?draft.planId:'';
    const allowed={size:['8','9','10','11','12','13','14'],mode:['full','chords','lyrics'],flow:['continuous','separate'],ink:['mono','color']};
    for(const [key,values] of Object.entries(allowed))if(values.includes(draft.settings?.[key]))paperSettings[key]=draft.settings[key];
  }
}catch{}
function savePrintDraft(){
  try{localStorage.setItem(paperDraftKey,JSON.stringify({queue,planId:printPlanId,settings:paperSettings}))}catch{}
}
function printOptions(songs,p){
  printPlanId=p?.id||'';
  queue=songs.slice(0,8).map((s,i)=>({id:s.id, itemId:p?.items[i]?.id||''}));
  if(location.hash==='#imprimir')printStudio();else location.hash='imprimir';
  if(songs.length>8)notice('As primeiras oito músicas foram selecionadas. Você pode trocar a seleção.');
}
function queuedSongs(){
  const p=plan(printPlanId);
  queue=queue.filter(q=>music(q.id)&&(!q.itemId||p?.items.some(i=>i.id===q.itemId)));
  return queue.map(q=>{
    const item=p?.items.find(i=>i.id===q.itemId);
    return item?{...forItem(item),printNote:item.note}:music(q.id);
  });
}
function printStudio(){
  const songs=queuedSongs(),available=db.songs.filter(s=>!queue.some(q=>q.id===s.id));
  main.innerHTML=heading('Imprimir repertório','Prepare as cifras na ordem em que a banda vai tocar.')+
  `<div class="printStudio"><div class="studioControls"><section class="panel"><div class="panelhead"><h2>Ordem das músicas</h2><strong class="count">${songs.length} / 8</strong></div><div class="studioFields">
  ${db.plans.length?picker('Usar repertório de um encontro','fromPlan',opt('','Seleção avulsa',printPlanId)+sortedPlans().map(p=>opt(p.id,p.title+' · '+dateText(p.date),printPlanId)).join('')):''}
  ${available.length&&songs.length<8?picker('Adicionar música','addPrint',opt('','Escolha na biblioteca','')+available.map(s=>opt(s.id,s.title+(s.artist?' · '+s.artist:''))).join('')):''}
  ${!db.songs.length?btn('Cadastrar música','newSong','primary','plus'):''}</div>
  <ol class="printQueue">${songs.map((s,i)=>`<li draggable="true" data-index="${i}"><span class="queueNum">${String(i+1).padStart(2,'0')}</span><span class="name"><strong>${esc(s.title)}</strong><small>${esc(clubViews[s.version])} · ${esc(hasChart(s)?chartInfo(s):'Só link · falta a cifra local')}</small><button type="button" class="queueChart" data-edit-print="${i}" aria-label="${hasChart(s)?'Editar':'Adicionar'} cifra de ${esc(s.title)} · ${esc(clubViews[s.version])}">${icon(hasChart(s)?'edit':'plus')}${hasChart(s)?'Editar cifra':'Adicionar cifra'}</button></span><span class="queueBtns">${[['up','Subir','↑',i===0],['down','Descer','↓',i===songs.length-1],['remove','Retirar','×',false]].map(([cmd,label,mark,disabled])=>`<button type="button" data-move="${cmd}" aria-label="${label} ${esc(s.title)}" ${disabled?'disabled':''}>${mark}</button>`).join('')}</span></li>`).join('')}</ol></section>
  <section class="panel"><div class="panelhead"><h2>Folha A4</h2><small>Duas colunas</small></div><div class="studioFields" id="paperControls">
  ${picker('Tamanho da fonte','size',[8,9,10,11,12,13,14].map(n=>opt(String(n),n+' pt',paperSettings.size)).join(''))}
  ${picker('Conteúdo','mode',[['full','Letra e acordes'],['chords','Só acordes'],['lyrics','Só letra']].map(([k,v])=>opt(k,v,paperSettings.mode)).join(''))}
  ${picker('Entre músicas','flow',opt('continuous','Continuar em seguida',paperSettings.flow)+opt('separate','Quebrar página',paperSettings.flow))}
  ${picker('Cor da cifra','ink',opt('mono','Preto e branco econômico',paperSettings.ink)+opt('color','Acordes em destaque',paperSettings.ink))}</div></section></div>
  <section class="panel proofs"><div class="panelhead"><h2>Prévia de impressão</h2><small id="sheetCount" role="status"></small></div><p id="missingPrintCharts" class="missingPrintCharts" role="status" hidden></p><div id="proofs"></div><div class="paperActions"><button id="printNow" class="primary">${icon('print')}Imprimir</button><button id="pdfNow">${icon('backup')}Baixar PDF</button></div></section></div>`;
  function draw(){
    savePrintDraft();
    currentSheets=layoutSheets(songs,paperSettings);
    $('sheetCount').textContent=currentSheets.length+' '+(currentSheets.length===1?'folha':'folhas');
    const missing=songs.filter(s=>!hasChart(s)),warning=$('missingPrintCharts');warning.hidden=!missing.length;warning.textContent=missing.length?'Faltam cifras locais: '+missing.map(s=>s.title+' ('+clubViews[s.version]+')').join(', ')+'. Essas músicas ainda não aparecem na prévia nem no PDF. Use Adicionar cifra na fila.':'';
    $('proofs').replaceChildren(...currentSheets.map((rows,i)=>drawSheet(rows,i+1)));
    if(!songs.length)$('proofs').innerHTML=empty('Selecione a primeira música','A prévia aparece aqui conforme você monta o repertório.');
    if(songs.length&&!currentSheets.length)$('proofs').innerHTML=empty('Falta a cifra local','Use Adicionar cifra na fila para colar o texto ou carregar um arquivo TXT/HTML.');
    $('printNow').disabled=$('pdfNow').disabled=!currentSheets.length;
  }
  function move(from,to){if(from===to||from<0||to<0||to>=queue.length)return;queue.splice(to,0,queue.splice(from,1)[0]);printStudio()}
  const list=main.querySelector('.printQueue');let dragged=null;
  list.onclick=e=>{
    const edit=e.target.closest('[data-edit-print]');if(edit){editPrintChart(Number(edit.dataset.editPrint));return}
    const b=e.target.closest('[data-move]');if(!b)return;
    const i=Number(b.closest('li').dataset.index);
    if(b.dataset.move==='remove'){queue.splice(i,1);printStudio()}else move(i,i+(b.dataset.move==='up'?-1:1));
  };
  list.ondragstart=e=>{const li=e.target.closest('li');if(li){dragged=Number(li.dataset.index);e.dataTransfer.setData('text/plain',String(dragged));e.dataTransfer.effectAllowed='move'}};
  list.ondragover=e=>{if(dragged!==null)e.preventDefault()};
  list.ondrop=e=>{e.preventDefault();const li=e.target.closest('li');if(li&&dragged!==null)move(dragged,Number(li.dataset.index));dragged=null};
  list.ondragend=()=>{dragged=null};
  const add=main.querySelector('[name=addPrint]'), plans=main.querySelector('[name=fromPlan]');
  if(add)add.onchange=()=>{if(add.value&&queue.length<8){queue.push({id:add.value,itemId:''});printStudio()}};
  if(plans)plans.onchange=()=>{const p=plan(plans.value);printOptions(p?p.items.map(forItem):[],p)};
  $('paperControls').onchange=e=>{paperSettings[e.target.name]=e.target.value;draw()};
  $('printNow').onclick=()=>window.print();
  $('pdfNow').onclick=async e=>{
    const button=e.currentTarget;button.disabled=true;
    try{
      const blob=await sheetPDF(currentSheets),url=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;a.download=(plan(printPlanId)?.title||'Repertório')+'.pdf';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
    }catch{notice('Falha ao gerar o PDF. Use Imprimir e escolha Salvar como PDF.')}finally{button.disabled=false}
  };
  draw();
}
function editPrintChart(index){
 const selected=queuedSongs()[index],entry=queue[index];if(!selected||!entry)return;
 const original=music(selected.id),version=selected.version,existing=original.versions[version],entryId=JSON.stringify(entry),planId=printPlanId;
 let loading=false,selection=0;
 const el=form('Cifra para imprimir',`<p><strong>${esc(selected.title)}</strong> · ${esc(clubViews[version])}</p><p>A cifra será salva nesta versão da música. Sua seleção, ordem e tom do repertório serão mantidos.</p>`+
  picker('Tom original da cifra','key',selectKeys(existing.key,true))+
  area('Letra e cifra','chart',parse(existing).join('\n').replace(/[\x01\x02]/g,''),680000,10)+
  '<small class="chartHint">Cole os acordes acima da letra. Use marcas como [Verso] e [Refrão].</small><label>Carregar arquivo TXT ou HTML salvo<input id="printChartFile" type="file" accept=".txt,.html,.htm"></label><small>Para carregar um arquivo, deixe o campo de cifra vazio. Apenas o arquivo escolhido será lido.</small>',
  async f=>{
   if(loading)throw Error('Aguarde a leitura do arquivo antes de salvar.');
   if(!f.chart.trim())throw Error('Cole uma cifra ou carregue um arquivo TXT/HTML.');
   if(printPlanId!==planId||JSON.stringify(queue[index])!==entryId)throw Error('A fila de impressão mudou. Feche esta janela e abra a cifra novamente.');
   const pre=editor.value();if(pre.length>700000)throw Error('A cifra é longa demais. Reduza o texto antes de salvar.');
   const active=saveContext();
   if(!await commit(n=>{
    const song=n.songs.find(s=>s.id===original.id);if(!song?.versions[version])throw Error('Esta versão da música não está mais disponível.');
    const previous=song.versions[version];song.versions[version]={...previous,key:f.key,unknown:!f.key,pre};
    if(song.version===version&&(!song.target||song.target===previous.key))song.target=f.key;
   },active)||!active())return;
   dialog.close();printStudio();notice('Cifra salva. A prévia A4 foi atualizada.');
   main.querySelector(`[data-edit-print="${index}"]`)?.focus();
  },'Salvar e voltar à prévia');
 const editor=chartEditor(el.elements.chart,existing),input=$('printChartFile'),active=()=>el.isConnected&&dialog.open;
 input.onchange=async e=>{
  const current=++selection,file=e.target.files[0];if(!file){loading=false;return}
  loading=true;
  try{
   if(el.elements.chart.value.trim())throw Error('Esvazie o campo de cifra antes de carregar outro arquivo.');
   const text=await readChartFile(file);
   if(current!==selection||!active())return;
   if(!text.trim()||text.length>680000)throw Error('Escolha uma cifra com texto, de até 680 mil caracteres.');
   if(el.elements.chart.value.trim())throw Error('Você digitou uma cifra durante a leitura. O arquivo não substituiu seu texto.');
   el.elements.chart.value=text;el.elements.chart.dispatchEvent(new Event('input'));$('formError').textContent='Arquivo carregado. Confira o tom e a cifra antes de salvar.';
  }catch(err){if(current===selection&&active())$('formError').textContent=err.message}finally{if(current===selection){loading=false;input.value=''}}
 };
 el.elements.chart.focus?.();
}
function printGuide(p){
  const out=$('printing');
  out.innerHTML=`<article class="guide"><h1>${esc(p.title)}</h1><p>${esc(dateText(p.date))} · ${esc(p.time)}</p><h2>Roteiro</h2><ol>${p.items.map(i=>`<li><b>${esc(music(i.songId).title)}</b> · ${esc(chartInfo(forItem(i)))}<div>${esc(i.note)}</div></li>`).join('')}</ol><h2>Equipe escalada</h2>${p.team.map(id=>{const person=db.people.find(x=>x.id===id);return '<p>'+esc(person.name)+' · '+esc(person.role)+'</p>'}).join('')||'<p>Sem integrantes escalados.</p>'}<h2>Orientações</h2><p class="notes">${esc(p.notes||'Sem orientações.')}</p></article>`;
  printSpec={guide:p};try{window.print()}finally{printSpec=null}
}
window.addEventListener('beforeprint',()=>{
  if(printSpec?.guide)return;
  const [page,id]=query(),p=plan(id),s=music(id);
  const pages=page==='imprimir'?currentSheets:layoutSheets(p?p.items.slice(0,8).map(i=>({...forItem(i),printNote:i.note})):s?[s]:db.songs.slice(0,8),paperSettings);
  $('printing').replaceChildren(...pages.map((rows,i)=>drawSheet(rows,i+1)));
});
function helpPage(){
 main.innerHTML=heading('Ajuda')+'<div class="panel helpText"><h2>Da cifra à folha do culto</h2><ol><li>Em <b>Nova música</b>, cole o link do Cifra Club para vincular a música. Para preparar a folha A4, carregue um TXT ou HTML salvo, ou cole a cifra com os acordes acima da letra. Informe o tom original para habilitar a transposição.</li><li>Abra a música e escolha o tom que a banda vai tocar. Se usar capotraste, escolha a casa para ver os acordes que sua mão vai formar.</li><li>Em <b>Repertório</b>, crie o culto e ajuste o tom e as observações de cada música.</li><li>Em <b>Imprimir</b>, selecione até oito músicas. Arraste os títulos ou use as setas. Confira as duas colunas e escolha Imprimir ou Baixar PDF.</li></ol><h2>Onde as músicas ficam?</h2><p>O repertório fica salvo neste navegador. Use <b>Backup e restauração</b> para levar as cifras a outro aparelho.</p></div>';
}
function setTheme(dark){
 document.documentElement.dataset.theme=dark?'dark':'light';
 $('themeSwitch').textContent=dark?'Tema claro':'Tema escuro';
}
let savedTheme;
try{savedTheme=localStorage.getItem('louvor.tema')}catch{}
setTheme(savedTheme?savedTheme==='dark':matchMedia('(prefers-color-scheme: dark)').matches);
$('themeSwitch').onclick=()=>{setTheme(document.documentElement.dataset.theme!=='dark');try{localStorage.setItem('louvor.tema',document.documentElement.dataset.theme)}catch{}};
