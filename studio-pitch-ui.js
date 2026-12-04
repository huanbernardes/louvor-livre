function bindStudioPitch({session,alive,clock,run}){
 const mixer=session.mixer;mixer.independent=true;mixer.semitones=0;
 function sync(){
  if(!alive())return;$('studioPitch').value=String(mixer.semitones);$('studioRate').value=String(mixer.rate);
  $('studioPitchState').textContent=mixer.semitones||mixer.rate!==1?'Ensaio: tom '+(mixer.semitones>0?'+':'')+mixer.semitones+' semitons · '+mixer.rate+'×':'Áudio no tom e na velocidade originais';
 }
 session.prepareTransform=async config=>{
  if(mixer.streaming){if(config.semitones)throw Error('Este pacote usa reprodução leve, no tom original.');await mixer.setRate(config.rate);sync();return}
  if(session.processing)throw Error('Aguarde ou cancele o processamento atual.');
  const busy=session.busy,controller=new AbortController();session.pitchController=controller;session.busy=true;session.processing=true;
  $('studioPitchProgress').hidden=false;$('cancelPitch').hidden=false;$('studioPitchProgress').textContent='Preparando tom e velocidade…';clock();
  try{await studioApplyTransform(mixer,config,{signal:controller.signal,progress:(percent,id)=>{
   if(alive())$('studioPitchProgress').textContent='Preparando '+(session.records.find(t=>t.id===id)?.name||'áudio')+' · '+percent+'%';
  }})}finally{
   session.pitchController=null;session.busy=busy;session.processing=false;if(alive()){$('studioPitchProgress').hidden=true;$('cancelPitch').hidden=true;sync();clock()}
  }
 };
 $('studioPitch').onchange=e=>run(()=>session.prepareTransform({rate:mixer.rate,semitones:Number(e.target.value)}));
 $('studioRate').onchange=e=>run(()=>session.prepareTransform({rate:Number(e.target.value),semitones:mixer.semitones}));
 $('studioOriginal').onclick=()=>run(()=>session.prepareTransform({rate:1,semitones:0}));
 $('cancelPitch').onclick=()=>session.pitchController?.abort();session.syncTransform=sync;sync();
}
