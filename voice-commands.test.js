import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import vm from 'node:vm';

const context = {window: {}, document: {addEventListener() {}}, console};
vm.createContext(context);
vm.runInContext(fs.readFileSync('voice-commands.js', 'utf8'), context);

test('voice parser maps pt-BR commands', () => {
  assert.equal(context.voiceCommandFromText('próxima música'), 'next');
  assert.equal(context.voiceCommandFromText('volta'), 'previous');
  assert.equal(context.voiceCommandFromText('rola a cifra'), 'scroll-start');
  assert.equal(context.voiceCommandFromText('para a rolagem'), 'scroll-stop');
  assert.equal(context.voiceCommandFromText('desce'), 'page-down');
  assert.equal(context.voiceCommandFromText('aumenta a letra'), 'font-up');
  assert.equal(context.voiceCommandFromText('apaga essa música'), '');
  assert.equal(context.voiceCommandFromText('salva'), '');
});

test('lyrics export strips chord lines', () => {
  const chart = '[Verso]\nC        G\nGrande é o Senhor\nAm   F\nDigno de louvor';
  assert.equal(context.lyricsOnlyText(chart), '[Verso]\nGrande é o Senhor\nDigno de louvor');
});

test('voice and lyrics buttons are wired into rehearsal controls', () => {
  const rehearsal = fs.readFileSync('rehearsal.js', 'utf8');
  assert.match(rehearsal, /id="voiceBtn"/);
  assert.match(rehearsal, /id="lyricsBtn"/);
  assert.match(fs.readFileSync('build.js', 'utf8'), /voice-commands\.js/);
});

test('duration parser for synced scroll', () => {
  assert.equal(context.parseDurationSeconds('4:30'), 270);
  assert.equal(context.parseDurationSeconds('45'), 45);
  assert.equal(context.parseDurationSeconds('abc'), 0);
  assert.match(fs.readFileSync('rehearsal.js', 'utf8'), /id="syncScrollBtn"/);
});
