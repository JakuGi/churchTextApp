import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lookSettings, displayState } from '../js/bus.js';

const base = { header: 'both', showVerseLabel: true, verseNumberInline: false, folderLook: { JKS: { verseNumberInline: true, header: 'number' } } };

test('zbierka s vlastnými Údajmi ich prepíše, ostatné nechá', () => {
  const jks = lookSettings(base, { folder: 'JKS' });
  assert.equal(jks.verseNumberInline, true);
  assert.equal(jks.header, 'number');
  assert.equal(jks.showVerseLabel, true);
  assert.equal(lookSettings(base, { folder: 'Ukazkove' }), base);
  assert.equal(lookSettings(base, null), base);
});

test('displayState posiela Údaje podľa zbierky piesne', () => {
  const verse = { label: '1', type: 'verse', lines: ['a'] };
  assert.equal(displayState({ song: { folder: 'JKS', title: 'x' }, verse, settings: base }).verseNumberInline, true);
  assert.equal(displayState({ song: { folder: 'LS', title: 'x' }, verse, settings: base }).verseNumberInline, false);
});
