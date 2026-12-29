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

async function statsPage() {
  const page = node('section', '', 'panel');
  page.append(node('h2', 'Estatísticas do acervo'));
  const status = node('p', 'Carregando…');
  page.append(status);
  main.replaceChildren(page);
  try {
    const data = await sharedList('/church/home');
    const songs = data.songs || [];
    const count = (fn) => {
      const map = {};
      for (const song of songs) { const k = fn(song); if (k) map[k] = (map[k] || 0) + 1; }
      return Object.entries(map).sort((a, b) => b[1] - a[1]);
    };
    status.textContent = songs.length + ' músicas no acervo.';
    const block = (title, entries) => {
      page.append(node('h3', title));
      const list = node('ul');
      for (const [name, total] of entries.slice(0, 10)) list.append(node('li', name + ': ' + total));
      page.append(list);
    };
    block('Por categoria', count(s => s.category || 'Sem categoria'));
    block('Tons mais usados', count(s => s.key));
    block('Artistas mais presentes', count(s => s.artist));
    page.append(node('p', 'Com áudio/multitrack: ' + songs.filter(s => s.audioCount).length +
      ' · Sem artista: ' + songs.filter(s => !s.artist).length +
      ' · Sem tom: ' + songs.filter(s => !s.key).length));
  } catch (error) { status.textContent = error.message; }
}
