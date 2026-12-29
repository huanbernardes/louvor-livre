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
  $('voiceBtn').onclick = ({target}) => toggleVoiceCommands(target);
  $('lyricsBtn').onclick = exportLyricsTxt;
  $('syncScrollBtn').onclick = ({target}) => toggleSyncedScroll(target);
  if (localStorage.getItem('louvor.darkStage') === '1') document.body.classList.add('llDark');
  $('darkBtn').onclick = () => {
    const on = document.body.classList.toggle('llDark');
    localStorage.setItem('louvor.darkStage', on ? '1' : '0');
  };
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
  const speeds = [0.5,0.75,1,1.25,1.5,1.75,2,2.5,3].map(v => opt(v, v.toFixed(2).replace(/0$/,'') + 'x', rehearsalSpeed)).join('');
  return `<div class="tools rehearsal-controls"><label>Letra<select id="fontSize">${sizes}</select></label><label>Velocidade<select id="speed">${speeds}</select></label><label id="jumpLabel">Ir para a parte<select id="jump"></select></label><button class="primary" id="scrollBtn">Iniciar rolagem</button><button id="voiceBtn">Comandos de voz</button><button id="lyricsBtn">Exportar letra</button><button id="syncScrollBtn">Rolar com a música</button><button id="darkBtn">Modo palco escuro</button></div><div id="score" class="paper"></div>`;
}

function stagePage(song, program, position) {
  const total = program?.items.length || 1;
  const index = rehearsalPosition(position, total);
  const item = program?.items[index];
  return mountSongScreen(song||music(item.songId),false,{program,index,item:program?item:null});
}

document.addEventListener('keydown', event => {
  const [page, id, position] = query();
  if (dialog.open || event.defaultPrevented || event.target.matches('input,select,textarea,[contenteditable]') || event.altKey || event.ctrlKey || event.metaKey) return;
  // Pedais Bluetooth costumam enviar PageUp/PageDown ou setas: rolam a cifra
  // na tela de leitura e no palco, sem interferir nos campos de texto.
  const reading = ['palco','musicas','igreja','publicada','setlist-song'].includes(page);
  if (reading && ['PageDown','PageUp','ArrowDown','ArrowUp'].includes(event.key)) {
    const amount = innerHeight * (event.key.startsWith('Page') ? 0.8 : 0.35);
    scrollBy({top: (event.key === 'PageDown' || event.key === 'ArrowDown') ? amount : -amount, behavior: 'smooth'});
    event.preventDefault();
    return;
  }
  if (page !== 'palco') return;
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
 await consumeAccountRedirect();
 await initializeBand();
 void setlistStore.connect();
 globalThis.LouvorSongUI.initializeNavigation();
 render();
 if(storageWriteError)notice(storageWriteError);
 else if(storageFault)notice('Dados locais indisponíveis. Verifique o armazenamento deste navegador.');
}).catch(err=>notice(err.message));
