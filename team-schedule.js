// Spec 001 — Escala da equipe (implementação própria).
// Dados locais versionados; compartilhamento por texto/WhatsApp.
const scheduleRoles = ['Vocal','Violão','Teclado','Bateria','Baixo','Som','Mídia'];
function loadSchedule() {
  try { return JSON.parse(localStorage.getItem('louvor.schedule.v1')) || []; }
  catch { return []; }
}
function saveSchedule(items) {
  localStorage.setItem('louvor.schedule.v1', JSON.stringify(items));
}
function scheduleText(item) {
  const lines = ['Escala — ' + item.date + (item.title ? ' · ' + item.title : '')];
  for (const role of scheduleRoles) {
    if (item.people?.[role]) lines.push(role + ': ' + item.people[role]);
  }
  if (item.notes) lines.push('Obs.: ' + item.notes);
  return lines.join('\n');
}
function schedulePage() {
  const page = node('section', '', 'panel');
  page.append(node('h2', 'Escala da equipe'));
  page.append(node('p', 'Monte a escala de cada culto, confirme presença e compartilhe com a equipe.'));
  const date = node('input'); date.type = 'date';
  const title = node('input'); title.placeholder = 'Culto (ex.: Domingo à noite)';
  const inputs = {};
  const formBox = node('div');
  formBox.append(date, title);
  for (const role of scheduleRoles) {
    const input = node('input');
    input.placeholder = role;
    inputs[role] = input;
    formBox.append(input);
  }
  const notes = node('input'); notes.placeholder = 'Observações (ensaio, horário…)';
  const add = node('button', 'Adicionar à escala', 'primary');
  const list = node('div');
  formBox.append(notes, add);
  page.append(formBox, list);
  main.replaceChildren(page);

  function draw() {
    list.replaceChildren();
    const items = loadSchedule().sort((a, b) => a.date.localeCompare(b.date));
    if (!items.length) list.append(node('p', 'Nenhum culto escalado ainda.'));
    items.forEach((item, index) => {
      const card = node('div', '', 'panel');
      card.append(node('h3', item.date + (item.title ? ' · ' + item.title : '')));
      for (const role of scheduleRoles) {
        if (item.people?.[role]) {
          const confirmed = item.confirmed?.includes(role);
          card.append(node('p', role + ': ' + item.people[role] + (confirmed ? ' ✓ confirmado' : '')));
        }
      }
      if (item.notes) card.append(node('p', item.notes));
      const confirm = node('button', 'Confirmar minha presença');
      confirm.onclick = () => {
        const name = prompt('Seu nome como está na escala:');
        if (!name) return;
        const all = loadSchedule();
        const target = all[index];
        target.confirmed = target.confirmed || [];
        for (const role of scheduleRoles) {
          if (normalizedSongText(target.people?.[role] || '') === normalizedSongText(name)
              && !target.confirmed.includes(role)) target.confirmed.push(role);
        }
        saveSchedule(all);
        draw();
      };
      const share = node('a', 'Compartilhar no WhatsApp', 'button');
      share.href = 'https://wa.me/?text=' + encodeURIComponent(scheduleText(item));
      share.target = '_blank'; share.rel = 'noopener noreferrer';
      const remove = node('button', 'Remover');
      remove.onclick = () => {
        if (!confirm('Remover este culto da escala?')) return;
        const all = loadSchedule(); all.splice(index, 1); saveSchedule(all); draw();
      };
      card.append(confirm, share, remove);
      list.append(card);
    });
  }
  add.onclick = () => {
    if (!date.value) return notice('Escolha a data do culto.');
    const people = {};
    for (const role of scheduleRoles) if (inputs[role].value.trim()) people[role] = inputs[role].value.trim();
    const items = loadSchedule();
    items.push({date: date.value, title: title.value.trim(), people, notes: notes.value.trim(), confirmed: []});
    saveSchedule(items);
    draw();
    notice('Culto adicionado à escala.');
  };
  draw();
}

// Spec 013 — lê o envelope de sharedList ({data:{songs}} ou {songs} legado)
// e só aceita lista real; qualquer outro formato é erro, nunca acervo vazio.
function statsSongsFromPayload(payload) {
  if (!payload || typeof payload !== 'object') return null;
  const body = payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data) ? payload.data : payload;
  return Array.isArray(body.songs) ? body.songs : null;
}
function statsComputeSongs(songs) {
  const seen = new Set(), list = [];
  for (const song of songs) {
    if (!song || typeof song !== 'object') continue;
    const id = song.id == null ? '' : String(song.id).trim();
    if (id) { if (seen.has(id)) continue; seen.add(id); }
    list.push(song);
  }
  const text = value => value == null ? '' : (typeof value === 'string' ? value : String(value)).trim();
  const rank = values => {
    const counts = new Map();
    for (const value of values) { if (!value) continue; counts.set(value, (counts.get(value) || 0) + 1); }
    return [...counts.entries()].map(([name, count]) => ({name, count}))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'));
  };
  const withIdAndTitle = node => ({id: node.id == null ? '' : String(node.id).trim(), title: text(node.title) || 'Música sem título'});
  const pending = predicate => list.filter(predicate).map(withIdAndTitle);
  const noKey = pending(song => !text(song.key));
  const noArtist = pending(song => !text(song.artist));
  const noCategory = pending(song => !text(song.category));
  const pendingKeys = new Set(list.filter(song => !text(song.key) || !text(song.artist) || !text(song.category))
    .map(song => song.id == null || !String(song.id).trim() ? 'title:' + text(song.title) : 'id:' + String(song.id).trim()));
  return {
    total: list.length,
    categories: rank(list.map(song => text(song.category) || 'Sem categoria')),
    keys: rank(list.map(song => text(song.key))),
    artists: rank(list.map(song => text(song.artist))),
    withAudio: list.filter(song => Number(song.audioCount) > 0).length,
    pending: {noKey, noArtist, noCategory, withAny: pendingKeys.size}
  };
}
async function statsPage() {
  const page = node('section', '', 'panel');
  page.append(node('h2', 'Estatísticas do acervo'));
  const status = node('p', 'Carregando o acervo…', 'statsStatus');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const retry = node('button', 'Tentar novamente');
  retry.type = 'button';
  retry.hidden = true;
  const content = node('div', '', 'statsContent');
  page.append(status, retry, content);
  main.replaceChildren(page);
  page.setAttribute('aria-busy', 'true');
  let generation = 0, lastValid = null, disposed = false;
  const stillHere = () => !disposed && page.isConnected !== false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (typeof window !== 'undefined' && window.removeEventListener) window.removeEventListener('louvor-shared-updated', onSharedUpdate);
  };
  function renderValid(songs, outdated) {
    const stats = statsComputeSongs(songs);
    content.replaceChildren();
    const countText = stats.total + (stats.total === 1 ? ' música' : ' músicas');
    const summary = node('p', countText + ' no acervo.');
    content.append(summary, node('p', 'Com áudio/multitrack: ' + stats.withAudio + (stats.withAudio === 1 ? ' música.' : ' músicas.')));
    if (stats.pending.withAny) content.append(node('p', 'Músicas com alguma pendência de cadastro: ' + stats.pending.withAny +
      ' (uma mesma música pode aparecer em mais de um grupo).'));
    const block = (title, entries, emptyText) => {
      const section = node('section', '', 'statsBlock');
      section.append(node('h3', entries.length > 10 ? title + ' (top 10 de ' + entries.length + ')' : title));
      if (!entries.length) section.append(node('p', emptyText));
      else {
        const list = node('ul');
        for (const entry of entries.slice(0, 10)) { const li = node('li'); li.textContent = entry.name + ': ' + entry.count; list.append(li); }
        section.append(list);
      }
      content.append(section);
    };
    block('Por categoria', stats.categories, 'Nenhuma categoria informada.');
    block('Tons mais usados', stats.keys, 'Nenhuma música com tom informado.');
    block('Artistas mais presentes', stats.artists, 'Nenhum artista informado.');
    const pendingSection = node('section', '', 'statsPending');
    pendingSection.append(node('h2', 'Pendências de preparação'));
    if (!stats.pending.withAny) pendingSection.append(node('p', 'Nenhuma pendência de preparação encontrada.'));
    const pendingBlock = (title, items, textFor, emptyText) => {
      const group = node('section', '', 'statsPendingGroup');
      group.append(node('h3', title));
      group.append(node('p', items.length ? items.length + (items.length === 1 ? ' música ' : ' músicas ') + textFor : emptyText));
      if (items.length) {
        const list = node('ul');
        for (const item of items.slice(0, 10)) {
          const li = node('li');
          if (item.id) { const link = node('a', item.title); link.href = '#musicas/' + encodeURIComponent(item.id); li.append(link); }
          else li.textContent = item.title;
          list.append(li);
        }
        group.append(list);
        if (items.length > 10) group.append(node('p', 'e mais ' + (items.length - 10) + '…'));
      }
      pendingSection.append(group);
    };
    pendingBlock('Sem tom', stats.pending.noKey, 'sem tom definido.', 'Nenhuma música sem tom definido.');
    pendingBlock('Sem artista', stats.pending.noArtist, 'sem artista informado.', 'Nenhuma música sem artista informado.');
    pendingBlock('Sem categoria', stats.pending.noCategory, 'sem categoria informada.', 'Nenhuma música sem categoria informada.');
    content.append(pendingSection);
    retry.hidden = !outdated;
    status.textContent = outdated
      ? 'Exibindo a cópia armazenada neste aparelho, que pode estar desatualizada. ' + countText + ' no acervo.'
      : countText + ' no acervo.';
  }
  async function load() {
    if (!stillHere()) return dispose();
    const mine = ++generation;
    page.setAttribute('aria-busy', 'true');
    if (!lastValid) { status.textContent = 'Carregando o acervo…'; retry.hidden = true; }
    try {
      const payload = await sharedList('/church/home', {fresh: true});
      if (!stillHere()) return dispose();
      if (mine !== generation) return;
      const songs = statsSongsFromPayload(payload);
      if (!songs) throw Error('Resposta do acervo em formato inesperado.');
      lastValid = {songs: structuredClone(songs)};
      const outdated = Boolean(payload && (payload.stale || payload.offline));
      renderValid(lastValid.songs, outdated);
    } catch (error) {
      if (!stillHere()) return dispose();
      if (mine !== generation) return;
      if (lastValid) {
        renderValid(lastValid.songs, true);
        const total = statsComputeSongs(lastValid.songs).total;
        status.textContent = 'Não foi possível atualizar o acervo agora. Exibindo a última cópia válida já carregada, que pode estar desatualizada. ' +
          total + (total === 1 ? ' música' : ' músicas') + ' no acervo.';
      } else {
        content.replaceChildren();
        status.textContent = 'Não foi possível ler o acervo de músicas agora. Verifique a conexão e tente novamente.';
        retry.hidden = false;
      }
    } finally {
      if (mine === generation && stillHere()) page.setAttribute('aria-busy', 'false');
    }
  }
  function onSharedUpdate() {
    if (!stillHere()) return dispose();
    void load();
  }
  retry.onclick = () => { void load(); };
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('louvor-shared-updated', onSharedUpdate);
  void load();
}
