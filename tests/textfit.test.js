import test from 'node:test';
import assert from 'node:assert/strict';
import { bestLayout, tokenize } from '../js/textfit.js';

// Jednoduché „písmo“: každý znak má šírku 50 px pri veľkosti 100 px.
const measure = (text) => text.length * 50;

test('tokenize označí konce riadkov a interpunkciu', () => {
  const words = tokenize(['Ráno svitá, Pane', 'vďaka']);
  assert.deepEqual(words.map((w) => w.text), ['Ráno', 'svitá,', 'Pane', 'vďaka']);
  assert.equal(words[2].lineEnd, true);
  assert.equal(words[2].breakCost, 0);
  assert.ok(words[1].breakCost > 0 && words[1].breakCost < words[0].breakCost);
});

test('krátke riadky na širokej ploche spojí, aby bolo písmo väčšie', () => {
  const lines = ['aaaa bbbb', 'cccc dddd', 'eeee ffff', 'gggg hhhh'];
  // Plocha 16:9; pri 4 riadkoch by výška obmedzila písmo na 1080/(4*1.25)=216.
  const result = bestLayout(lines, { measure, width: 1920, height: 1080, lineHeight: 1.25, cap: 1000 });
  assert.ok(result.lines.length < 4, `čakal som menej riadkov, je ${result.lines.length}`);
  assert.ok(result.fontSize > 216);
  // Žiadne slovo sa nestratí ani nezdvojí.
  assert.equal(result.lines.join(' '), lines.join(' '));
});

test('dlhý riadok rozdelí a písmo je väčšie ako pri zachovaní riadkov', () => {
  const lines = ['slovo '.repeat(12).trim(), 'krátky'];
  const result = bestLayout(lines, { measure, width: 1920, height: 1080, lineHeight: 1.25, cap: 1000 });
  const keepFont = (1920 * 100) / measure(lines[0] + '');   // ak by dlhý riadok zostal celý
  assert.ok(result.fontSize > keepFont);
  assert.ok(result.lines.length >= 3);
});

test('rešpektuje strop veľkosti písma', () => {
  const result = bestLayout(['Amen'], { measure, width: 1920, height: 1080, lineHeight: 1.25, cap: 300 });
  assert.equal(result.fontSize, 300);
  assert.deepEqual(result.lines, ['Amen']);
});

test('pri rovnakej veľkosti uprednostní pôvodné riadky', () => {
  // Strop je tak nízko, že rovnako veľké písmo dá viac rozložení.
  const lines = ['jeden dva', 'tri štyri'];
  const result = bestLayout(lines, { measure, width: 1920, height: 1080, lineHeight: 1.25, cap: 100 });
  assert.deepEqual(result.lines, lines);
});

test('prázdna sloha vráti null', () => {
  assert.equal(bestLayout([], { measure, width: 100, height: 100, cap: 10 }), null);
});

test('dlhší riadok nezmenšuje písmo – slovo prejde do ďalšieho riadku', () => {
  // Druhý riadok je oveľa dlhší; pôvodné riadky by písmo zbytočne zmenšili.
  const lines = ['aaa bbb', 'ccc ddd eee fff ggg hhh', 'iii jjj'];
  const result = bestLayout(lines, { measure, width: 1000, height: 1080, lineHeight: 1.25, cap: 1000 });
  const keep = (1000 * 100) / measure(lines[1]);
  assert.ok(result.fontSize > keep * 1.2, `${result.fontSize} vs ${keep}`);
  assert.equal(result.lines.join(' '), lines.join(' '));
});

test('keď zmena riadkov nepomôže, zostanú pôvodné riadky', () => {
  // Výška obmedzuje písmo pri každom rozložení s 3 riadkami rovnako – a menej
  // riadkov by bolo príliš širokých.
  const lines = ['aaaa bbbb cccc', 'dddd eeee ffff', 'gggg hhhh iiii'];
  const result = bestLayout(lines, { measure, width: 700, height: 600, lineHeight: 1.25, cap: 1000 });
  assert.deepEqual(result.lines, lines);
});
