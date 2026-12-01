// Rozloženie slohy na čo najväčšie písmo („Najväčší text“).
//
// Pôvodné rozloženie berie riadky zo súboru a hľadá najväčšie písmo, pri
// ktorom sa zmestia (dlhé riadky prípadne zalomí). Toto rozloženie riadky
// skladá nanovo v dvoch krokoch:
//
// 1. Veľkosť. Slohu rozdelí na slová a pre každý možný počet riadkov k nájde
//    rozdelenie s najkratším najdlhším riadkom (dynamické programovanie).
//    Písmo pre k riadkov je najmenšie z troch obmedzení – výška (k riadkov
//    × riadkovanie), šírka (najdlhší riadok) a strop z nastavení (fontMax).
//    Najväčšie z nich je cieľová veľkosť. Tu sa na logiku textu neprihliada:
//    ak presun slova na ďalší riadok (alebo spojenie riadkov) písmo zväčší,
//    urobí sa.
//
// 2. Logika. Pri cieľovej veľkosti (s toleranciou TOLERANCE) sa spomedzi
//    všetkých rozložení, ktoré sa zmestia, vyberie to najlogickejšie:
//    zlom na konci pôvodného riadku nestojí nič, za interpunkciou málo,
//    uprostred vety najviac a spojenie dvoch pôvodných riadkov trochu.
//    Keď teda zmena riadkovania nepomôže, zostanú pôvodné riadky.
//
// Prázdny riadok v slohe (od a0.1.37) je pevný predel: riadok cezeň nejde a
// prázdny riadok zostane aj vo výsledku (zaberá výšku jedného riadku).
//
// Modul nemá závislosti na DOM – šírky slov dodá volajúci (measure), takže
// sa dá testovať aj v Node.

/** O koľko menšie písmo ešte berieme ako „rovnako veľké“ (kvôli logickým zlomom). */
export const TOLERANCE = 0.015;
/** Ceny pri výbere logického rozloženia (krok 2). */
export const COST = {
  lineEnd: 0,    // zlom na konci pôvodného riadku
  punct: 1,      // zlom za interpunkciou
  plain: 3,      // zlom uprostred vety
  merge: 0.5,    // pôvodný koniec riadku, kde sa nezlomí (riadky sa spoja)
};
/** Ďalej ako po toľko riadkov sa nehľadá (ochrana pred veľmi dlhým textom). */
const MAX_LINES = 40;

/**
 * Slová slohy so značkou, či za nimi končí pôvodný riadok / je interpunkcia.
 * @param {string[]} lines riadky slohy zo súboru
 */
export function tokenize(lines) {
  const words = [];
  lines.forEach((line) => {
    const parts = String(line || '').split(/\s+/).filter(Boolean);
    // Prázdny riadok: za posledným slovom pred ním je pevný predel.
    if (!parts.length) {
      if (words.length) words[words.length - 1].blankAfter += 1;
      return;
    }
    parts.forEach((text, index) => {
      const lineEnd = index === parts.length - 1;
      words.push({
        text,
        lineEnd,
        blankAfter: 0,
        breakCost: lineEnd ? COST.lineEnd : (/[,.;:!?…–—)]$/.test(text) ? COST.punct : COST.plain),
      });
    });
  });
  // Prázdne riadky na konci slohy sa nepočítajú.
  if (words.length) words[words.length - 1].blankAfter = 0;
  return words;
}

/**
 * Najlepšie rozloženie.
 * @param {string[]} lines riadky slohy
 * @param {object} opts
 * @param {(text: string) => number} opts.measure šírka textu pri písme `opts.ref` px
 * @param {number} opts.width šírka plochy (px)
 * @param {number} opts.height výška plochy (px)
 * @param {number} opts.lineHeight riadkovanie (násobok veľkosti písma)
 * @param {number} opts.cap najväčšie povolené písmo (px)
 * @param {number} [opts.ref=100] veľkosť písma, pri ktorej measure meria
 * @returns {{ lines: string[], fontSize: number } | null}
 */
export function bestLayout(lines, opts) {
  const words = tokenize(lines);
  const n = words.length;
  if (!n || !(opts.width > 0) || !(opts.height > 0)) return null;
  const ref = opts.ref || 100;
  const lineHeight = opts.lineHeight || 1.25;
  const cap = Math.max(1, opts.cap || Infinity);
  const space = opts.measure(' ') || ref * 0.25;
  const widths = words.map((word) => opts.measure(word.text));
  const maxK = Math.min(n, MAX_LINES);

  const prefix = [0];
  widths.forEach((w, i) => { prefix[i + 1] = prefix[i] + w; });
  // Pevné predely (prázdne riadky): hard[i] = počet predelov za slovami 0..i-1.
  const hard = [0];
  words.forEach((word, i) => { hard[i + 1] = hard[i] + (word.blankAfter ? 1 : 0); });
  const blanks = words.reduce((sum, word) => sum + word.blankAfter, 0);
  /** Šírka riadku zo slov from..to-1 pri písme ref (cez pevný predel nejde). */
  const lineWidth = (from, to) => (hard[to - 1] - hard[from] > 0
    ? Infinity
    : prefix[to] - prefix[from] + space * (to - from - 1));
  const heightFont = (k) => opts.height / ((k + blanks) * lineHeight);
  const widthFont = (w) => (opts.width * ref) / w;

  // ---- 1. krok: najväčšie dosiahnuteľné písmo -------------------------------
  let target = 0;
  let prev = new Array(n + 1).fill(Infinity);
  prev[0] = 0;
  for (let k = 1; k <= maxK; k += 1) {
    if (heightFont(k) <= target) break;            // ďalší riadok už len zmenšuje
    const cur = new Array(n + 1).fill(Infinity);
    for (let i = k; i <= n; i += 1) {
      for (let m = k - 1; m < i; m += 1) {
        if (prev[m] === Infinity) continue;
        const value = Math.max(prev[m], lineWidth(m, i));
        if (value < cur[i]) cur[i] = value;
      }
    }
    prev = cur;
    if (cur[n] < Infinity) target = Math.max(target, Math.min(cap, heightFont(k), widthFont(cur[n])));
  }
  if (!target) return null;

  // ---- 2. krok: najlogickejšie rozloženie pri tejto veľkosti -----------------
  const goal = target * (1 - TOLERANCE);
  const limit = (opts.width * ref) / goal;          // najdlhší povolený riadok
  // Cena zlomu za slovom i (posledné slovo nie je zlom) a cena spojenia.
  const breakCost = (i) => words[i].breakCost;
  const keepCost = (from, to) => {
    let cost = 0;
    for (let i = from; i < to - 1; i += 1) if (words[i].lineEnd) cost += COST.merge;
    return cost;
  };

  let winner = null;
  let costPrev = new Array(n + 1).fill(Infinity);
  costPrev[0] = 0;
  const froms = [];
  for (let k = 1; k <= maxK && heightFont(k) >= goal; k += 1) {
    const cur = new Array(n + 1).fill(Infinity);
    const from = new Array(n + 1).fill(-1);
    for (let i = k; i <= n; i += 1) {
      for (let m = i - 1; m >= k - 1; m -= 1) {
        if (lineWidth(m, i) > limit) break;          // dlhší riadok sa nezmestí
        if (costPrev[m] === Infinity) continue;
        const value = costPrev[m] + keepCost(m, i) + (i < n ? breakCost(i - 1) : 0);
        if (value < cur[i]) {
          cur[i] = value;
          from[i] = m;
        }
      }
    }
    froms.push(from);
    costPrev = cur;
    if (cur[n] === Infinity) continue;
    const breaks = [];
    let i = n;
    for (let line = k - 1; line >= 0; line -= 1) {
      const start = froms[line][i];
      breaks.unshift([start, i]);
      i = start;
    }
    const realMax = Math.max(...breaks.map(([a, b]) => lineWidth(a, b)));
    const font = Math.min(cap, heightFont(k), widthFont(realMax));
    if (!winner || cur[n] < winner.cost - 1e-9
      || (Math.abs(cur[n] - winner.cost) < 1e-9 && font > winner.font)) {
      winner = { breaks, font, cost: cur[n] };
    }
  }
  if (!winner) return null;
  const out = [];
  for (const [a, b] of winner.breaks) {
    out.push(words.slice(a, b).map((word) => word.text).join(' '));
    for (let j = 0; j < words[b - 1].blankAfter; j += 1) out.push('');
  }
  return { fontSize: Math.floor(winner.font), lines: out };
}
