import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

class FakeElement {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase();
    this.children = []; this.parentNode = null; this.attributes = {}; this.dataset = {};
    this.className = ''; this.hidden = false; this.type = ''; this.href = ''; this._text = '';
  }
  set textContent(value) { for (const child of this.children) child.parentNode = null; this.children = []; this._text = String(value); }
  get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
  append(...nodes) {
    for (const raw of nodes) {
      if (raw == null) continue;
      const child = typeof raw === 'string' ? Object.assign(new FakeElement('#text'), {_text: raw}) : raw;
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this; this.children.push(child);
    }
  }
  replaceChildren(...nodes) { for (const child of [...this.children]) child.parentNode = null; this.children = []; this._text = ''; this.append(...nodes); }
  removeChild(child) { const index = this.children.indexOf(child); if (index >= 0) { this.children.splice(index, 1); child.parentNode = null; } }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  removeAttribute(name) { delete this.attributes[name]; }
  get isConnected() { let node = this; while (node) { if (node === body) return true; node = node.parentNode; } return false; }
  queryAll(predicate, found = []) { for (const child of this.children) { if (predicate(child)) found.push(child); child.queryAll(predicate, found); } return found; }
  byClass(className) { return this.queryAll(node => node.className.split(/\s+/).includes(className)); }
  byTag(tag) { return this.queryAll(node => node.tagName === tag.toUpperCase()); }
}

const body = new FakeElement('body');
const main = new FakeElement('main'); body.append(main);
const windowListeners = new Map();
const fakeWindow = {
  addEventListener(type, fn) { if (!windowListeners.has(type)) windowListeners.set(type, new Set()); windowListeners.get(type).add(fn); },
  removeEventListener(type, fn) { windowListeners.get(type)?.delete(fn); },
  emit(type) { for (const fn of [...(windowListeners.get(type) || [])]) fn({type}); },
  listenerCount(type) { return windowListeners.get(type)?.size || 0; }
};
const document = {createElement: tag => new FakeElement(tag)};
const source = await readFile(new URL('./team-schedule.js', import.meta.url), 'utf8');
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

async function mount(sharedListImpl) {
  const calls = [];
  const state = {impl: sharedListImpl};
  const context = vm.createContext({
    console, Date, Intl, structuredClone, document, window: fakeWindow,
    main,
    localStorage: {getItem: () => null, setItem() {}},
    node: (tag, text, cls) => { const el = document.createElement(tag); if (text !== undefined) el.textContent = text; if (cls) el.className = cls; return el; },
    sharedList: (route, options) => { calls.push({route, options}); return state.impl(route, options); }
  });
  vm.runInContext(source, context);
  await vm.runInContext('statsPage()', context);
  await tick();
  const page = main.children.find(child => child.className.split(/\s+/).includes('panel'));
  return {context, calls, page, setImpl: impl => { state.impl = impl; }};
}

test('stats reads the sharedList envelope and renders exact totals, rankings and pending links', async () => {
  const songs = [
    {id: 's1', title: 'Tudo certo', artist: 'Ana', category: 'Louvor', key: 'C', audioCount: 2},
    {id: 's2', title: 'Alvo <b>&</b>', artist: 'Beto', category: 'Louvor', key: '', audioCount: 0},
    {id: 's3', title: 'Sem artista', artist: '  ', category: 'Adoração', key: 'D', audioCount: '1'},
    {id: 's4', title: 'Sem categoria', artist: 'Ana', category: '', key: 'C', audioCount: 0},
    {id: 's5', title: 'Tudo vazio', artist: '', category: '  ', key: '', audioCount: null},
    {id: 's6', title: 'Outra', artist: 'Beto', category: 'Louvor', key: 'D', audioCount: 0},
    {id: 's7', title: 'Empate', artist: 'Ana', category: 'Adoração', key: 'E', audioCount: 0},
    {id: 's8', title: 'Letra', artist: 'Beto', category: 'Louvor', key: 'C', audioCount: 0}
  ];
  const h = await mount(async () => ({data: {title: 'Louvores da igreja', uploads: true, songs}, offline: false}));
  assert.equal(h.calls[0].route, '/church/home');
  assert.equal(h.calls[0].options.fresh, true);
  const stats = h.context.statsComputeSongs(songs);
  assert.equal(stats.total, 8);
  assert.deepEqual([...stats.categories].map(e => [e.name, e.count]), [['Louvor', 4], ['Adoração', 2], ['Sem categoria', 2]]);
  assert.deepEqual([...stats.keys].map(e => [e.name, e.count]), [['C', 3], ['D', 2], ['E', 1]]);
  assert.deepEqual([...stats.artists].map(e => [e.name, e.count]), [['Ana', 3], ['Beto', 3]]);
  assert.equal(stats.withAudio, 2);
  assert.deepEqual([...stats.pending.noKey].map(s => s.id), ['s2', 's5']);
  assert.deepEqual([...stats.pending.noArtist].map(s => s.id), ['s3', 's5']);
  assert.deepEqual([...stats.pending.noCategory].map(s => s.id), ['s4', 's5']);
  assert.equal(stats.pending.withAny, 4);
  // Duplicate ids are counted once; empty ranking fields are treated as missing.
  const deduped = h.context.statsComputeSongs([{id: 'a', title: 'A', artist: 'X', category: 'C', key: 'C'}, {id: 'a', title: 'A repetida', artist: 'X', category: 'C', key: 'C'}]);
  assert.equal(deduped.total, 1);
  assert.equal(deduped.withAudio, 0);

  const text = h.page.textContent;
  assert.match(text, /8 músicas no acervo\./);
  assert.match(text, /Com áudio\/multitrack: 2 músicas\./);
  for (const expected of ['Louvor: 4', 'Adoração: 2', 'Sem categoria: 2', 'C: 3', 'D: 2', 'E: 1', 'Ana: 3', 'Beto: 3']) assert.ok(text.includes(expected), expected);
  assert.ok(!text.includes('Sem categoria: 2Adoração'), 'ranking keeps name order');
  const status = h.page.queryAll(n => n.className.includes('statsStatus'))[0];
  assert.equal(status.getAttribute('role'), 'status');
  assert.equal(status.getAttribute('aria-live'), 'polite');
  assert.equal(h.page.getAttribute('aria-busy'), 'false');

  const blocks = h.page.byClass('statsBlock');
  assert.deepEqual(blocks.map(b => b.byTag('h3')[0].textContent), ['Por categoria', 'Tons mais usados', 'Artistas mais presentes']);
  assert.deepEqual(blocks[0].byTag('li').map(li => li.textContent), ['Louvor: 4', 'Adoração: 2', 'Sem categoria: 2']);

  const pending = h.page.byClass('statsPending')[0];
  assert.ok(pending);
  assert.equal(pending.byTag('h2')[0].textContent, 'Pendências de preparação');
  const groups = pending.byClass('statsPendingGroup');
  assert.deepEqual(groups.map(g => g.byTag('h3')[0].textContent), ['Sem tom', 'Sem artista', 'Sem categoria']);
  assert.match(groups[0].byTag('p')[0].textContent, /2 músicas sem tom definido\./);
  assert.deepEqual(groups[0].byTag('a').map(a => [a.textContent, a.href]), [['Alvo <b>&</b>', '#musicas/s2'], ['Tudo vazio', '#musicas/s5']]);
  assert.deepEqual(groups[1].byTag('a').map(a => a.textContent), ['Sem artista', 'Tudo vazio']);
  assert.deepEqual(groups[2].byTag('a').map(a => a.textContent), ['Sem categoria', 'Tudo vazio']);
  // Content stays text, never markup, even with < and & in titles.
  assert.ok(h.page.textContent.includes('Alvo <b>&</b>'));
  assert.equal(h.page.byTag('b').length, 0);
});

test('two pending groups on the same song count it once in the union and once per group', async () => {
  const songs = [{id: 'both', title: 'Falta tudo', artist: 'Ana', category: 'Louvor', key: 'C', audioCount: 0}];
  songs.push({id: 'dual', title: 'Duas faltas', artist: 'Beto', key: '', category: '', audioCount: 0});
  const h = await mount(async () => ({data: {songs}}));
  const stats = h.context.statsComputeSongs(songs);
  assert.equal(stats.pending.withAny, 1);
  assert.equal(stats.pending.noKey.length, 1);
  assert.equal(stats.pending.noCategory.length, 1);
  assert.equal(stats.pending.noArtist.length, 0);
  assert.match(h.page.textContent, /Músicas com alguma pendência de cadastro: 1/);
});

test('128-song payload shows 128 songs, 1 without key and 0 with audio', async () => {
  const songs = Array.from({length: 128}, (_, index) => ({
    id: 'song-' + index, title: 'Música ' + index, artist: 'Artista ' + (index % 7),
    category: index % 2 ? 'Louvor' : 'Adoração', key: index === 0 ? '' : 'C', audioCount: 0
  }));
  const h = await mount(async () => ({data: {songs}}));
  assert.match(h.page.textContent, /128 músicas no acervo\./);
  assert.match(h.page.textContent, /Com áudio\/multitrack: 0 músicas\./);
  const group = h.page.byClass('statsPendingGroup')[0];
  assert.match(group.byTag('p')[0].textContent, /1 música sem tom definido\./);
  assert.deepEqual(group.byTag('a').map(a => a.href), ['#musicas/song-0']);
});

test('pending lists show at most 10 links plus the real remaining total', async () => {
  const songs = Array.from({length: 13}, (_, index) => ({id: 'p' + index, title: 'Pendente ' + index, artist: 'Ana', category: 'Louvor', key: '', audioCount: 0}));
  const h = await mount(async () => ({data: {songs}}));
  const group = h.page.byClass('statsPendingGroup')[0];
  assert.equal(group.byTag('a').length, 10);
  assert.match(group.byTag('p')[0].textContent, /13 músicas sem tom definido\./);
  assert.equal(group.byTag('p')[1].textContent, 'e mais 3…');
});

test('valid empty list renders zero and explicit positive pending state', async () => {
  const h = await mount(async () => ({data: {songs: []}}));
  assert.match(h.page.textContent, /0 músicas no acervo\./);
  assert.match(h.page.textContent, /Nenhuma pendência de preparação encontrada\./);
  const groups = h.page.byClass('statsPendingGroup');
  assert.equal(groups.length, 3);
  for (const group of groups) assert.deepEqual(group.byTag('a'), []);
  assert.equal(h.page.byClass('statsStatus')[0].textContent.includes('Não foi possível'), false);
});

test('missing fields, malformed payloads and network/HTTP errors are errors, never zero songs', async () => {
  const failures = [
    () => Promise.reject(Object.assign(new Error('HTTP 403'), {status: 403})),
    () => Promise.reject(Object.assign(new Error('HTTP 500'), {status: 500})),
    () => Promise.reject(new SyntaxError('JSON inválido')),
    () => Promise.reject(new TypeError('Failed to fetch')),
    async () => ({data: {}}),
    async () => ({data: {songs: null}}),
    async () => ({data: {songs: 'não é lista'}}),
    async () => ({songs: undefined}),
    async () => null
  ];
  for (const failure of failures) {
    const h = await mount(failure);
    const text = h.page.textContent;
    assert.match(text, /Não foi possível ler o acervo/);
    assert.doesNotMatch(text, /0 músicas no acervo/);
    assert.doesNotMatch(text, /Carregando/);
    assert.equal(h.page.getAttribute('aria-busy'), 'false');
    const retry = h.page.byTag('button').find(b => b.textContent === 'Tentar novamente');
    assert.ok(retry && retry.hidden === false);
    assert.equal(h.page.byClass('statsContent')[0].children.length, 0);
  }
});

test('retry recovers when the next response is valid', async () => {
  let reply = () => Promise.reject(new Error('HTTP 500'));
  const h = await mount((route, options) => reply(route, options));
  assert.match(h.page.textContent, /Não foi possível ler o acervo/);
  reply = async () => ({data: {songs: [{id: 'a', title: 'A', artist: 'Ana', category: 'Louvor', key: 'C', audioCount: 0}]}});
  const retry = h.page.byTag('button').find(b => b.textContent === 'Tentar novamente');
  retry.onclick();
  await tick();
  assert.equal(h.calls.length, 2);
  assert.match(h.page.textContent, /1 música no acervo\./);
  assert.doesNotMatch(h.page.textContent, /Não foi possível ler o acervo/);
  assert.equal(retry.hidden, true);
});

test('cached fallback is identified as outdated, keeps the last valid snapshot, and a newer response replaces it', async () => {
  const two = {data: {songs: [
    {id: 'a', title: 'A', artist: 'Ana', category: 'Louvor', key: 'C', audioCount: 0},
    {id: 'b', title: 'B', artist: 'Beto', category: 'Louvor', key: 'D', audioCount: 0}
  ]}, offline: false};
  let reply = async () => two;
  const h = await mount((route, options) => reply(route, options));
  assert.match(h.page.textContent, /2 músicas no acervo\./);
  // Offline fallback from sharedList (stale copy) is shown flagged, with retry.
  reply = async () => ({...structuredClone(two), offline: true, stale: true});
  fakeWindow.emit('louvor-shared-updated');
  await tick();
  assert.equal(h.calls.length, 2);
  assert.equal(h.calls[1].options.fresh, true);
  assert.match(h.page.byClass('statsStatus')[0].textContent, /desatualizada/);
  assert.match(h.page.textContent, /2 músicas no acervo\./);
  const retry = h.page.byTag('button').find(b => b.textContent === 'Tentar novamente');
  assert.equal(retry.hidden, false);
  // Network failure after a valid load keeps the valid snapshot, never zero.
  reply = async () => { throw new Error('rede caiu'); };
  fakeWindow.emit('louvor-shared-updated');
  await tick();
  assert.match(h.page.textContent, /Não foi possível atualizar o acervo/);
  assert.match(h.page.textContent, /2 músicas no acervo\./);
  assert.match(h.page.textContent, /desatualizada/);
  assert.doesNotMatch(h.page.textContent, /0 músicas no acervo/);
  // Malformed response also does not overwrite the valid snapshot with zeros.
  reply = async () => ({data: {}});
  fakeWindow.emit('louvor-shared-updated');
  await tick();
  assert.match(h.page.textContent, /2 músicas no acervo\./);
  assert.doesNotMatch(h.page.textContent, /0 músicas no acervo/);
  // A fresh valid response replaces the outdated counts.
  reply = async () => ({data: {songs: [
    {id: 'a', title: 'A', artist: 'Ana', category: 'Louvor', key: 'C', audioCount: 0},
    {id: 'b', title: 'B', artist: 'Beto', category: 'Louvor', key: 'D', audioCount: 0},
    {id: 'c', title: 'C', artist: 'Caio', category: 'Adoração', key: 'E', audioCount: 1}
  ]}, offline: false});
  h.page.byTag('button').find(b => b.textContent === 'Tentar novamente').onclick();
  await tick();
  assert.match(h.page.textContent, /3 músicas no acervo\./);
  assert.doesNotMatch(h.page.textContent, /2 músicas no acervo/);
  assert.doesNotMatch(h.page.byClass('statsStatus')[0].textContent, /desatualizada/);
  assert.equal(h.page.byTag('button').find(b => b.textContent === 'Tentar novamente').hidden, true);
});

test('an older response cannot overwrite a newer load, and leaving the page stops updates', async () => {
  const deferred = [];
  const h = await mount(() => new Promise((resolve, reject) => deferred.push({resolve, reject})));
  fakeWindow.emit('louvor-shared-updated');
  assert.equal(deferred.length, 2);
  deferred[1].resolve({data: {songs: [{id: 'new', title: 'Nova', artist: 'Ana', category: 'Louvor', key: 'C', audioCount: 0}]}});
  await tick();
  assert.match(h.page.textContent, /1 música no acervo\./);
  deferred[0].resolve({data: {songs: [{id: 'old', title: 'Velha', artist: 'Ana', category: 'Louvor', key: 'C', audioCount: 0}, {id: 'old2', title: 'Velha 2', artist: 'Ana', category: 'Louvor', key: 'C', audioCount: 0}]}});
  await tick();
  assert.match(h.page.textContent, /1 música no acervo\./);
  assert.doesNotMatch(h.page.textContent, /2 músicas/);
  // Navigate away to another route: the stats page is detached and must not be touched.
  const otherRoute = new FakeElement('section'); otherRoute.textContent = 'Outra rota';
  main.replaceChildren(otherRoute);
  const callsBefore = h.calls.length;
  fakeWindow.emit('louvor-shared-updated');
  await tick();
  assert.equal(h.calls.length, callsBefore);
  assert.equal(h.page.textContent.includes('Outra rota'), false);
  assert.equal(h.page.textContent.includes('1 música no acervo.'), true);
  assert.equal(fakeWindow.listenerCount('louvor-shared-updated'), 0);
  assert.equal(main.textContent, 'Outra rota');
});

test('a pending load resolving after the page was left does not touch the screen', async () => {
  const deferred = [];
  const h = await mount(() => new Promise((resolve, reject) => deferred.push({resolve, reject})));
  const other = new FakeElement('section'); other.textContent = 'Outra rota';
  main.replaceChildren(other);
  deferred[0].resolve({data: {songs: [{id: 'x', title: 'X', artist: 'A', category: 'C', key: 'D', audioCount: 0}]}});
  await tick();
  assert.equal(main.textContent, 'Outra rota');
  assert.doesNotMatch(h.page.textContent, /1 música no acervo/);
  assert.equal(fakeWindow.listenerCount('louvor-shared-updated'), 0);
});

test('legacy direct payload {songs} is accepted without duplicating data envelopes', async () => {
  const h = await mount(async () => ({songs: [{id: 'legacy', title: 'Legado', artist: 'Ana', category: 'Louvor', key: 'C', audioCount: 0}]}));
  assert.match(h.page.textContent, /1 música no acervo\./);
  assert.equal(h.context.statsSongsFromPayload({data: {songs: [{id: 1}]}, songs: [{id: 2}]}).length, 1);
  assert.equal(h.context.statsSongsFromPayload({data: {songs: [{id: 1}]}})[0].id, 1);
  assert.equal(h.context.statsSongsFromPayload({data: null, songs: []}).length, 0);
});
