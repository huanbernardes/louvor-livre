import React, {useEffect, useRef, useState} from 'react';

function MedleyChart({entry, model}) {
 const ref=useRef(null);
 useEffect(()=>{model.renderEntry(entry,ref.current)},[entry,model]);
 return <div className="medleyChart paper" ref={ref}/>;
}
function ArrowIcon({up=false}) {
 return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={up?'m7 14 5-5 5 5':'m7 10 5 5 5-5'}/></svg>;
}
function SongEntry({entry,index,total,model,onChange,onMove,onRemove}) {
 const [partsOpen,setPartsOpen]=useState(false);
 const taps=useRef([]);
 const song=model.songFor(entry);
 const sections=model.sections(entry);
 const original=model.originalKey(entry);
 function update(values){onChange({...entry,...values})}
 function tap(){
  const now=performance.now();
  const previous=taps.current.at(-1);
  if(previous&&now-previous>2000)taps.current=[];
  taps.current=[...taps.current,now].slice(-5);
  if(taps.current.length<3)return;
  const intervals=taps.current.slice(1).map((time,i)=>time-taps.current[i]);
  const average=intervals.reduce((sum,value)=>sum+value,0)/intervals.length;
  const bpm=Math.round(60000/average);
  if(bpm>=30&&bpm<=300)update({bpm});
 }
 function toggleSection(id){
  const selected=entry.sections.includes(id)?entry.sections.filter(value=>value!==id):[...entry.sections,id];
  update({sections:selected});
 }
 const chorus=sections.find(section=>/refr[aã]o|chorus/i.test(section.label));
 return <li className="medleyEntryGroup">
  <article className="medleyEntry">
  <div className="medleyEntryHeader">
   <span className="medleyPosition" aria-label={'Música '+(index+1)}>{index+1}</span>
   <div className="medleyEntryIdentity"><h2>{song?.title||'Música indisponível'}</h2><p>{original?(entry.key===original||!entry.key?'Tom original '+original:'Original '+original+' / tocar em '+entry.key):'Tom original a definir'}</p></div>
   <label className="medleyEntryTone"><span>Tom</span><select aria-label={'Tom de '+(song?.title||'música')} value={entry.key||original} onChange={event=>update({key:event.target.value})}>
    {!original&&<option value="">A definir</option>}
    {model.keys.map(key=>{const value=model.transpose(key,entry);return <option key={key} value={value}>{value}</option>})}
   </select></label>
  </div>
  <div className="medleyPartActions" role="group" aria-label={'Partes de '+(song?.title||'música')}>
   {chorus&&<button type="button" aria-pressed={entry.sections.length===1&&entry.sections[0]===chorus.id} onClick={()=>update({sections:[chorus.id]})}>Refrão</button>}
   <button type="button" aria-expanded={partsOpen} onClick={()=>setPartsOpen(value=>!value)}>Escolher partes</button>
   <button type="button" aria-pressed={!entry.sections.length} onClick={()=>update({sections:[]})}>Inteira</button>
  </div>
  {partsOpen&&<fieldset className="medleyPartPicker"><legend>Partes da cifra</legend>
   {sections.length?sections.map(section=><label key={section.id}><input type="checkbox" checked={entry.sections.includes(section.id)} onChange={()=>toggleSection(section.id)}/>{section.label}</label>):<p>Adicione a cifra para escolher partes.</p>}
  </fieldset>}
  <div className="medleyEntryFooter">
   <button type="button" onClick={tap}>Marcar tempo{entry.bpm?' ('+entry.bpm+' BPM)':''}</button>
   <label className="medleyBpm"><span>BPM</span><input type="number" min="30" max="300" aria-label={'BPM de '+(song?.title||'música')} value={entry.bpm||''} onChange={event=>update({bpm:event.target.value?Number(event.target.value):null})}/></label>
   <div className="medleyOrder">
    <button type="button" aria-label={'Mover '+(song?.title||'música')+' para cima'} disabled={index===0} onClick={()=>onMove(-1)}><ArrowIcon up/></button>
    <button type="button" aria-label={'Mover '+(song?.title||'música')+' para baixo'} disabled={index===total-1} onClick={()=>onMove(1)}><ArrowIcon/></button>
    <button type="button" className="medleyRemove" aria-label={'Remover '+(song?.title||'música')+' do medley'} onClick={onRemove}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7"/></svg></button>
   </div>
  </div>
  </article>
  {index<total-1&&<label className="medleyTransition">Ligação com a próxima música<textarea maxLength={500} rows={2} value={entry.transition} placeholder="Ex.: seguir direto no último acorde ou fazer dois compassos." onChange={event=>update({transition:event.target.value})}/></label>}
 </li>;
}
export default function MedleyEditor({model}) {
 const [draft,setDraft]=useState(()=>model.restoreDraft?model.restoreDraft():model.initial);
 const [saved,setSaved]=useState(model.hasSaved?JSON.stringify(model.initial):'');
 const [saving,setSaving]=useState(false);
 const [feedback,setFeedback]=useState('');
 const [reader,setReader]=useState(false);
 const [query,setQuery]=useState('');
 const [showPicker,setShowPicker]=useState(false);
 const [active,setActive]=useState(0);
 const readerRefs=useRef([]);
 const dirty=JSON.stringify(draft)!==saved;
 const embed=model.embedUrl(draft);
 const [showVideo,setShowVideo]=useState(false);
 useEffect(()=>{
  if(dirty)model.cacheDraft?.(draft);
  const warn=event=>{if(dirty){event.preventDefault();event.returnValue=''}};
  window.addEventListener('beforeunload',warn);
  return ()=>window.removeEventListener('beforeunload',warn);
 },[draft,dirty,model]);
 function change(values){setDraft(current=>({...current,...values}));setFeedback('')}
 function changeEntry(id,next){change({entries:draft.entries.map(entry=>entry.id===id?next:entry)})}
 function move(id,direction){
  const entries=[...draft.entries],index=entries.findIndex(entry=>entry.id===id),target=index+direction;
  if(target<0||target>=entries.length)return;
  [entries[index],entries[target]]=[entries[target],entries[index]];change({entries});
 }
 function applyTone(key){
  change({key,entries:draft.entries.map(entry=>({...entry,key:model.transpose(key,entry)}))});
 }
 function shiftTone(amount){
  const index=model.keys.indexOf(draft.key||model.suggest(draft.entries)||'C');
  applyTone(model.keys[(index+amount+model.keys.length)%model.keys.length]);
 }
 async function save(){
  setSaving(true);setFeedback('');
  try{const next=await model.save(draft);setDraft(next);setSaved(JSON.stringify(next));model.clearDraft?.();setFeedback('Medley salvo.')}
  catch(error){setFeedback(error.message)}
  finally{setSaving(false)}
 }
 function begin(){
  try{model.validate(draft);setReader(true);setShowVideo(false);setActive(0);window.scrollTo(0,0)}
  catch(error){setFeedback(error.message)}
 }
 function focusSong(index){
  const next=Math.max(0,Math.min(draft.entries.length-1,index));
  setActive(next);readerRefs.current[next]?.scrollIntoView({block:'start',behavior:'instant'});
 }
 const available=model.songs.filter(song=>(song.title+' '+song.artist).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().includes(query.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()));
 return <article className="medleyScreen">
  <header className="medleyHeader">
   <div><a href={model.back}>Voltar ao repertório</a><h1>{reader?draft.title:'Montar medley'}</h1></div>
   {reader?<button type="button" onClick={()=>{setReader(false);window.scrollTo(0,0)}}>Editar medley</button>:<button type="button" className="medleyPrimary primary" disabled={saving||!dirty||!model.canEdit} onClick={save}>{saving?'Salvando…':'Salvar'}</button>}
  </header>
  {!reader?<>
   <fieldset className="medleyEditorFields" disabled={saving||!model.canEdit}>
    <legend className="sr-only">Editar medley</legend>
    <label>Nome do medley<input maxLength={200} value={draft.title} onChange={event=>change({title:event.target.value})}/></label>
    <p className="medleySaveState" role="status">{dirty?'Alterações aguardando salvar':'Tudo salvo'}</p>
    <div className="medleySource" role="group" aria-label="Como ensaiar">
     <button type="button" aria-pressed={draft.source==='charts'} onClick={()=>change({source:'charts'})}>Cifras</button>
     <button type="button" aria-pressed={draft.source==='youtube'} onClick={()=>change({source:'youtube'})}>YouTube</button>
    </div>
    {draft.source==='youtube'&&<section className="medleyVideoFields" aria-label="Referência do YouTube">
     <label>Link do vídeo<input type="url" value={draft.youtube} placeholder="https://www.youtube.com/watch?v=…" onChange={event=>{change({youtube:event.target.value});setShowVideo(false)}}/></label>
     <div className="medleyVideoTimes"><label>Começar em (segundos)<input type="number" min="0" max="86400" value={draft.start} onChange={event=>change({start:Number(event.target.value)})}/></label><label>Terminar em (0 = até o fim)<input type="number" min="0" max="86400" value={draft.end} onChange={event=>change({end:Number(event.target.value)})}/></label></div>
     {embed&&<button type="button" onClick={()=>setShowVideo(value=>!value)}>{showVideo?'Fechar referência':'Abrir referência'}</button>}
     {showVideo&&embed&&<iframe title="Referência do medley no YouTube" src={embed} allow="encrypted-media; picture-in-picture" allowFullScreen/>}
    </section>}
    <section className="medleyTonePanel" aria-label="Tom do medley">
     <div className="medleyToneHeading"><h2>Tom do medley</h2><button type="button" disabled={!model.suggest(draft.entries)} onClick={()=>applyTone(model.suggest(draft.entries))}>Sugerir tom</button></div>
     <div className="medleyToneControls"><button type="button" aria-label="Diminuir tom do medley" onClick={()=>shiftTone(-1)}>−</button>
      <label><span>Tom comum</span><select aria-label="Tom do medley" value={draft.key} onChange={event=>applyTone(event.target.value)}><option value="">Por música</option>{model.keys.map(key=><option key={key}>{key}</option>)}</select></label>
      <button type="button" aria-label="Aumentar tom do medley" onClick={()=>shiftTone(1)}>+</button><p>Escolha um tom comum ou ajuste cada música abaixo.</p>
     </div>
    </section>
    <ol className="medleyEntries">
     {draft.entries.map((entry,index)=><SongEntry key={entry.id} entry={entry} index={index} total={draft.entries.length} model={model} onChange={next=>changeEntry(entry.id,next)} onMove={direction=>move(entry.id,direction)} onRemove={()=>change({entries:draft.entries.filter(value=>value.id!==entry.id)})}/>)}
    </ol>
    {!draft.entries.length&&<p className="medleyEmpty">Adicione as músicas na ordem em que a igreja vai cantar.</p>}
    <button type="button" className="medleyAdd" aria-expanded={showPicker} onClick={()=>setShowPicker(value=>!value)}>Adicionar música</button>
    {showPicker&&<section className="medleySongPicker"><label>Buscar na biblioteca<input type="search" value={query} onChange={event=>setQuery(event.target.value)}/></label><div>{available.map(song=><button key={song.id} type="button" onClick={()=>{const entry=model.newEntry(song.id,draft.key);if(entry)change({entries:[...draft.entries,entry]});setShowPicker(false);setQuery('')}}><strong>{song.title}</strong><span>{song.artist}</span></button>)}</div>{!available.length&&<p>Nenhuma música encontrada na biblioteca.</p>}</section>}
   </fieldset>
   {!model.canEdit&&<p>O líder pode editar este medley. Você pode abri-lo para ensaiar.</p>}
   <div className="medleyStart"><button type="button" className="medleyStartAction" onClick={begin}>Ensaiar medley</button></div>
  </>:<>
   {dirty&&<p className="medleySaveState">Ensaio com alterações ainda não salvas.</p>}
   {draft.source==='youtube'&&embed&&<section className="medleyReference"><iframe title="Referência do medley no YouTube" src={embed} allow="encrypted-media; picture-in-picture" allowFullScreen/><p>Use o controle do vídeo para iniciar ou pausar a referência.</p></section>}
   <section className="medleySequence" aria-label="Cifras do medley">
    {draft.entries.map((entry,index)=><article key={entry.id} className={index===active?'medleyReadingEntry isCurrent':'medleyReadingEntry'} ref={element=>{readerRefs.current[index]=element}}>
     <header><span>{index+1}</span><div><h2>{model.songFor(entry)?.title||'Música indisponível'}</h2><p>{entry.key?'Tom '+entry.key:'Tom a definir'}{entry.bpm?' / '+entry.bpm+' BPM':''}</p></div></header>
     <MedleyChart model={model} entry={entry}/>
     {entry.transition&&index<draft.entries.length-1&&<p className="medleyReadingTransition">{entry.transition}</p>}
    </article>)}
   </section>
   {draft.entries.length>1&&<div className="medleyReaderDock"><button type="button" disabled={active===0} onClick={()=>focusSong(active-1)}>Anterior</button><span>{active+1} de {draft.entries.length}</span><button type="button" disabled={active===draft.entries.length-1} onClick={()=>focusSong(active+1)}>Próxima</button></div>}
  </>}
  <p className="medleyFeedback" role="status">{feedback}</p>
 </article>;
}
