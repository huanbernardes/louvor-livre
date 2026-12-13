import React, {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';

function Slot({mount, className = ''}) {
  const ref = useRef(null);
  useEffect(() => mount(ref.current), []);
  return <div className={className} ref={ref}/>;
}

function SongScreen({model}) {
  const [version, setVersion] = useState(model.version);
  const [tone, setTone] = useState(model.tone);
  const [remembered, setRemembered] = useState(model.remembered(model.version));
  const [capo, setCapo] = useState(model.capo);
  const [lyrics, setLyrics] = useState(model.lyrics);
  const [fontSize, setFontSize] = useState(18);
  const [scrolling, setScrolling] = useState(false);
  const [speed, setSpeed] = useState(2);
  const [favorite, setFavorite] = useState(model.favorite());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const score = useRef(null);
  const settings = useRef(null);
  const tabs = useRef(null);
  const chart = model.chart(version, tone, capo);
  const base = chart.versions[chart.version].key;
  const hasChart = model.hasChart(chart);
  const external = model.references(chart);
  const canRead = hasChart && !external;
  const original = model.originalKey(version);
  const currentTone = tone || base;
  const sections = canRead ? model.sections(chart) : [];

  useEffect(() => {
    if (score.current && canRead) model.renderChart(chart, score.current, lyrics);
  }, [version, tone, capo, lyrics, canRead]);
  useEffect(() => {
    if (!scrolling || !canRead) return;
    const timer = setInterval(() => {
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) {
        setScrolling(false);
      } else window.scrollBy(0, speed);
    }, 45);
    const pause = () => {if (document.hidden) setScrolling(false)};
    document.addEventListener('visibilitychange', pause);
    return () => {clearInterval(timer); document.removeEventListener('visibilitychange', pause)};
  }, [scrolling, speed, canRead]);
  useEffect(() => () => model.stopAudio(), []);

  async function chooseVersion(value) {
    setBusy(true);
    setScrolling(false);
    try {
      const result = await model.changeVersion(value);
      if (!result) return;
      setVersion(value);
      setRemembered(model.remembered(value));
      setTone(result.tone);
      setCapo(result.capo);
    } catch (error) {setMessage(error.message)}
    finally {setBusy(false)}
  }
  function chooseTone(value) {
    if (model.saveTone(version, value)) {
      model.stopAudio();
      if(value===original&&tone&&tone!==original)setRemembered(tone);
      setTone(value);
      setMessage('Tom salvo neste aparelho.');
    }
  }
  async function chooseCapo(value) {
    setBusy(true);
    try {
      if (await model.saveCapo(version, value)) {
        model.stopAudio();
        setCapo(value);
      }
    } catch (error) {setMessage(error.message)}
    finally {setBusy(false)}
  }
  function selectTab(value) {
    setLyrics(value);
    setScrolling(false);
  }
  function openSettings() {
    settings.current.open = true;
    settings.current.scrollIntoView({block: 'nearest', behavior: 'instant'});
    settings.current.querySelector('select, input, button')?.focus();
  }

  return <article className="songScreen" aria-busy={busy}>
    <header className="songScreenHeader">
      <a className="songBack" href={model.back.href}>{model.back.label}</a>
      <div className="songIdentity">
        <div><h1>{model.title}</h1><p>{model.artist || 'Artista não informado'}</p></div>
        <button className="songFavorite" type="button" aria-pressed={favorite}
          aria-label={favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
          onClick={() => {const value = model.toggleFavorite(); if (value !== null) setFavorite(value)}}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S3 14.5 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 14.5 12 20 12 20Z"/></svg>
        </button>
      </div>
      <div className="songQuickControls">
        <label>Meu tom<select aria-label="Meu tom" value={currentTone} disabled={!base || busy}
          onChange={e => chooseTone(e.target.value)}>
          {model.keys(base).map(key => <option key={key}>{key}</option>)}
          {!base && <option value="">Defina o tom</option>}
        </select></label>
        <button type="button" disabled={!original || (currentTone === original && !remembered) || busy}
          onClick={() => chooseTone(currentTone===original&&remembered?remembered:original)}>
          {currentTone===original&&remembered?'Meu tom '+remembered:'Original '+original}</button>
        <span className="songTempo">{model.bpm ? model.bpm + ' BPM' : ''}</span>
        <button type="button" className="songQuiet" onClick={openSettings}>Ajustar ensaio</button>
      </div>
    </header>

    <Slot mount={model.mountNavigation}/>
    <div className="songWorkspace">
      <section className="songReading" aria-label="Leitura da música">
        {canRead ? <>
          <div className="songReadingBar">
            <div className="songReadingTabs" role="tablist" aria-label="Conteúdo da música" ref={tabs}
              onKeyDown={event => {
                if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
                event.preventDefault();
                const next = event.key === 'Home' ? false : event.key === 'End' ? true : !lyrics;
                selectTab(next);
                tabs.current.querySelectorAll('button')[Number(next)].focus();
              }}>
              {['Cifra','Letra'].map((label, i) => <button type="button" key={label}
                id={i ? 'lyricTab' : 'chartTab'} role="tab" aria-selected={lyrics === Boolean(i)}
                tabIndex={lyrics === Boolean(i) ? 0 : -1} aria-controls="score"
                onClick={() => selectTab(Boolean(i))}>{label}</button>)}
            </div>
            <div className="songFontControls" role="group" aria-label="Tamanho da letra">
              <button type="button" aria-label="Diminuir letra" disabled={fontSize <= 14} onClick={() => setFontSize(s => s - 2)}>A−</button>
              <button type="button" aria-label="Aumentar letra" disabled={fontSize >= 30} onClick={() => setFontSize(s => s + 2)}>A+</button>
            </div>
          </div>
          <div id="score" className="songScore paper" role="tabpanel"
            aria-labelledby={lyrics ? 'lyricTab' : 'chartTab'} style={{'--chart-size': fontSize + 'px'}} ref={score}/>
        </> : <div className="songNoChart">
          <h2>{external ? 'Cifra no Cifra Club' : 'Cifra ainda não adicionada'}</h2>
          <p>{external ? 'Abra a versão que você quer ensaiar.' : 'Adicione a cifra para acompanhar a música aqui.'}</p>
          <Slot key={version} mount={element => model.mountReferences(element, chart)}/>
        </div>}
      </section>
      <aside className="songCompanion" aria-label="Preparar ensaio">
        <details ref={settings} className="songSettings">
          <summary>Preparar ensaio</summary>
          <div className="songSettingsFields">
            <label>Versão<select aria-label="Versão" value={version} disabled={busy} onChange={e => chooseVersion(e.target.value)}>
              {model.versions.map(v => <option value={v.id} key={v.id}>{v.name}</option>)}
            </select></label>
            {!base && <label>Tom original<select aria-label="Tom original" value={base} disabled={busy} onChange={async e => {
              const key=e.target.value;if(!key)return;
              setBusy(true);
              try{if(await model.defineKey(version,key))setTone(key)}
              catch(error){setMessage(error.message)}
              finally{setBusy(false)}
            }}><option value="">Selecionar tom</option>{model.allKeys.map(k => <option key={k}>{k}</option>)}</select></label>}
            <label>Capotraste<select aria-label="Capotraste" value={capo} disabled={!base || busy} onChange={e => chooseCapo(Number(e.target.value))}>
              {Array.from({length:12},(_,n) => <option key={n} value={n}>{n ? n + 'ª casa' : 'Sem capotraste'}</option>)}
            </select></label>
            {sections.length > 0 && <label>Ir para a parte<select value="" aria-label="Escolher parte da música" onChange={e => {
              if(e.target.value!=='')score.current?.querySelectorAll('.section')[Number(e.target.value)]?.scrollIntoView({block:'center'});
            }}><option value="">Selecionar parte</option>{sections.map((name,i)=><option value={i} key={i}>{name}</option>)}</select></label>}
            {capo > 0 && <p>Use as formas em {model.playingKey(chart)}.</p>}
          </div>
          <Slot key={version + '/' + tone + '/' + capo} mount={element => model.mountTools(element, chart)}/>
        </details>
        {canRead && <details className="songChords">
          <summary>Acordes para tocar</summary>
          <Slot className="practiceChords" key={version + '/' + tone + '/' + capo} mount={element => model.mountChords(element, chart)}/>
        </details>}
        <Slot key={version + '/' + tone + '/' + capo} mount={element => model.mountExtras(element, chart)}/>
        <details className="songMore"><summary>Mais opções da música</summary><Slot mount={model.mountActions}/></details>
      </aside>
    </div>
    <p className="songFeedback" role="status">{message}</p>
    {canRead && <div className="songDock" role="group" aria-label="Ensaio da música">
      <button type="button" className="songPrimary primary" aria-pressed={scrolling}
        onClick={() => setScrolling(s => !s)}>{scrolling ? 'Pausar rolagem' : 'Iniciar ensaio'}</button>
      <label>Velocidade<select aria-label="Velocidade" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
        <option value="1">Lenta</option><option value="2">Média</option><option value="3">Rápida</option>
      </select></label>
      {sections.length > 0 && <label className="songSectionJump">Ir para<select value="" aria-label="Ir para a parte"
        onChange={e => {
          const nodes = score.current?.querySelectorAll('.section');
          if (e.target.value !== '') nodes?.[Number(e.target.value)]?.scrollIntoView({block:'center'});
        }}><option value="">Parte da música</option>{sections.map((name,i) => <option value={i} key={i}>{name}</option>)}</select></label>}
    </div>}
  </article>;
}

let activeRoot;
export function unmount() {
  activeRoot?.unmount();
  activeRoot = null;
}
export function mount(element, model) {
  unmount();
  activeRoot = createRoot(element);
  activeRoot.render(<SongScreen model={model}/>);
}
