// Spec 002 — Importar cifra colada, em lote e escalável.
// O músico cola o texto que ele mesmo obteve; o app formata e enfileira.
function parsePastedChart(text) {
  // Texto copiado de sites de cifra costuma vir com caracteres invisíveis
  // (zero-width space etc.) no início das linhas; sem removê-los, as seções
  // [Intro]/[Primeira Parte] e as linhas de acordes não são reconhecidas.
  const clean = String(text || '').replace(/[\u200b-\u200d\ufeff]/g, '').replace(/\r\n?/g, '\n').trim();
  const lines = clean.split('\n');
  const chordToken = /^[A-G](#|b)?(m|maj|min|dim|aug|sus|add)?\d*(\([^)]*\))?(\/[A-G](#|b)?)?$/;
  const chords = [];
  const sections = [];
  for (const line of lines) {
    const section = line.trim().match(/^\[(.+)\]$/);
    if (section) sections.push(section[1]);
    const tokens = line.trim().split(/\s+/).filter(Boolean);
    if (tokens.length && tokens.every(token => chordToken.test(token))) {
      chords.push(...tokens);
    }
  }
  const roots = chords.map(chord => chord.match(/^[A-G](#|b)?/)[0]);
  const frequency = {};
  for (const root of roots) frequency[root] = (frequency[root] || 0) + 1;
  const key = roots.length
    ? Object.entries(frequency).sort((a, b) => b[1] - a[1])[0][0]
    : '';
  return {chart: clean, key, sections, chordCount: chords.length};
}

function splitPastedBatch(text) {
  return String(text || '')
    .split(/\n-{3,}\n/)
    .map(part => part.trim())
    .filter(Boolean)
    .map(part => {
      const [first, ...rest] = part.split('\n');
      const header = first.match(/^(.+?)\s+[-–]\s+(.+)$/);
      if (header && rest.length > 1) {
        return {title: header[2].trim(), artist: header[1].trim(), body: rest.join('\n')};
      }
      return {title: '', artist: '', body: part};
    });
}

async function importPastePage() {
  const page = node('section', '', 'panel');
  page.append(node('h2', 'Importar cifra colada'));
  page.append(node('p', 'Cole uma cifra ou várias de uma vez, separadas por uma linha com ---. Comece cada uma com "Artista - Título" se quiser preencher automático. O app detecta seções, acordes e tom, e a simplificada é gerada da principal.'));
  const title = node('input'); title.placeholder = 'Título (para uma música só)';
  const artist = node('input'); artist.placeholder = 'Artista';
  const area = node('textarea');
  area.rows = 16;
  area.placeholder = '[Intro]\nC  G  Am  F\n\n[Verso]\nC        G\nLetra da música…';
  area.style.width = '100%';
  const status = node('p', '', 'searchPageStatus');
  const preview = node('div');
  const analyze = node('button', 'Analisar', 'primary');
  page.append(title, artist, area, analyze, status, preview);
  main.replaceChildren(page);

  analyze.onclick = async () => {
    const batch = splitPastedBatch(area.value);
    if (!batch.length) return notice('Cole o texto da cifra primeiro.');
    let existing = new Set();
    try {
      const data = await sharedList('/church/home');
      existing = new Set((data.songs || []).map(song => normalizedSongText(song.title)));
    } catch {}
    preview.replaceChildren();
    status.textContent = batch.length + ' cifra(s) na fila. Revise e cadastre uma a uma.';
    batch.forEach((item, index) => {
      const parsed = parsePastedChart(item.body);
      const finalTitle = item.title || title.value.trim();
      const finalArtist = item.artist || artist.value.trim();
      const duplicate = finalTitle && existing.has(normalizedSongText(finalTitle));
      const card = node('div', '', 'panel');
      card.append(node('h3', (index + 1) + '. ' + (finalTitle || 'Sem título') + (finalArtist ? ' — ' + finalArtist : '')));
      card.append(node('p',
        'Tom provável: ' + (parsed.key || 'não detectado') +
        ' · Seções: ' + (parsed.sections.join(', ') || 'nenhuma') +
        ' · Acordes: ' + parsed.chordCount +
        (duplicate ? ' · ⚠ já existe no acervo' : '')));
      const save = node('button', duplicate ? 'Cadastrar mesmo assim' : 'Cadastrar esta', 'primary');
      save.onclick = () => openChurchEditor(null, {
        prefill: {title: finalTitle, artist: finalArtist, key: parsed.key, chart: parsed.chart}
      });
      card.append(save);
      preview.append(card);
    });
  };
}
