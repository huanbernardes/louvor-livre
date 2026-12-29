// Indicador de carregamento entre telas (QA 28/12): evita tela em branco
// e contadores zerados parecerem acervo vazio.
(function () {
  let bar;
  let timer;
  function show() {
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'qaLoading';
      bar.setAttribute('role', 'status');
      bar.textContent = 'Carregando…';
    }
    if (!bar.isConnected) document.body.append(bar);
    clearTimeout(timer);
    timer = setTimeout(hide, 2500);
  }
  function hide() {
    clearTimeout(timer);
    bar?.remove();
  }
  window.addEventListener('hashchange', () => {
    show();
    const main = document.querySelector('main');
    if (!main) return hide();
    const observer = new MutationObserver(() => {
      observer.disconnect();
      setTimeout(hide, 150);
    });
    observer.observe(main, {childList: true, subtree: true});
    setTimeout(() => observer.disconnect(), 4000);
  });
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', show, {once: true});
  } else {
    show();
  }
  window.addEventListener('load', () => setTimeout(hide, 600));
})();

// Miniatura com inicial nas linhas de busca + botão flutuante de voz.
(function () {
  function enhance() {
    document.querySelectorAll('.searchSongRow:not([data-ll])').forEach(row => {
      row.dataset.ll = '1';
      const title = row.querySelector('strong')?.textContent.trim() || '?';
      const thumb = document.createElement('span');
      thumb.className = 'llThumb';
      thumb.textContent = title.replace(/^(a|o|as|os)\s+/i, '').charAt(0).toUpperCase();
      row.prepend(thumb);
    });
    const page = (location.hash || '').replace('#', '').split('/')[0];
    let fab = document.getElementById('llFab');
    if (['inicio', 'buscar', ''].includes(page)) {
      if (!fab) {
        fab = document.createElement('button');
        fab.id = 'llFab';
        fab.setAttribute('aria-label', 'Buscar por voz');
        fab.textContent = '🎤';
        fab.onclick = () => {
          const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
          if (!Recognition) return notice('Este navegador não reconhece voz. Use o Chrome ou o Edge.');
          const recognition = new Recognition();
          recognition.lang = 'pt-BR';
          recognition.onresult = event => {
            const said = event.results[0][0].transcript;
            location.hash = 'buscar';
            setTimeout(() => {
              const input = document.querySelector('.globalSongSearch input');
              if (input) { input.value = said; input.dispatchEvent(new Event('input', {bubbles: true})); }
            }, 600);
          };
          recognition.start();
          notice('Fale o nome da música…');
        };
        document.body.append(fab);
      }
    } else {
      fab?.remove();
    }
  }
  new MutationObserver(() => enhance()).observe(document.body, {childList: true, subtree: true});
  window.addEventListener('hashchange', enhance);
})();

// "Salvar offline" nas setlists/repertórios, com modal de confirmação.
(function () {
  function inject() {
    const page = (location.hash || '').replace('#', '').split('/')[0];
    if (!['cultos', 'setlists'].includes(page)) return;
    if (document.getElementById('llOfflineBtn')) return;
    const main = document.querySelector('main');
    if (!main) return;
    const button = document.createElement('button');
    button.id = 'llOfflineBtn';
    button.className = 'primary';
    button.textContent = 'Salvar offline';
    button.style.cssText = 'margin:12px 0;border-radius:14px;padding:12px 22px';
    button.onclick = async () => {
      if (!confirm('Salvar offline?\n\nAo baixar, as setlists e todas as cifras ficam disponíveis mesmo sem internet.')) return;
      button.disabled = true;
      button.textContent = 'Baixando…';
      try {
        if ('serviceWorker' in navigator) await navigator.serviceWorker.register('/sw.js');
        await Promise.all([
          fetch('/api/band/church/home', {credentials: 'same-origin'}),
          fetch('/api/band/site-pages', {credentials: 'same-origin'}),
          fetch('/', {credentials: 'same-origin'})
        ]);
        notice('Setlists e cifras salvas para uso offline.');
      } catch {
        notice('Não foi possível baixar agora. Verifique a internet e tente de novo.');
      } finally {
        button.disabled = false;
        button.textContent = 'Salvar offline';
      }
    };
    main.prepend(button);
  }
  new MutationObserver(inject).observe(document.body, {childList: true, subtree: true});
  window.addEventListener('hashchange', inject);
})();
