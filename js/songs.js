// Prevod XML súborov na dátový model piesne.
// Podporované formáty: vlastný (SK/EN), OpenSong, OpenLyrics / OpenLP.

import { parseXML, elements, firstElement, deepFirst, textOf, attr } from './xmlparse.js';

/** Odstráni diakritiku a zjednotí na malé písmená – pre vyhľadávanie. */
export function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

export const VERSE_TYPES = {
  verse: { label: 'Sloha', short: '' },
  chorus: { label: 'Refrén', short: 'R' },
  bridge: { label: 'Medzihra', short: 'B' },
  prechorus: { label: 'Pred refrénom', short: 'P' },
  ending: { label: 'Záver', short: 'Z' },
  intro: { label: 'Úvod', short: 'Ú' },
  other: { label: 'Časť', short: '*' },
};

const TYPE_ALIASES = {
  v: 'verse', verse: 'verse', sloha: 'verse', slocha: 'verse', strofa: 'verse',
  c: 'chorus', chorus: 'chorus', refren: 'chorus', ref: 'chorus', r: 'chorus',
  b: 'bridge', bridge: 'bridge', medzihra: 'bridge',
  p: 'prechorus', prechorus: 'prechorus', 'pre-chorus': 'prechorus',
  e: 'ending', ending: 'ending', zaver: 'ending', koniec: 'ending',
  i: 'intro', intro: 'intro', uvod: 'intro',
  o: 'other', other: 'other',
};

function verseType(raw) {
  const key = normalize(raw).replace(/\s+/g, '');
  return TYPE_ALIASES[key] || (key ? 'other' : 'verse');
}

/** Rozpozná číselník (JKS / LS / iný) a číslo piesne. */
export function parseNumber(raw, fallbackSystem) {
  const text = String(raw || '').trim();
  if (!text) return null;
  const match = /^([A-Za-zÀ-ž]{1,6})?\s*[.\-_ ]?\s*(\d{1,4})\s*([a-zA-Z])?$/.exec(text);
  if (!match) return null;
  const system = (match[1] || fallbackSystem || '').toUpperCase().replace(/[^A-ZÀ-Ž]/g, '');
  const number = String(parseInt(match[2], 10));
  return { system: system || '', number, suffix: (match[3] || '').toUpperCase() };
}

/** Skúsi vytiahnuť číslo z názvu súboru, napr. "JKS_342 - Nazov.xml" alebo "123.xml". */
export function numberFromFileName(fileName, fallbackSystem) {
  const base = String(fileName || '').replace(/\.[a-z0-9]+$/i, '');
  const match = /^\s*(JKS|LS)?[\s._-]*(\d{1,4})(?![\d])/i.exec(base);
  if (!match) return null;
  return {
    system: (match[1] || fallbackSystem || '').toUpperCase(),
    number: String(parseInt(match[2], 10)),
    suffix: '',
  };
}

function cleanLines(block) {
  return String(block || '')
    .replace(/\r\n?/g, '\n')
    .replace(/\{\/?[^}\n]{0,40}\}/g, '') // formátovacie značky OpenLyrics {y}{/y}
    .split('\n')
    .map((line) => line.replace(/\s+$/g, '').replace(/^\s{1,2}(?=\S)/, ''))
    .filter((line, index, all) => !(line.trim() === '' && (index === 0 || index === all.length - 1)));
}

/** Začiatok slohy, ku ktorej patrí časť `index` (pokračovania sa preskočia). */
export function verseHead(verses, index) {
  let head = index;
  while (head > 0 && verses[head].continued) head -= 1;
  return head;
}

/**
 * Označenie pre organistu: „7“, pokračovania tej istej slohy „7b“, „7c“ (a0.2.24).
 * Na obrazovku toto označenie nejde – pokračovanie je tam bez čísla.
 * @param {string} [headTag] označenie začiatku slohy, predvolene jej `label`
 */
export function verseTag(verses, index, headTag) {
  const head = verseHead(verses, index);
  const base = headTag === undefined
    ? (verses[head].type === 'chorus' ? 'R' : verses[head].label) : headTag;
  return index === head ? base : `${base}${String.fromCharCode(97 + Math.min(index - head, 25))}`;
}

function makeVerse(type, label, block) {
  const lines = cleanLines(block).filter((line) => line.trim() !== '' || true);
  while (lines.length && lines[0].trim() === '') lines.shift();
  while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
  return { type, label: String(label || ''), lines };
}

function labelFor(type, label, verseCounter) {
  if (label) return label;
  if (type === 'verse') return String(verseCounter);
  return VERSE_TYPES[type] ? VERSE_TYPES[type].short : '*';
}

// ---------------------------------------------------------------- formáty ---

function parseOwnFormat(root) {
  const title = textOf(firstElement(root, 'nazov', 'názov', 'title', 'meno')).trim();
  const numberNode = firstElement(root, 'cislo', 'číslo', 'number');
  const numberText = numberNode ? textOf(numberNode).trim() : attr(root, 'cislo', 'číslo', 'number');
  const systemHint = attr(numberNode || root, 'typ', 'type', 'system', 'spevnik', 'spevník')
    || attr(root, 'typ', 'type', 'system', 'spevnik', 'spevník');
  const author = textOf(firstElement(root, 'autor', 'author', 'text')).trim();
  const melody = textOf(firstElement(root, 'melodia', 'melódia', 'melody', 'hudba')).trim();

  const container = firstElement(root, 'slohy', 'verses', 'text', 'lyrics') || root;
  const verses = [];
  let counter = 0;
  for (const node of elements(container)) {
    const name = node.localName;
    if (!['sloha', 'slocha', 'strofa', 'verse', 'refren', 'refrén', 'chorus', 'bridge', 'medzihra', 'zaver', 'záver', 'ending', 'cast', 'časť', 'part'].includes(name)) continue;
    let type = verseType(attr(node, 'typ', 'type') || name);
    if (['refren', 'refrén', 'chorus'].includes(name)) type = 'chorus';
    if (['bridge', 'medzihra'].includes(name)) type = 'bridge';
    if (['zaver', 'záver', 'ending'].includes(name)) type = 'ending';
    // Pokračovanie predchádzajúcej slohy na ďalšej obrazovke – bez čísla (a0.2.24).
    const previous = verses[verses.length - 1];
    const continued = !!previous && ['ano', 'yes', 'true', '1'].includes(normalize(attr(node, 'pokracovanie')));
    if (continued) type = previous.type;
    else if (type === 'verse') counter += 1;

    const lineNodes = elements(node).filter((child) => ['riadok', 'line', 'l'].includes(child.localName));
    const block = lineNodes.length
      ? lineNodes.map((line) => textOf(line)).join('\n')
      : textOf(node);
    if (continued) {
      verses.push({ ...makeVerse(type, '', block), continued: true });
      continue;
    }
    const label = labelFor(type, attr(node, 'cislo', 'číslo', 'label', 'n', 'number'), counter);
    verses.push(makeVerse(type, label, block));
  }
  return { title, numberText, systemHint, author, melody, verses };
}

function parseOpenSong(root) {
  const title = textOf(firstElement(root, 'title')).trim();
  const author = textOf(firstElement(root, 'author')).trim();
  const numberText = textOf(firstElement(root, 'hymn_number', 'number')).trim();
  const lyrics = textOf(firstElement(root, 'lyrics'));
  const verses = [];
  let current = null;
  let counter = 0;

  const flush = () => {
    if (current && current.block.join('\n').trim() !== '') {
      verses.push(makeVerse(current.type, current.label, current.block.join('\n')));
    }
    current = null;
  };

  for (const rawLine of String(lyrics).replace(/\r\n?/g, '\n').split('\n')) {
    const line = rawLine.replace(/\s+$/, '');
    const marker = /^\s*\[([^\]]+)\]\s*$/.exec(line);
    if (marker) {
      flush();
      const token = marker[1].trim();
      const parsed = /^([A-Za-z]*)\s*(\d*)/.exec(token);
      const type = verseType(parsed[1] || 'v');
      if (type === 'verse') counter += 1;
      current = { type, label: labelFor(type, parsed[2] || '', counter), block: [] };
      continue;
    }
    if (/^\s*[;.]/.test(line)) continue; // komentár alebo akordy
    if (!current) {
      counter += 1;
      current = { type: 'verse', label: String(counter), block: [] };
    }
    current.block.push(line.replace(/^\s?\d?\s?/, (prefix) => (/^\s\d\s$/.test(prefix) ? '' : prefix.trimStart())));
  }
  flush();
  return { title, numberText, systemHint: '', author, melody: '', verses };
}

function parseOpenLyrics(root) {
  const properties = firstElement(root, 'properties');
  const titleNode = properties ? deepFirst(properties, 'title') : firstElement(root, 'title');
  const title = textOf(titleNode).trim();
  const author = properties ? textOf(deepFirst(properties, 'author')).trim() : textOf(firstElement(root, 'author')).trim();
  const numberText = properties ? textOf(deepFirst(properties, 'songnumber', 'number')).trim() : '';
  const lyrics = firstElement(root, 'lyrics');
  const verses = [];
  let counter = 0;

  for (const verse of elements(lyrics, 'verse')) {
    const rawType = attr(verse, 'type') || attr(verse, 'name').replace(/\d+$/, '');
    const type = verseType(rawType || 'v');
    if (type === 'verse') counter += 1;
    const lineNodes = elements(verse, 'lines');
    const block = lineNodes.length
      ? lineNodes.map((lines) => textOf(lines)).join('\n')
      : textOf(verse);
    const label = labelFor(type, attr(verse, 'label') || (attr(verse, 'name').match(/\d+/) || [''])[0], counter);
    verses.push(makeVerse(type, label, block));
  }
  return { title, numberText, systemHint: '', author, melody: '', verses };
}

function detect(root) {
  if (firstElement(root, 'lyrics')) {
    const lyrics = firstElement(root, 'lyrics');
    if (elements(lyrics, 'verse').length) return parseOpenLyrics;
    if (firstElement(root, 'nazov', 'názov', 'slohy')) return parseOwnFormat;
    return parseOpenSong;
  }
  if (firstElement(root, 'slohy', 'verses')) return parseOwnFormat;
  return parseOwnFormat;
}

function buildSong(root, context) {
  const parser = detect(root);
  const data = parser(root);

  const fromXml = parseNumber(data.numberText, data.systemHint || context.folderSystem);
  // Číslo z názvu súboru („342-Nazov.xml“) len v zbierke s číslovaním (a0.2.22) –
  // inde je číslo na začiatku názvu súčasť názvu, nie číslo piesne.
  const fromFile = context.folderSystem ? numberFromFileName(context.fileName, context.folderSystem) : null;
  const numberInfo = fromXml || fromFile;

  let title = data.title;
  if (!title) {
    title = String(context.fileName || '')
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(fromFile ? /^\s*(JKS|LS)?[\s._-]*\d{1,4}[\s._-]*/i : /^(?!)/, '')
      .replace(/[_]+/g, ' ')
      .trim() || 'Bez názvu';
  }

  const verses = data.verses.filter((verse) => verse.lines.join('').trim() !== '');
  const number = numberInfo ? numberInfo.number + numberInfo.suffix : '';
  const system = numberInfo && numberInfo.system ? numberInfo.system : (context.folderSystem || '');

  // Zbierku určuje výlučne podpriečinok, v ktorom súbor leží (a0.2.0) –
  // presunutím súboru do iného priečinka sa presunie aj pieseň. Značky
  // <zbierka> a <subor> sa berú len pri obnove zo zálohy celej knižnice
  // (context.restore), kde je všetko v jednom súbore.
  const tag = (...names) => (context.restore ? textOf(firstElement(root, ...names)).trim() : '');
  const folder = tag('zbierka', 'folder') || context.folder || 'Ostatné';
  const fileName = tag('subor', 'file') || context.fileName || '';

  return {
    id: `${folder}/${fileName}`,
    folder,
    fileName,
    title,
    author: data.author || '',
    melody: data.melody || '',
    number,
    system,
    numberKey: number ? `${system}${parseInt(number, 10)}` : '',
    searchKey: normalize(`${title} ${data.author || ''}`),
    verses: verses.map((verse, index) => ({ ...verse, index })),
    importedAt: context.importedAt || Date.now(),
  };
}

/**
 * Rozparsuje obsah XML súboru. Súbor môže obsahovať jednu alebo viac piesní.
 * @returns {Array} zoznam piesní
 */
export function parseSongFile(xmlText, context = {}) {
  const doc = parseXML(xmlText);
  const roots = elements(doc);
  const base = {
    folder: context.folder || 'Ostatné',
    fileName: context.fileName || '',
    folderSystem: (context.folderSystem || '').toUpperCase(),
    importedAt: context.importedAt || Date.now(),
    restore: false,
  };

  const songNodes = [];
  for (const root of roots) {
    const name = root.localName;
    if (['piesne', 'songs', 'zbierka', 'spevnik', 'spevník'].includes(name)) {
      songNodes.push(...elements(root).filter((node) => ['piesen', 'pieseň', 'song'].includes(node.localName)));
    } else {
      songNodes.push(root);
    }
  }
  // Záloha celej knižnice = súbor so zoznamom piesní (<piesne>); len v nej
  // platí zbierka zapísaná v piesni (viď buildSong).
  base.restore = !!context.restore && roots.some((root) => ['piesne', 'songs'].includes(root.localName));

  // Poradie sa počíta ešte pred zahodením piesní bez slôh, aby zostali
  // rovnaké identifikátory ako pri pôvodnom načítaní.
  const songs = songNodes.map((node) => buildSong(node, base));

  // Identifikátor je „zbierka/súbor“, pri viacerých piesňach v jednom súbore
  // s poradovým číslom. Vďaka tomu majú piesne obnovené zo zálohy tie isté
  // identifikátory ako predtým a uložené sety zostanú funkčné.
  const counts = new Map();
  for (const song of songs) {
    const key = `${song.folder}/${song.fileName}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const seen = new Map();
  for (const song of songs) {
    const key = `${song.folder}/${song.fileName}`;
    const order = (seen.get(key) || 0) + 1;
    seen.set(key, order);
    song.id = counts.get(key) > 1 ? `${key}#${order}` : key;
  }
  return songs.filter((song) => song.verses.length > 0);
}

/** Zoradenie piesní: najprv podľa čísla (ak je), potom podľa názvu. */
export function compareSongs(a, b) {
  const an = a.number ? parseInt(a.number, 10) : Number.POSITIVE_INFINITY;
  const bn = b.number ? parseInt(b.number, 10) : Number.POSITIVE_INFINITY;
  if (an !== bn) return an - bn;
  return a.searchKey.localeCompare(b.searchKey, 'sk');
}

/** Vyhľadávanie podľa názvu alebo podľa čísla (napr. "342", "JKS 342", "ls45"). */
export function searchSongs(songs, query) {
  const raw = String(query || '').trim();
  if (!raw) return songs.slice().sort(compareSongs);

  const asNumber = parseNumber(raw);
  const needle = normalize(raw);
  const scored = [];

  for (const song of songs) {
    let score = 0;
    if (asNumber) {
      const sameSystem = !asNumber.system || asNumber.system === song.system;
      if (sameSystem && song.number && parseInt(song.number, 10) === parseInt(asNumber.number, 10)) score = 1000;
      else if (sameSystem && song.number && song.number.startsWith(asNumber.number)) score = 500;
    }
    if (!score && needle) {
      const index = song.searchKey.indexOf(needle);
      if (index === 0) score = 300;
      else if (index > 0) score = 200;
      else if (needle.split(/\s+/).every((word) => song.searchKey.includes(word))) score = 100;
    }
    if (score) scored.push({ song, score });
  }

  return scored
    .sort((a, b) => (b.score - a.score) || compareSongs(a.song, b.song))
    .map((entry) => entry.song);
}

// ------------------------------------------------- vytváranie a úprava piesní

/** Z názvu spraví bezpečný názov súboru (bez diakritiky a medzier). */
export function slugify(value) {
  const base = normalize(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return base || 'piesen';
}

/** Popisok tlačidla podľa typu a poradia – „1“, „2“, „R“… */
function autoLabel(type, verseCounter, typeCounter) {
  if (type === 'verse') return String(verseCounter);
  const short = VERSE_TYPES[type] ? VERSE_TYPES[type].short : '*';
  return typeCounter > 1 ? `${short}${typeCounter}` : short;
}

/**
 * Poskladá pieseň z údajov editora do rovnakého tvaru, aký vracia parseSongFile.
 * @param {{title, folder, system, number, author, melody, verses}} input
 * @param {{id?:string, fileName?:string, importedAt?:number}} options
 */
export function composeSong(input, options = {}) {
  const title = String(input.title || '').trim();
  const folder = String(input.folder || '').trim() || 'Vlastné';
  const system = String(input.system || '').trim().toUpperCase();
  const numberRaw = String(input.number || '').trim();
  const number = numberRaw ? String(parseInt(numberRaw, 10)) : '';

  const counters = {};
  let verseCounter = 0;
  const verses = [];
  let headless = true; // pokračovanie nemá k čomu patriť – dostane číslo samo
  for (const item of input.verses || []) {
    const lines = (Array.isArray(item.lines) ? item.lines : String(item.text || '').split('\n'))
      .map((line) => line.replace(/\s+$/, ''));
    while (lines.length && lines[0].trim() === '') lines.shift();
    while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
    if (!lines.length) {
      if (!item.continued) headless = true;
      continue;
    }
    if (item.continued && !headless) {
      verses.push({
        type: verses[verses.length - 1].type, label: '', lines, index: verses.length, continued: true,
      });
      continue;
    }
    headless = false;

    const type = VERSE_TYPES[item.type] ? item.type : 'verse';
    counters[type] = (counters[type] || 0) + 1;
    if (type === 'verse') verseCounter += 1;
    verses.push({
      type,
      label: String(item.label || '').trim() || autoLabel(type, verseCounter, counters[type]),
      lines,
      index: verses.length,
    });
  }

  const fileName = options.fileName || `${number ? `${number}-` : ''}${slugify(title)}.xml`;
  return {
    id: options.id || `${folder}/${fileName}`,
    folder,
    fileName,
    title: title || 'Bez názvu',
    author: String(input.author || '').trim(),
    melody: String(input.melody || '').trim(),
    number,
    system: number ? system : '',
    numberKey: number ? `${number ? system : ''}${parseInt(number, 10)}` : '',
    searchKey: normalize(`${title} ${input.author || ''}`),
    verses,
    importedAt: options.importedAt || Date.now(),
    updatedAt: Date.now(),
    source: 'editor',
  };
}

const CHORUS_MARKER = /^\s*(ref(?:rén|ren)?|r)\s*[:.)-]\s*/i;
const CONTINUED_MARKER = /^\s*\+\s*/;
const VERSE_MARKER = /^\s*(\d{1,2})\s*[.):-]\s+/;

/**
 * Rozdelí naraz vložený text piesne na slohy.
 * Oddeľovač je prázdny riadok; „R:“ na začiatku bloku označí refrén,
 * „1.“ alebo „2)“ číslo slohy, „+“ pokračovanie predchádzajúcej slohy bez čísla.
 */
export function splitPastedText(text) {
  const blocks = String(text || '')
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n+/)
    .map((block) => block.split('\n').map((line) => line.replace(/\s+$/, '')))
    .filter((lines) => lines.join('').trim() !== '');

  return blocks.map((lines) => {
    const first = lines[0] || '';
    if (CONTINUED_MARKER.test(first)) {
      const rest = first.replace(CONTINUED_MARKER, '');
      return { type: 'verse', label: '', continued: true, lines: (rest.trim() ? [rest] : []).concat(lines.slice(1)) };
    }
    if (CHORUS_MARKER.test(first)) {
      const rest = first.replace(CHORUS_MARKER, '');
      return { type: 'chorus', label: '', lines: (rest.trim() ? [rest] : []).concat(lines.slice(1)) };
    }
    const match = VERSE_MARKER.exec(first);
    if (match) {
      const rest = first.replace(VERSE_MARKER, '');
      return { type: 'verse', label: match[1], lines: (rest.trim() ? [rest] : []).concat(lines.slice(1)) };
    }
    return { type: 'verse', label: '', lines };
  }).filter((verse) => verse.lines.join('').trim() !== '');
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const XML_TAGS = { verse: 'sloha', chorus: 'refren', bridge: 'medzihra', ending: 'zaver' };

/** Prevedie pieseň späť do XML – na zálohu alebo prenos do iného zariadenia. */
export function songToXml(song) {
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<piesen>'];
  lines.push(`  <nazov>${escapeXml(song.title)}</nazov>`);
  // Zbierka a pôvodný názov súboru sú v zálohe dôležité: po obnove sa piesne
  // vrátia do tých istých zbierok, z ktorých boli.
  if (song.folder) lines.push(`  <zbierka>${escapeXml(song.folder)}</zbierka>`);
  if (song.fileName) lines.push(`  <subor>${escapeXml(song.fileName)}</subor>`);
  if (song.number) {
    lines.push(`  <cislo${song.system ? ` typ="${escapeXml(song.system)}"` : ''}>${escapeXml(song.number)}</cislo>`);
  }
  if (song.author) lines.push(`  <autor>${escapeXml(song.author)}</autor>`);
  if (song.melody) lines.push(`  <melodia>${escapeXml(song.melody)}</melodia>`);
  lines.push('  <slohy>');
  for (const verse of song.verses) {
    const tag = XML_TAGS[verse.type] || 'sloha';
    const attr = verse.continued ? ' pokracovanie="ano"' : tag === 'sloha' && verse.label ? ` cislo="${escapeXml(verse.label)}"` : '';
    lines.push(`    <${tag}${attr}>${escapeXml(verse.lines.join('\n'))}</${tag}>`);
  }
  lines.push('  </slohy>', '</piesen>', '');
  return lines.join('\n');
}
