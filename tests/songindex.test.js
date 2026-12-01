import test from 'node:test';
import assert from 'node:assert/strict';
import { planIndexUpdate, applyIndexUpdate, matchMovedSongs, INDEX_VERSION } from '../js/songindex.js';

const file = (path, size = 100, mtime = 1000) => {
  const parts = path.split('/');
  return { path, folder: parts.length > 1 ? parts[parts.length - 2] : 'Ostatné', name: parts[parts.length - 1], size, mtime };
};
const entry = (path, ids, size = 100, mtime = 1000) => ({ v: INDEX_VERSION, ...file(path, size, mtime), ids });

test('prázdny súpis: načíta sa všetko', () => {
  const files = [file('JKS/1.xml'), file('JKS/2.xml')];
  const plan = planIndexUpdate([], files);
  assert.deepEqual(plan.read, ['JKS/1.xml', 'JKS/2.xml']);
  assert.deepEqual(plan.added, ['JKS/1.xml', 'JKS/2.xml']);
  const update = applyIndexUpdate(plan, files, new Map([['JKS/1.xml', ['JKS/1.xml']], ['JKS/2.xml', ['JKS/2.xml']]]));
  assert.equal(update.entries.length, 2);
  assert.deepEqual(update.deleteIds, []);
});

test('nezmenené súbory sa nečítajú', () => {
  const index = [entry('JKS/1.xml', ['JKS/1.xml']), entry('JKS/2.xml', ['JKS/2.xml'])];
  const plan = planIndexUpdate(index, [file('JKS/1.xml'), file('JKS/2.xml')]);
  assert.deepEqual(plan.read, []);
  assert.equal(plan.unchanged.length, 2);
});

test('zmena veľkosti alebo času znamená nové načítanie', () => {
  const index = [entry('JKS/1.xml', ['JKS/1.xml']), entry('JKS/2.xml', ['JKS/2.xml'])];
  const plan = planIndexUpdate(index, [file('JKS/1.xml', 101), file('JKS/2.xml', 100, 2000)]);
  assert.deepEqual(plan.read, ['JKS/1.xml', 'JKS/2.xml']);
  assert.equal(plan.changed.length, 2);
});

test('neznámy čas zmeny alebo veľkosť: súbor sa radšej načíta', () => {
  const index = [entry('A/1.xml', ['A/1.xml'], -1, -1)];
  const plan = planIndexUpdate(index, [file('A/1.xml', -1, -1)]);
  assert.deepEqual(plan.read, ['A/1.xml']);
});

test('úplné načítanie ignoruje súpis', () => {
  const index = [entry('JKS/1.xml', ['JKS/1.xml'])];
  const plan = planIndexUpdate(index, [file('JKS/1.xml')], { full: true });
  assert.deepEqual(plan.read, ['JKS/1.xml']);
});

test('iná verzia súpisu: načíta sa všetko', () => {
  const index = [{ ...entry('JKS/1.xml', ['JKS/1.xml']), v: INDEX_VERSION - 1 }];
  assert.deepEqual(planIndexUpdate(index, [file('JKS/1.xml')]).read, ['JKS/1.xml']);
});

test('pieseň chýba v knižnici: súbor sa načíta znova', () => {
  const index = [entry('JKS/1.xml', ['JKS/1.xml']), entry('JKS/2.xml', ['JKS/2.xml'])];
  const plan = planIndexUpdate(index, [file('JKS/1.xml'), file('JKS/2.xml')], { knownIds: new Set(['JKS/1.xml']) });
  assert.deepEqual(plan.read, ['JKS/2.xml']);
});

test('zmazaný súbor: jeho piesne sa odoberú', () => {
  const index = [entry('JKS/1.xml', ['JKS/1.xml']), entry('Advent/viac.xml', ['Advent/viac.xml#1', 'Advent/viac.xml#2'])];
  const files = [file('JKS/1.xml')];
  const plan = planIndexUpdate(index, files);
  assert.equal(plan.removed.length, 1);
  const update = applyIndexUpdate(plan, files, new Map());
  assert.deepEqual(update.deleteIds.sort(), ['Advent/viac.xml#1', 'Advent/viac.xml#2']);
  assert.deepEqual(update.entries.map((e) => e.path), ['JKS/1.xml']);
});

test('zmenený súbor s menej piesňami: chýbajúce sa odoberú', () => {
  const index = [entry('A/viac.xml', ['A/viac.xml#1', 'A/viac.xml#2'])];
  const files = [file('A/viac.xml', 50)];
  const plan = planIndexUpdate(index, files);
  const update = applyIndexUpdate(plan, files, new Map([['A/viac.xml', ['A/viac.xml']]]));
  assert.deepEqual(update.deleteIds.sort(), ['A/viac.xml#1', 'A/viac.xml#2']);
  assert.deepEqual(update.entries[0].ids, ['A/viac.xml']);
  assert.equal(update.entries[0].size, 50);
});

test('súbor, ktorý sa nepodarilo prečítať, nejde do súpisu a nič sa nemaže', () => {
  const index = [entry('A/1.xml', ['A/1.xml'])];
  const files = [file('A/1.xml', 200)];
  const plan = planIndexUpdate(index, files);
  const update = applyIndexUpdate(plan, files, new Map());
  assert.deepEqual(update.entries, []);
  assert.deepEqual(update.deleteIds, []);
});

test('pieseň z iného súboru s rovnakým identifikátorom sa nezmaže', () => {
  // Záloha nesie zbierku aj názov súboru, takže rôzne súbory môžu dať tú istú pieseň.
  const index = [entry('JKS/1.xml', ['JKS/1.xml']), entry('Zaloha/1.xml', ['JKS/1.xml'])];
  const files = [file('JKS/1.xml')];
  const plan = planIndexUpdate(index, files);
  const update = applyIndexUpdate(plan, files, new Map());
  assert.deepEqual(update.deleteIds, []);
});

test('nový podpriečinok = nové súbory na načítanie', () => {
  const index = [entry('JKS/1.xml', ['JKS/1.xml'])];
  const plan = planIndexUpdate(index, [file('JKS/1.xml'), file('Vianoce/tichá.xml')]);
  assert.deepEqual(plan.read, ['Vianoce/tichá.xml']);
  assert.deepEqual(plan.added, ['Vianoce/tichá.xml']);
});

test('presunutý súbor: stará pieseň sa nájde v novom podpriečinku', () => {
  const { moved, elsewhere } = matchMovedSongs(
    ['Zalmy/z1.xml', 'JKS/zmazana.xml', 'A/dvakrat.xml', 'X/viac.xml#2'],
    ['Žalmy/z1.xml', 'B/dvakrat.xml', 'C/dvakrat.xml', 'Y/viac.xml#2', 'JKS/ina.xml'],
  );
  assert.deepEqual([...moved], [['Zalmy/z1.xml', 'Žalmy/z1.xml'], ['X/viac.xml#2', 'Y/viac.xml#2']]);
  assert.deepEqual([...elsewhere].sort(), ['A/dvakrat.xml', 'X/viac.xml#2', 'Zalmy/z1.xml']);
});
