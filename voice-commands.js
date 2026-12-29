// Comandos de voz na leitura/palco (Web Speech API, pt-BR).
// Só ações de leitura: nunca salva, apaga ou altera dados.
function voiceCommandFromText(text) {
  const said = String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/\b(proxima|proximo|avanca|passa)\b/.test(said)) return 'next';
  if (/\b(anterior|volta|voltando)\b/.test(said)) return 'previous';
  if (/\b(rola|rolar|rolagem|desce devagar)\b/.test(said) && !/\bpara|parar|pausa\b/.test(said)) return 'scroll-start';
  if (/\b(para|parar|pausa|pausar)\b/.test(said)) return 'scroll-stop';
  if (/\bdesce\b/.test(said)) return 'page-down';
  if (/\bsobe\b/.test(said)) return 'page-up';
  if (/\b(aumenta|maior)\b/.test(said)) return 'font-up';
  if (/\b(diminui|menor)\b/.test(said)) return 'font-down';
  if (/\b(sair|fecha|fechar)\b/.test(said)) return 'exit';
  return '';
}

function runVoiceCommand(command) {
  const [page, id, position] = query();
  if (command === 'next' || command === 'previous') {
    if (page !== 'palco') return notice('Próxima e anterior funcionam no palco do repertório.');
    const index = Number(position) || 0;
    location.hash = 'palco/' + id + '/' + Math.max(0, index + (command === 'next' ? 1 : -1));
  } else if (command === 'scroll-start') {
    if (!rehearsalTimer) $('scrollBtn')?.click();
  } else if (command === 'scroll-stop') {
    stopRehearsalScroll();
  } else if (command === 'page-down') {
    window.scrollBy({top: window.innerHeight * 0.85, behavior: 'smooth'});
  } else if (command === 'page-up') {
    window.scrollBy({top: -window.innerHeight * 0.85, behavior: 'smooth'});
  } else if (command === 'font-up' || command === 'font-down') {
    const select = $('fontSize');
    if (!select) return;
    const next = Math.max(0, Math.min(select.options.length - 1, select.selectedIndex + (command === 'font-up' ? 1 : -1)));
    select.selectedIndex = next;
    select.dispatchEvent(new Event('change'));
  } else if (command === 'exit') {
    history.back();
  }
}

let voiceRecognition;
function toggleVoiceCommands(button) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return notice('Este navegador não reconhece voz. Use o Chrome ou o Edge.');
  if (voiceRecognition) {
    voiceRecognition.stop();
    voiceRecognition = undefined;
    button.textContent = 'Comandos de voz';
    return;
  }
  const recognition = new Recognition();
  recognition.lang = 'pt-BR';
  recognition.continuous = true;
  recognition.interimResults = false;
  recognition.onresult = event => {
    const last = event.results[event.results.length - 1];
    const command = voiceCommandFromText(last[0].transcript);
    if (command) runVoiceCommand(command);
  };
  recognition.onerror = event => {
    if (event.error === 'not-allowed') notice('Permita o microfone para usar comandos de voz.');
  };
  recognition.onend = () => {
    if (voiceRecognition === recognition) recognition.start();
  };
  voiceRecognition = recognition;
  recognition.start();
  button.textContent = 'Ouvindo… toque para parar';
  notice('Diga: próxima, anterior, rola, para, desce, sobe, aumenta ou diminui.');
}

// Exporta só a letra (sem linhas de acordes) em .txt, para Holyrics/telão.
function lyricsOnlyText(chartText) {
  const chordToken = /^[A-G](#|b)?(m|maj|min|dim|aug|sus|add)?\d*(\([^)]*\))?(\/[A-G](#|b)?)?$/;
  return String(chartText || '').split('\n').filter(line => {
    const tokens = line.trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) return true;
    const chords = tokens.filter(token => chordToken.test(token)).length;
    return chords / tokens.length < 0.6;
  }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function exportLyricsTxt() {
  const score = $('score');
  if (!score) return;
  const title = document.querySelector('main h1, main h2')?.textContent.trim() || 'letra';
  const text = title + '\n\n' + lyricsOnlyText(score.innerText) + '\n';
  const url = URL.createObjectURL(new Blob([text], {type: 'text/plain;charset=utf-8'}));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-') + '.txt';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  notice('Letra exportada em .txt, pronta para o Holyrics ou telão.');
}

// Rolagem sincronizada: acompanha o áudio da página ou a duração informada.
function parseDurationSeconds(text) {
  const match = String(text || '').trim().match(/^(?:(\d+):)?([0-5]?\d)$/);
  if (!match) return 0;
  return (Number(match[1]) || 0) * 60 + Number(match[2]);
}

let syncedScrollTimer;
function stopSyncedScroll(button) {
  clearInterval(syncedScrollTimer);
  syncedScrollTimer = undefined;
  if (button) button.textContent = 'Rolar com a música';
}

function toggleSyncedScroll(button) {
  if (syncedScrollTimer) return stopSyncedScroll(button);
  stopRehearsalScroll();
  const audio = [...document.querySelectorAll('audio')].find(item => item.duration > 0);
  let startedAt = Date.now();
  let duration = 0;
  if (audio) {
    duration = audio.duration;
    if (audio.paused) audio.play().catch(() => {});
  } else {
    duration = parseDurationSeconds(prompt('Duração da música (minutos:segundos), ex.: 4:30'));
    if (!duration) return notice('Informe a duração como 4:30 para rolar junto com a música.');
  }
  const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  button.textContent = 'Parar rolagem sincronizada';
  syncedScrollTimer = setInterval(() => {
    const elapsed = audio ? audio.currentTime : (Date.now() - startedAt) / 1000;
    const progress = Math.min(1, elapsed / duration);
    window.scrollTo(0, progress * maxScroll());
    if (progress >= 1 || (audio && audio.ended)) stopSyncedScroll(button);
  }, 250);
  notice(audio ? 'Rolando junto com o áudio da página.' : 'Rolando pela duração informada. Toque de novo para parar.');
}
