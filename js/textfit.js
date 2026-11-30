// Rozloženie slohy na čo najväčšie písmo („Najväčší text“).
//
// Pôvodné rozloženie berie riadky zo súboru a hľadá najväčšie písmo, pri
// ktorom sa zmestia (dlhé riadky prípadne zalomí). Toto rozloženie riadky
// skladá nanovo: slohu rozdelí na slová a pre každý možný počet riadkov k
// nájde rozdelenie s najkratším najdlhším riadkom (dynamické programovanie).
// Písmo pre k riadkov je potom najmenšie z troch obmedzení:
//
//   • výška:  k riadkov × riadkovanie sa musí zmestiť na výšku plochy,
//   • šírka:  najdlhší riadok sa musí zmestiť na šírku plochy,
//   • strop:  najväčšie písmo z nastavení (fontMax).
//
// Vyhrá k s najväčším písmom. Aby sa text dobre čítal, zlom mimo konca
// pôvodného riadku „stojí“ kúsok veľkosti (riadok sa pri výbere počíta
// o trochu dlhší): za interpunkciou málo, uprostred vety viac. Keď dve
// rozloženia vyjdú takmer rovnako veľké, vyhrá to, ktoré sa viac drží
// pôvodných riadkov.
//
// Modul nemá závislosti na DOM – šírky slov dodá volajúci (measure), takže
// sa dá testovať aj v Node.

/** Koľko veľkosti „stojí“ zlom za interpunkciou (nie na konci riadku zo súboru). */
export const PUNCT_BREAK_COST = 0.03;
/** Koľko veľkosti „stojí“ zlom uprostred vety. */
export const PLAIN_BREAK_COST = 0.08;
/** Rozdiel vo veľkosti, ktorý sa ešte považuje za rovnaký (1 %). */
const TIE = 0.01;
/** Ďalej ako po toľko riadkov sa nehľadá (ochrana pred veľmi dlhým textom). */
const MAX_LINES = 40;

/**
 * Slová slohy so značkou, aký zlom je za nimi prirodzený.
 * @param {string[]} lines riadky slohy zo súboru
 */
export function tokenize(lines) {
  const words = [];
  lines.forEach((line) => {
    const parts = String(line || '').split(/\s+/).filter(Boolean);
    parts.forEach((text, index) => {
      const lineEnd = index === parts.length - 1;
      words.push({
        text,
        lineEnd,
        cost: lineEnd ? 0 : (/[,.;:!?…–—)]$/.test(text) ? PUNCT_BREAK_COST : PLAIN_BREAK_COST),
      });
    });
  });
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

  // prefix[i] = súčet šírok slov 0..i-1 (bez medzier)
  const prefix = [0];
  widths.forEach((w, i) => { prefix[i + 1] = prefix[i] + w; });
  const lineWidth = (from, to) => prefix[to] - prefix[from] + space * (to - from - 1);
  // „Efektívna“ šírka riadku from..to-1: zlom za posledným slovom môže stáť niečo.
  const effWidth = (from, to) => lineWidth(from, to) * (1 + (to === n ? 0 : words[to - 1].cost));

  // best[i] pre aktuálne k: najmenšia najväčšia efektívna šírka pre prvých i slov
  let prev = new Array(n + 1).fill(Infinity);
  prev[0] = 0;
  const choices = [];
  let winner = null;

  for (let k = 1; k <= Math.min(n, MAX_LINES); k += 1) {
    const heightFont = opts.height / (k * lineHeight);
    // Ďalší riadok už písmo len zmenší – dlhšie sa hľadať nemusí.
    if (winner && heightFont < winner.score * (1 - TIE)) break;
    const cur = new Array(n + 1).fill(Infinity);
    const from = new Array(n + 1).fill(-1);
    for (let i = k; i <= n; i += 1) {
      for (let m = k - 1; m < i; m += 1) {
        if (prev[m] === Infinity) continue;
        const value = Math.max(prev[m], effWidth(m, i));
        if (value < cur[i]) {
          cur[i] = value;
          from[i] = m;
        }
      }
    }
    choices.push(from);
    prev = cur;
    if (cur[n] === Infinity) continue;

    // Rozdelenie pre k riadkov (spätne podľa „from“).
    const breaks = [];
    let i = n;
    for (let line = k - 1; line >= 0; line -= 1) {
      const start = choices[line][i];
      breaks.unshift([start, i]);
      i = start;
    }
    const realMax = Math.max(...breaks.map(([a, b]) => lineWidth(a, b)));
    const font = Math.min(cap, heightFont, (opts.width * ref) / realMax);
    const score = Math.min(cap, heightFont, (opts.width * ref) / cur[n]);
    // Ako veľmi sa rozloženie odkláňa od riadkov zo súboru: zlomy mimo konca
    // riadku + spojené pôvodné riadky.
    const breakSet = new Set(breaks.slice(0, -1).map(([, b]) => b - 1));
    let drift = 0;
    words.forEach((word, index) => {
      if (index === n - 1) return;
      if (breakSet.has(index) !== word.lineEnd) drift += 1;
    });
    const candidate = { k, breaks, font, score, drift };
    if (!winner
      || candidate.score > winner.score * (1 + TIE)
      || (candidate.score >= winner.score * (1 - TIE) && candidate.drift < winner.drift)) {
      winner = candidate;
    }
  }
  if (!winner) return null;
  return {
    fontSize: Math.floor(winner.font),
    lines: winner.breaks.map(([a, b]) => words.slice(a, b).map((word) => word.text).join(' ')),
  };
}
