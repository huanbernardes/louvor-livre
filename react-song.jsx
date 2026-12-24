import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import Slot from './react-slot.jsx';
export {initializeNavigation} from './react-navigation.jsx';
import AppPage from './react-app-pages.jsx';
import MedleyEditor from './react-medley.jsx';

const songIcons = {
  play:'m8 5 11 7-11 7Z', pause:'M8 5v14M16 5v14',
  scroll:'M8 4h8M8 8h8M12 11v10m-4-4 4 4 4-4',
  display:'M4 4h16M12 4v16M8 20h8', layers:'m3 8 9-5 9 5-9 5Zm0 5 9 5 9-5m-18 5 9 5 9-5',
  more:'M12 5h.01M12 12h.01M12 19h.01', share:'M15 5 9 9m0 6 6 4M6 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6m12-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6m0 16a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  heart:'M12 20S3 14.5 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 14.5 12 20 12 20Z',
  wave:'M2 12h3l2-7 4 14 3-14 3 7h5', click:'m7 21 5-18 5 18ZM10 13l7-5',
  back:'m14 5-7 7 7 7'
  ,erase:'m4 14 8-10 8 6-8 10H8Zm4-5 8 6M13 20h8', guitar:'m14 4 6 6m-4-8 6 6m-7-1-5 5c-5-2-9 4-6 7s9-1 7-6l5-5',
  pencil:'m4 16 11-11 4 4L8 20H4Zm9-9 4 4', degrees:'M17 6a8 8 0 1 0 0 12', folder:'M3 6h7l2 3h9v11H3Z',
  moon:'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10'
};
function SongIcon({name}) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={songIcons[name]||songIcons.more}/></svg>;
}
function SongDialog({title, close, children, className=''}) {
  const ref=useRef(null);
  useEffect(()=>{
    ref.current.showModal();
    return ()=>{if(ref.current?.open)ref.current.close()};
  },[]);
  return <dialog className={'songModal '+className} ref={ref} onCancel={close} onClick={event=>{
    if(event.target!==ref.current)return;
    const bounds=ref.current.getBoundingClientRect();
    if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)close();
  }}>
    <header><h2>{title}</h2><button type="button" aria-label="Fechar painel" onClick={close}>×</button></header>
    <div className="songModalBody">{children}</div>
  </dialog>;
}

function SongScreen({model}) {
  const [version,setVersion]=useState(model.version);
  const [tone,setTone]=useState(model.tone);
  const [remembered,setRemembered]=useState(model.remembered(model.version));
  const [capo,setCapo]=useState(model.capo);
  const [lyrics,setLyrics]=useState(model.lyrics);
  const [fontSize,setFontSize]=useState(model.readerPreferences.fontSize);
  const [degrees,setDegrees]=useState(model.readerPreferences.degrees);
  const [color,setColor]=useState(model.readerPreferences.color);
  const [instrument,setInstrument]=useState(model.readerPreferences.instrument||'keyboard');
  const [audioOpen,setAudioOpen]=useState(false);
  const [scrollControls,setScrollControls]=useState(false);
  const [selectedChord,setSelectedChord]=useState('');
  const [scrolling,setScrolling]=useState(false);
  const [speed,setSpeed]=useState(model.readerPreferences.speed);
  const [favorite,setFavorite]=useState(model.favorite());
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [panel,setPanel]=useState(null);
  const score=useRef(null);
  const fontSizeRef=useRef(fontSize);fontSizeRef.current=fontSize;
  const tabs=useRef(null);
  const chart=model.chart(version,tone,capo);
  const base=chart.versions[chart.version].key;
  const external=model.references(chart);
  const canRead=model.hasChart(chart)&&!external;
  const original=model.originalKey(version);
  const currentTone=tone||base;
  const sections=canRead?model.sections(chart):[];

  useEffect(()=>{
    if(score.current&&canRead)model.renderChart(chart,score.current,lyrics,degrees,setSelectedChord);
  },[version,tone,capo,lyrics,degrees,canRead]);
  useEffect(()=>{if(!model.saveReaderPreferences({fontSize,speed,color,degrees,instrument}))setMessage('Preferências disponíveis apenas nesta leitura.');},[fontSize,speed,color,degrees,instrument]);
  useEffect(()=>{if(panel||selectedChord)setScrolling(false)},[panel,selectedChord]);
  useEffect(()=>{if(canRead&&score.current)return model.mountZoom(score.current,{getSize:()=>fontSizeRef.current,onStart:()=>setScrolling(false),onCommit:setFontSize})},[canRead]);
  useEffect(()=>model.mountInsets(),[audioOpen]);
  useEffect(()=>{
    if(!scrolling||!canRead)return;
    return model.startScroll(speed,()=>setScrolling(false));
  },[scrolling,speed,canRead]);
  useEffect(()=>()=>{
    model.stopAudio();
  },[]);

  function stopTools() {
    model.stopAudio();
  }
  async function chooseTone(value) {
    if(busy)return;setBusy(true);
    try{
      if(!await model.saveTone(version,value))return;
      stopTools();
      if(value===original&&tone&&tone!==original)setRemembered(tone);
      setTone(value);setMessage(model.queuedSettings?'Tom salvo no aparelho. Acompanhe a sincronização no botão de ajustes.':model.sharedTone?'Tom salvo para todos no Louvor.':'Tom salvo neste aparelho.');
    }catch(error){setMessage(error.message)}finally{setBusy(false)}
  }
  function stepTone(direction) {
    const choices=model.chromaticKeys(base);
    const index=choices.findIndex(key=>model.pitch(key)===model.pitch(currentTone));
    if(index>=0)chooseTone(choices[(index+direction+12)%12]);
  }
  async function chooseVersion(value) {
    setBusy(true);setScrolling(false);stopTools();
    try{
      const result=await model.changeVersion(value);
      if(result){setVersion(value);setRemembered(model.remembered(value));setTone(result.tone);setCapo(result.capo)}
    }catch(error){setMessage(error.message)}
    finally{setBusy(false)}
  }
  async function chooseCapo(value) {
    if(busy)return;
    setBusy(true);
    try{if(await model.saveCapo(version,value)){stopTools();setCapo(value);setMessage(model.queuedSettings?'Capotraste salvo no aparelho. Acompanhe a sincronização no botão de ajustes.':model.sharedTone?'Capotraste salvo para todos no Louvor.':'Capotraste salvo neste aparelho.')}}
    catch(error){setMessage(error.message)}
    finally{setBusy(false)}
  }
  async function shareSong() {
    try{await model.share();setMessage('Link da música pronto para compartilhar.')}
    catch(error){if(error.name!=='AbortError')setMessage(error.message)}
  }
  function selectTab(value) {setLyrics(value);setScrolling(false)}

  return <article className="songScreen songReference" data-reader-color={color} aria-busy={busy}>
    <header className="readerReferenceHeader">
      <div className="readerReferenceIdentity">
        <div className="readerToneControl" aria-label="Tom da música">
          <button type="button" aria-label="Baixar um semitom" disabled={!base||busy} onClick={()=>stepTone(-1)}>−</button>
          <button type="button" className="songCurrentTone" onClick={()=>setPanel('tone')} aria-label={'Escolher tom '+(currentTone||'a definir')}><small>Tom</small><strong>{currentTone||'—'}</strong></button>
          <button type="button" aria-label="Subir um semitom" disabled={!base||busy} onClick={()=>stepTone(1)}>+</button>
        </div>
        <a href={model.back.href} className="readerBack"><SongIcon name="back"/>Voltar</a>
        <h1>{model.title}</h1><p>{model.artist||'Artista não informado'}</p>
        <div className="readerSongMeta"><button type="button" onClick={()=>setPanel('tone')}>Tom: <strong>{currentTone||'definir'}</strong></button><span>Forma: <strong>{model.playingKey(chart)||'—'}</strong></span><button type="button" disabled={!base||busy} onClick={()=>setPanel('capo')}>Capo {capo?capo+'ª casa':'—'}</button>{model.bpm>0&&<span>{model.bpm} bpm</span>}</div>
      </div>
      <div className="readerReferenceToolbar" role="toolbar" aria-label="Ferramentas da cifra">
        <button type="button" title="Simplificar cifra" aria-label="Simplificar cifra" aria-pressed={version===model.simplifiedVersion} disabled={busy||!model.simplifiedVersion} onClick={async()=>{const next=version===model.simplifiedVersion?model.normalVersion:model.simplifiedVersion;if(currentTone&&!model.sharedTone&&!await model.saveTone(next,currentTone))return;chooseVersion(next)}}><SongIcon name="erase"/><small>Simplif.</small></button>
        <button type="button" title="Escolher instrumento" aria-label="Escolher instrumento" onClick={()=>setPanel('instrument')}><SongIcon name="guitar"/><small>Instrum.</small></button>
        <button type="button" title="Metrônomo" aria-label="Metrônomo" onClick={()=>setPanel('practice')}><SongIcon name="click"/><small>Metrôn.</small></button>
        <button type="button" title="Texto e cores" aria-label="Texto e cores" onClick={()=>setPanel('display')}><SongIcon name="display"/><small>Texto</small></button>
        <button type="button" className="readerLabeledTool" title={scrolling?'Pausar rolagem':'Rolagem automática'} aria-label={scrolling?'Pausar rolagem':'Rolagem automática'} aria-pressed={scrolling} disabled={!canRead} onClick={()=>{setScrollControls(true);setScrolling(value=>!value)}}><SongIcon name={scrolling?'pause':'scroll'}/><small>Rolar</small></button>
        <button type="button" title="Tema claro ou escuro" aria-label="Tema claro ou escuro" onClick={model.toggleTheme}><SongIcon name="moon"/><small>Tema</small></button>
        <button type="button" title="Mais opções" aria-label="Mais opções" onClick={()=>setPanel('more')}><SongIcon name="more"/><small>Mais</small></button>
        <button type="button" className="readerPrimaryTool primary readerLabeledTool" title="Ouvir música" aria-label="Ouvir música" aria-pressed={audioOpen} disabled={model.performance} onClick={()=>setAudioOpen(value=>!value)}><SongIcon name="play"/><small>Ouvir</small></button>
        <button type="button" title={favorite?'Remover dos favoritos':'Favoritar música'} aria-label={favorite?'Remover dos favoritos':'Favoritar música'} aria-pressed={favorite} onClick={()=>{const value=model.toggleFavorite();if(value!==null)setFavorite(value)}}><SongIcon name="heart"/><small>Favorita</small></button>
        {model.editChart&&<button type="button" title="Editar cifra" aria-label="Editar cifra" disabled={!model.editChart} onClick={()=>{setScrolling(false);model.editChart()}}><SongIcon name="pencil"/><small>Editar</small></button>}
        <button type="button" title="Exibir em graus" aria-label="Exibir em graus" disabled={!base} aria-pressed={degrees} onClick={()=>setDegrees(value=>!value)}><SongIcon name="degrees"/><small>Graus</small></button>
        <button type="button" title="Adicionar à setlist" aria-label="Adicionar à setlist" onClick={()=>{setScrolling(false);model.addToSetlist()}}><SongIcon name="folder"/><small>Setlist</small></button>
        <button type="button" title="Compartilhar música" aria-label="Compartilhar música" onClick={shareSong}><SongIcon name="share"/><small>Enviar</small></button>
      </div>
    </header>
    <Slot mount={model.mountNavigation}/>
    {model.rehearsalNote&&<p className="songReferenceMeta">{model.rehearsalNote}</p>}
    {scrollControls&&<div className="readerScrollControls" role="group" aria-label="Controles de rolagem automática">
      <label>Velocidade<select aria-label="Velocidade de rolagem" value={speed} onChange={event=>setSpeed(Number(event.target.value))}>{model.scrollSpeeds.map(value=><option key={value} value={value}>{value.toLocaleString('pt-BR')}x</option>)}</select></label>
      <button type="button" aria-pressed={scrolling} onClick={()=>setScrolling(value=>!value)}>{scrolling?'Pausar':'Continuar'}</button>
      <button type="button" aria-label="Fechar controles de rolagem" onClick={()=>{setScrolling(false);setScrollControls(false)}}>×</button>
    </div>}
    {audioOpen&&<Slot className="readerAudioPanel" mount={model.mountAudio}/>}
    <section className="songReferenceReading" aria-label="Leitura da música">
      {canRead?<div id="score" className="songScore paper" ref={score} role="tabpanel"
        aria-label={lyrics?'Letra da música':'Cifra da música'} style={{'--chart-size':fontSize+'px'}}/>:
        <div className="songNoChart"><h2>{external?'Cifra no Cifra Club':'Cifra ainda não adicionada'}</h2>
          <p>{external?'Abra a versão que você quer ensaiar.':'Adicione a cifra para acompanhar a música aqui.'}</p>
          <Slot key={'references/'+version} mount={element=>model.mountReferences(element,chart)}/>
        </div>}
    </section>
    {model.mountBottomNavigation&&<Slot mount={model.mountBottomNavigation}/>}
    <p className="songFeedback" role="status">{message}</p>

    {selectedChord&&<SongDialog key={selectedChord} className="readerChordModal" title={selectedChord} close={()=>setSelectedChord('')}><Slot key={selectedChord} mount={element=>model.mountChord(element,selectedChord,chart,{instrument,onInstrumentChange:setInstrument,onChooseChord:setSelectedChord,onChooseTone:()=>{setSelectedChord('');setPanel('tone')}})}/></SongDialog>}
    {panel&&<SongDialog title={{tone:model.sharedTone?'Tom da equipe':'Escolher meu tom',capo:'Capotraste',display:'Exibir cifra',play:'Ouvir a música',practice:'Ferramentas de ensaio',medley:'Adicionar ao medley',more:'Mais opções',instrument:'Instrumento dos acordes'}[panel]} close={()=>setPanel(null)}>
      {panel==='instrument'&&<div className="readerInstrumentChoices">{[['keyboard','Teclado'],['guitar','Violão / guitarra'],['cavaco','Cavaquinho']].map(([id,label])=><button key={id} type="button" aria-pressed={instrument===id} onClick={()=>{setInstrument(id);setPanel(null)}}>{label}</button>)}</div>}
      {panel==='practice' &&<Slot mount={model.mountPractice}/>}
      {panel==='tone'&&<>
        <div className="readerRememberedTone"><span>{model.sharedTone?'Tom da equipe':'Meu tom'}</span><strong>{currentTone!==original?currentTone:remembered||'Escolher tom'}</strong></div>
        <button type="button" disabled={!original||busy} onClick={()=>chooseTone(original)}>Restaurar tom original · {original||'a definir'}</button>
        {remembered&&<button type="button" disabled={busy} onClick={()=>chooseTone(remembered)}>Meu tom salvo · {remembered}</button>}
        {!base&&<label>Tom original<select aria-label="Tom original" value={base} disabled={busy} onChange={async event=>{
          const key=event.target.value;if(!key)return;setBusy(true);
          try{if(await model.defineKey(version,key))setTone(key)}catch(error){setMessage(error.message)}
          finally{setBusy(false)}
        }}><option value="">Selecionar tom</option>{model.allKeys.map(key=><option key={key}>{key}</option>)}</select></label>}
        <label>{model.sharedTone?'Tom da equipe':'Meu tom'}<select aria-label={model.sharedTone?'Tom da equipe':'Meu tom'} value={currentTone} disabled={!base||busy} onChange={event=>chooseTone(event.target.value)}>
          {!base&&<option value="">Defina o tom original</option>}
          {model.keys(base).map(key=><option key={key}>{key}</option>)}
        </select></label>
        <p role="status">{message||(model.queuedSettings?'O tom será guardado neste aparelho e sincronizado com o site quando houver conexão.':model.sharedTone?'O tom escolhido será salvo para todos que abrirem esta música.':'O tom escolhido fica salvo neste aparelho.')}</p>
      </>}
      {panel==='capo'&&<><div className="readerCapoChoices" role="group" aria-label="Casa do capotraste">{Array.from({length:12},(_,value)=><button type="button" disabled={busy} aria-pressed={capo===value} aria-label={value?'Capo na '+value+'ª casa':'Sem capo'} key={value} onClick={()=>chooseCapo(value)}>{value||'Sem'}</button>)}</div><label>Capotraste<select aria-label="Capotraste" disabled={busy} value={capo} onChange={event=>chooseCapo(Number(event.target.value))}>
        {Array.from({length:12},(_,index)=><option value={index} key={index}>{index?index+'ª casa':'Sem capotraste'}</option>)}
      </select></label>{capo>0&&<p>Use as formas em {model.playingKey(chart)}.</p>}<p role="status">{message}</p></>}
      {panel==='display'&&<>
        <div className="songReadingTabs" role="tablist" aria-label="Conteúdo da música" ref={tabs} onKeyDown={event=>{
          if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
          event.preventDefault();const next=event.key==='Home'?false:event.key==='End'?true:!lyrics;
          selectTab(next);tabs.current.querySelectorAll('button')[Number(next)].focus();
        }}>
          {['Cifra','Letra'].map((name,index)=><button type="button" key={name} role="tab" aria-selected={lyrics===Boolean(index)}
            tabIndex={lyrics===Boolean(index)?0:-1} onClick={()=>selectTab(Boolean(index))}>{name}</button>)}
        </div>
        <div className="songFontControls" role="group" aria-label="Tamanho da letra">
          <button type="button" aria-label="Diminuir letra" disabled={fontSize<=12} onClick={()=>setFontSize(value=>Math.max(12,value-2))}>A−</button>
          <span>{fontSize} px</span>
          <button type="button" aria-label="Aumentar letra" disabled={fontSize>=40} onClick={()=>setFontSize(value=>Math.min(40,value+2))}>A+</button>
        </div>
        <label>Cor dos acordes e seções<select value={color} onChange={event=>setColor(event.target.value)}>
          <option value="blue">Azul</option><option value="green">Verde</option><option value="violet">Violeta</option><option value="amber">Âmbar</option>
        </select></label>
        <label>Velocidade de rolagem<select aria-label="Velocidade" value={speed} onChange={event=>setSpeed(Number(event.target.value))}>
          {model.scrollSpeeds.map(value=><option key={value} value={value}>{value.toLocaleString('pt-BR')}x</option>)}
        </select></label>
        {sections.length>0&&<label>Ir para a parte<select value="" aria-label="Escolher parte da música" onChange={event=>{
          if(event.target.value==='')return;const index=Number(event.target.value);
          setPanel(null);setTimeout(()=>score.current?.querySelectorAll('.section')[index]?.scrollIntoView({block:'center'}),0);
        }}><option value="">Selecionar parte</option>{sections.map((name,index)=><option value={index} key={index}>{name}</option>)}</select></label>}
        <label>Versão<select aria-label="Versão" value={version} disabled={busy} onChange={event=>chooseVersion(event.target.value)}>
          {model.versions.map(value=><option key={value.id} value={value.id}>{value.name}</option>)}
        </select></label>
      </>}
      {panel==='play'&&<Slot mount={model.mountPlayback}/>}
      {panel==='medley'&&<Slot mount={element=>model.mountMedleyChoices(element,()=>setPanel(null),chart)}/>}
      {panel==='more'&&<>
        {model.openHistory&&<button type="button" onClick={model.openHistory}>Histórico e restaurar</button>}
        <button type="button" onClick={()=>setPanel('medley')}>Montar medley</button>
        <Slot mount={model.mountActions}/>
        <Slot key={'extra/'+version+'/'+tone+'/'+capo} mount={element=>model.mountExtras(element,chart)}/>
      </>}
    </SongDialog>}
  </article>;
}

let activeRoot;
export function unmount() {
  activeRoot?.unmount();activeRoot=null;
}
export function mount(element,model) {
  unmount();activeRoot=createRoot(element);activeRoot.render(<SongScreen model={model}/>);
}
export function mountAppPage(element,model) {
  unmount();activeRoot=createRoot(element);activeRoot.render(<AppPage model={model}/>);
}
export function mountMedleyEditor(element,model) {
  unmount();activeRoot=createRoot(element);activeRoot.render(<MedleyEditor model={model}/>);
}
function LegacyContent({mountContent}){
 const ref=useRef(null);
 useLayoutEffect(()=>mountContent(ref.current),[]);
 return <div ref={ref}/>;
}
export function mountLegacyPage(element,mountContent) {
  unmount();activeRoot=createRoot(element);
  flushSync(()=>activeRoot.render(<LegacyContent mountContent={mountContent}/>));
}
