import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import vm from 'node:vm';
const context = {console, localStorage:{getItem:()=>null,setItem(){}}};
vm.createContext(context);
vm.runInContext(fs.readFileSync('team-schedule.js','utf8'), context);
test('schedule text lists roles', () => {
  const text = context.scheduleText({date:'2027-01-03',title:'Domingo',people:{Vocal:'Ana',Bateria:'João'},notes:'Ensaio 17h'});
  assert.match(text, /Vocal: Ana/);
  assert.match(text, /Bateria: João/);
});
test('routes wired', () => {
  assert.match(fs.readFileSync('app.js','utf8'), /schedulePage/);
  assert.match(fs.readFileSync('build.js','utf8'), /team-schedule\.js/);
});
