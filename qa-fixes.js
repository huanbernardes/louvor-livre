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
