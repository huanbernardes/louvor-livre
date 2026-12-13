let rehearsalFontSize = 20;
let rehearsalSpeed = 2;
let rehearsalTimer;

function stopRehearsalScroll() {
  clearInterval(rehearsalTimer);
  rehearsalTimer = undefined;
  const button = $('scrollBtn');
  if (button) button.textContent = 'Iniciar rolagem';
}

function rehearsalPosition(value, count) {
  const index = Number(value);
  return Number.isInteger(index) ? Math.max(0, Math.min(count - 1, index)) : 0;
}

function bindScoreControls(chart) {
  const score = $('score');
  renderChart(chart, score);
  const sections = [...score.querySelectorAll('.section')];
  $('jumpLabel').hidden = !sections.length;
  $('jump').innerHTML = opt('', 'Selecionar', '') + sections.map((section, i) => opt(i, section.textContent)).join('');
  $('jump').onchange = ({target}) => {
    if (target.value !== '') sections[Number(target.value)].scrollIntoView({block: 'start'});
    target.value = '';
  };
  score.style.setProperty('--chart-size', rehearsalFontSize + 'px');
  $('fontSize').onchange = ({target}) => {
    rehearsalFontSize = Number(target.value);
    score.style.setProperty('--chart-size', rehearsalFontSize + 'px');
  };
  $('speed').onchange = ({target}) => { rehearsalSpeed = Number(target.value); };
  $('scrollBtn').onclick = () => {
    if (rehearsalTimer) return stopRehearsalScroll();
    $('scrollBtn').textContent = 'Pausar rolagem';
    rehearsalTimer = setInterval(() => {
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 1) {
        stopRehearsalScroll();
      } else {
        window.scrollBy(0, rehearsalSpeed);
      }
    }, 45);
  };
}

function scoreControlsMarkup() {
  const sizes = [16,20,24,28,32].map(v => opt(v, v + ' px', rehearsalFontSize)).join('');
  const speeds = ['Lenta','Média','Rápida'].map((v,i) => opt(i + 1, v, rehearsalSpeed)).join('');
  return `<div class="tools rehearsal-controls"><label>Letra<select id="fontSize">${sizes}</select></label><label>Velocidade<select id="speed">${speeds}</select></label><label id="jumpLabel">Ir para a parte<select id="jump"></select></label><button class="primary" id="scrollBtn">Iniciar rolagem</button></div><div id="score" class="paper"></div>`;
}

function stagePage(song, program, position) {
  const total = program?.items.length || 1;
  const index = rehearsalPosition(position, total);
  const item = program?.items[index];
  const chart = song ? practiceSong(song) : forItem(item);
  const id = program?.id || song.id;
  const route = 'palco/' + id + '/';
  const previous = index > 0 ? link('Anterior', route + (index - 1), 'button') : '';
  const next = index + 1 < total ? link('Próxima', route + (index + 1), 'button lime') : '';
  const exit = link('Sair do ensaio', (program ? 'cultos/' : 'musicas/') + id, 'button');
  const local = hasChart(chart);
  main.innerHTML = `<div class="stagebar">${exit}<span>${esc(program?.title || 'Ensaio individual')} · ${index + 1} / ${total}</span><div>${previous}${next}</div></div>`
    + heading(chart.title, [chart.artist, chartInfo(chart), item?.note].filter(Boolean).join(' · '))
    + (local ? scoreControlsMarkup() : '')
    + '<section class="panel" id="stageNotes"></section>'
    + (local ? '<details class="panel guitarGuide" id="stageGuide"></details>' : '')
    + '<section class="panel" id="stageClub"></section>';
  clubPanel(chart, $('stageClub'));
  bandNotes(chart, $('stageNotes'));
  if (local) {
    bindScoreControls(chart);
    bindGuitarGuide(chart, $('stageGuide'));
  }
}

document.addEventListener('keydown', event => {
  const [page, id, position] = query();
  if (page !== 'palco' || dialog.open || event.target.matches('input,select,textarea') || event.altKey || event.ctrlKey || event.metaKey) return;
  const program = plan(id);
  const total = program?.items.length || 1;
  const index = rehearsalPosition(position, total);
  if (event.key === 'Escape') location.hash = (program ? 'cultos/' : 'musicas/') + id;
  else if (event.key === 'ArrowRight' && index + 1 < total) location.hash = 'palco/' + id + '/' + (index + 1);
  else if (event.key === 'ArrowLeft' && index > 0) location.hash = 'palco/' + id + '/' + (index - 1);
  else return;
  event.preventDefault();
});

storageReady.then(async()=>{
 await initializeBand();
 globalThis.LouvorSongUI.initializeNavigation();
 render();
 if(storageWriteError)notice(storageWriteError);
 else if(storageFault)notice('Dados locais indisponíveis. Verifique o armazenamento deste navegador.');
}).catch(err=>notice(err.message));
