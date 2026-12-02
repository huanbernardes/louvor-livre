function namedSections(structure){
  const counts=new Map();
  return structure.map(part=>{
    const key=normalizePart(part.label);
    const occurrence=(counts.get(key)||0)+1;
    counts.set(key,occurrence);
    return {label:part.label,occurrence};
  });
}
function sectionCaption(part){
  return part.label+(part.occurrence>1?' · '+part.occurrence+'ª vez':'');
}
function sameSection(a,b){
  return normalizePart(a.label)===normalizePart(b.label)&&a.occurrence===b.occurrence;
}
function bandNotes(song,mount){
  const notes=song.versions[song.version].bandNotes||[];
  mount.innerHTML='<div class="panelhead"><h2>Combinados da banda</h2><button type="button" class="addNote">Adicionar combinado</button></div>';
  if(!notes.length)mount.append(node('p','Registre a entrada, a pausa ou o sinal que vocês combinaram para uma seção.','notes'));
  for(const note of notes){
    const row=node('div','','bandNote'),info=node('div','');
    info.append(node('strong',sectionCaption(note)),node('p',note.text));
    const edit=node('button','Editar');edit.type='button';edit.setAttribute('aria-label','Editar combinado de '+sectionCaption(note));edit.onclick=()=>editBandNote(song,note);
    row.append(info,edit);mount.append(row);
  }
  mount.querySelector('.addNote').onclick=()=>editBandNote(song);
}
function editBandNote(song,note){
  const sections=namedSections(guitarInput(song,'Simplificado').structure).filter(p=>p.label.length<=250);
  if(note&&!sections.some(part=>sameSection(part,note)))sections.push({label:note.label,occurrence:note.occurrence});
  const selected=note?String(sections.findIndex(p=>sameSection(p,note))):sections.length?'0':'custom';
  const el=form(note?'Editar combinado':'Adicionar combinado',
    picker('Seção','part',sections.map((p,i)=>opt(String(i),sectionCaption(p),selected)).join('')+opt('custom','Escrever nome da seção',selected))+
    field('Nome da seção','custom','','maxlength="250" placeholder="Ex.: Segundo refrão"')+
    area('Combinado da banda','text',note?.text||'',800,3),f=>{
      const part=f.part==='custom'?{label:requiredText(f.custom,'o nome da seção'),occurrence:1}:sections[Number(f.part)];
      const text=requiredText(f.text,'o combinado da banda');
      return finish(n=>{
        const v=n.songs.find(s=>s.id===song.id).versions[song.version];
        const notes=(v.bandNotes ??= []);
        const entry={id:note?.id||uid(),label:part.label,occurrence:part.occurrence,text};
        if(note)notes[notes.findIndex(x=>x.id===note.id)]=entry;else notes.push(entry);
      },null,'Combinado salvo para o próximo ensaio.');
    },'Salvar combinado',note?'<button type="button" class="danger removeNote">Excluir combinado</button>':'');
  function customField(){el.elements.custom.closest('label').hidden=el.elements.part.value!=='custom';el.elements.custom.required=el.elements.part.value==='custom'}
  customField();el.elements.part.onchange=customField;
  if(note)el.querySelector('.removeNote').onclick=()=>confirmAction('Excluir combinado?',sectionCaption(note)+' — '+note.text,
    ()=>finish(n=>{const v=n.songs.find(s=>s.id===song.id).versions[song.version];v.bandNotes=v.bandNotes.filter(x=>x.id!==note.id)},null,'Combinado excluído.'));
}
