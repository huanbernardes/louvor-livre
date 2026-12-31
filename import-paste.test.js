import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import vm from 'node:vm';
const context = {console};
vm.createContext(context);
vm.runInContext(fs.readFileSync('import-paste.js', 'utf8'), context);
test('parser detects sections, chords and key', () => {
  const parsed = context.parsePastedChart('[Intro]\nC G Am F\n[Verso]\nC        G\nLetra aqui');
  assert.equal(parsed.key, 'C');
  assert.deepEqual([...parsed.sections], ['Intro', 'Verso']);
  assert.ok(parsed.chordCount >= 6);
});
test('parser removes invisible characters copied from chord sites', () => {
  const zwsp = '\u200b';
  const parsed = context.parsePastedChart(zwsp + '[Intro] Em7 C9\n' + zwsp + '[Primeira Parte]\n' + zwsp + 'Em7\n' + zwsp + 'Letra aqui');
  assert.deepEqual([...parsed.sections], ['Primeira Parte']);
  assert.ok(!parsed.chart.includes(zwsp));
  assert.ok(parsed.chart.startsWith('[Intro] Em7 C9'));
  assert.ok(parsed.chordCount >= 1);
});
test('batch splits songs with headers', () => {
  const batch = context.splitPastedBatch('Artista Um - Musica Um\nC G\nletra\n---\nArtista Dois - Musica Dois\nD A\nletra');
  assert.equal(batch.length, 2);
  assert.equal(batch[0].title, 'Musica Um');
  assert.equal(batch[1].artist, 'Artista Dois');
});
test('route and admin link wired', () => {
  assert.match(fs.readFileSync('app.js', 'utf8'), /importPastePage/);
  assert.match(fs.readFileSync('build.js', 'utf8'), /import-paste\.js/);
});
