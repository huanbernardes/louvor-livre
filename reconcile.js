// Conciliação do acervo + lista de próximos louvores (Admin).
const worshipWishlist = [
  ['Yeshua','Fernandinho'],['Oceanos','Hillsong em Português'],['Vem Espírito Santo','Ministério Avivah'],
  ['Teu Amor Não Falha (ao vivo)','Nívea Soares'],['Santo Espírito','Laura Souguellis'],
  ['Eu Navegarei (ao vivo)','Gabriela Rocha'],['Lugar Secreto (ao vivo)','Gabriela Rocha'],
  ['Meu Respirar','Nívea Soares'],['Vem, Espírito','Ministério Zoe'],['Sopra Espírito','Ministério Avivah'],
  ['Agnus Dei','Ministério Avivah'],['Quão Grande És','Soraya Moraes'],['Grandes Coisas (ao vivo)','Fernandinho'],
  ['Uma Nova História','Fernandinho'],['Galileu (ao vivo)','Fernandinho'],['Faz Chover','Fernandinho'],
  ['Caia Fogo','Fernandinho'],['Sede de Justiça','Fernandinho'],['Te Adorar','Fernandinho'],
  ['Vem Espírito Santo','Fernandinho'],['Eu Vou Subir a Montanha','Ministério Avivah'],
  ['Ruja o Leão (ao vivo)','Isaias Saad'],['Ousado Amor (ao vivo)','Isaias Saad'],
  ['Bondade de Deus (ao vivo)','Isaias Saad'],['Enche-me (ao vivo)','Isaias Saad'],
  ['A Casa É Sua (ao vivo)','Casa Worship'],['Sinto Fluir (ao vivo)','Casa Worship'],
  ['Pode Morar Aqui (ao vivo)','Casa Worship'],['Eu Só Quero Tua Presença (ao vivo)','Theo Rubia'],
  ['Ele Vem (ao vivo)','Gabriel Guedes'],['Santo Pra Sempre (ao vivo)','Gabriel Guedes'],
  ['Vitorioso És (ao vivo)','Gabriel Guedes'],['A Benção (ao vivo)','Gabriel Guedes'],
  ['Jeová Jireh (ao vivo)','Aline Barros'],['Ressuscita-me (ao vivo)','Aline Barros'],
  ['Sonda-me, Usa-me (ao vivo)','Aline Barros'],['Consagração','Aline Barros'],
  ['Diante da Cruz','Aline Barros'],['Poderoso Deus (ao vivo)','Antonio Cirilo'],
  ['Santo','Antonio Cirilo'],['Te Louvarei','Ministério Apascentar'],
  ['Eu Te Louvarei','Ministério Apascentar'],['Deus de Milagres','Ministério Apascentar'],
  ['Milagres','Ministério Apascentar'],['Vem, Espírito Santo','Ministério Apascentar'],
  ['A Ele a Glória (ao vivo)','Ministério Apascentar'],['Quebrantado','Vineyard'],
  ['Vem, Espírito Santo','Vineyard'],['Santo Espírito','Vineyard'],['Reina em Mim','Vineyard']
];

async function reconcilePage() {
  const page = node('section', '', 'panel');
  page.append(node('h2', 'Conciliar cifras'));
  const status = node('p', 'Conferindo o acervo…');
  page.append(status);
  main.replaceChildren(page);
  try {
    const data = await sharedList('/church/home');
    const songs = data.songs || [];
    const issues = [];
    const titles = new Map();
    for (const song of songs) {
      const key = normalizedSongText(song.title);
      titles.set(key, [...(titles.get(key) || []), song.title]);
      if (!song.artist) issues.push([song.title, 'sem artista']);
      if (!song.key) issues.push([song.title, 'sem tom']);
      if (!song.category) issues.push([song.title, 'sem categoria']);
      if (!song.audioCount) issues.push([song.title, 'sem multitrack/áudio']);
    }
    for (const [, group] of titles) {
      if (group.length > 1) issues.push([group.join(' / '), 'título duplicado']);
    }
    status.textContent = songs.length + ' músicas conferidas. A cifra simplificada é gerada automaticamente da principal (mesmos acordes, forma simples), então as duas nunca divergem de tom ou estrutura.';
    const summary = node('p', issues.length
      ? issues.length + ' ponto(s) para revisar abaixo.'
      : 'Nenhuma divergência encontrada. Acervo conciliado.');
    page.append(summary);
    const list = node('ul');
    for (const [title, issue] of issues.slice(0, 200)) {
      list.append(node('li', title + ' — ' + issue));
    }
    page.append(list);

    page.append(node('h3', 'Próximos louvores para adicionar (' + worshipWishlist.length + ')'));
    page.append(node('p', 'Sugestões atuais de gospel/worship que ainda não estão no acervo. Toque em Cadastrar para abrir o editor pré-preenchido e confira a cifra na referência antes de salvar.'));
    const wish = node('ul');
    const existing = new Set(songs.map(song => normalizedSongText(song.title)));
    for (const [title, artist] of worshipWishlist) {
      if (existing.has(normalizedSongText(title))) continue;
      const item = node('li');
      item.append(node('span', title + ' — ' + artist + ' '));
      const add = node('button', 'Cadastrar');
      add.onclick = () => openChurchEditor(null, {prefill: {title, artist}});
      const ref = node('a', 'Referência');
      ref.href = 'https://www.cifraclub.com.br/?q=' + encodeURIComponent(artist + ' ' + title);
      ref.target = '_blank';
      ref.rel = 'noopener noreferrer';
      item.append(add, document.createTextNode(' '), ref);
      wish.append(item);
    }
    page.append(wish);
  } catch (error) {
    status.textContent = error.message;
  }
}
