// Vykreslenie textu na premietaciu plochu (okno na TV aj Chromecast prijímač).

import { bestLayout } from './textfit.js';

/** Koľko z veľkosti písma sme ochotní obetovať za zachovanie riadkov zo súboru. */
const KEEP_BREAKS_RATIO = 0.9;

/** Percento výšky plochy pre veľkosť písma – ochrana pred nezmyselnou hodnotou. */
function clampPercent(value, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return fallback;
  return Math.max(2, Math.min(60, number));
}

const THEMES = {
  dark: { bg: '#000000', fg: '#ffffff', meta: 'rgba(255,255,255,.55)' },
  light: { bg: '#ffffff', fg: '#101010', meta: 'rgba(0,0,0,.5)' },
  sepia: { bg: '#1b1408', fg: '#ffe9c2', meta: 'rgba(255,233,194,.55)' },
};

/**
 * @param {HTMLElement} root
 * @param {{ onFit?: (percent: number | null, px1080: number | null) => void }} [options]
 *   onFit – po každom prepočte dostane veľkosť písma v % výšky plochy s textom
 *   (rovnaká jednotka ako „Najmenšie / Najväčšie písmo“ v nastaveniach).
 */
export function createDisplay(root, options = {}) {
  root.classList.add('screen-host');
  root.innerHTML = `
    <div class="screen" id="screen">
      <div class="meta meta-top"><span id="metaTitle"></span></div>
      <div class="text" id="text"><div class="lines" id="lines"></div></div>
      <div class="meta meta-bottom"><span id="metaVerse"></span></div>
    </div>`;

  const screen = root.querySelector('#screen');
  const textBox = root.querySelector('#text');
  const linesBox = root.querySelector('#lines');
  const metaTitle = root.querySelector('#metaTitle');
  const metaVerse = root.querySelector('#metaVerse');
  const metaTop = root.querySelector('.meta-top');
  const metaBottom = root.querySelector('.meta-bottom');
  let current = null;
  let paintedLines = [];
  let canvas = null;
  let lastTs = 0;
  let settleTimer = null;
  let fadeEndsAt = 0;

  /**
   * Režim zalamovania. Keď sa dlhý riadok musí zalomiť, rozdelí sa na
   * rovnako dlhé časti (text-wrap: balance) – inak by na samostatnom riadku
   * zostalo jedno-dve slová. Balance nikdy nepridá riadok navyše, takže
   * výpočet veľkosti písma platí. Skratka text-wrap zapína aj zalamovanie,
   * preto sa nastavuje len pri pre-wrap a až po white-space.
   */
  function setWrap(wrap) {
    linesBox.style.textWrap = '';
    linesBox.style.whiteSpace = wrap ? 'pre-wrap' : 'pre';
    if (wrap) linesBox.style.textWrap = 'balance';
  }

  // Najväčšie písmo, pri ktorom sa text ešte zmestí na plochu.
  // Prvá voľba: každý riadok piesne zostane na jednom riadku obrazovky.
  // Ak by bolo písmo príliš malé (veľmi dlhý verš), povolíme zalomenie.
  function measure(wrap, available, width, cap) {
    setWrap(wrap);
    let low = 6;
    let high = Math.max(6, Math.round(cap));
    let best = low;
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      linesBox.style.fontSize = `${mid}px`;
      const fitsHeight = linesBox.scrollHeight <= available;
      const fitsWidth = wrap ? true : linesBox.scrollWidth <= width + 1;
      if (fitsHeight && fitsWidth) {
        best = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    return best;
  }

  /**
   * Zmenší písmo, kým sa text naozaj nezmestí. Poistka pre druhú obrazovku:
   * televízor vie mať iné zaokrúhľovanie riadkov než náhľad na tablete
   * a text by potom vytiekol mimo plochu (spodné riadky by nebolo vidieť).
   */
  function shrinkToFit(size, available) {
    let value = size;
    for (let step = 0; step < 24 && value > 6; step += 1) {
      if (linesBox.scrollHeight <= available) break;
      value -= Math.max(1, Math.round(value * 0.04));
      linesBox.style.fontSize = `${value}px`;
    }
    return value;
  }

  /** Šírka textu pri písme 100 px – rovnaké písmo ako premietaný text. */
  function measurer() {
    if (!canvas) canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const style = getComputedStyle(linesBox);
    ctx.font = `${style.fontStyle} ${style.fontWeight} 100px ${style.fontFamily}`;
    const upper = current && current.uppercase;
    return (text) => ctx.measureText(upper ? text.toLocaleUpperCase('sk') : text).width;
  }

  /**
   * „Najväčší text“: riadky sa poskladajú nanovo tak, aby bolo písmo čo
   * najväčšie (textfit.js). Vráti false, keď sa to nedá (napr. bez canvasu) –
   * vtedy sa použije pôvodné rozloženie.
   */
  function fitMax(available, width, cap) {
    const measure = measurer();
    if (!measure) return false;
    const layout = bestLayout(paintedLines, {
      measure, width: width * 0.995, height: available, cap,
      lineHeight: Number(current.lineSpacing) || 1.25,
    });
    if (!layout) return false;
    setWrap(false);
    linesBox.innerHTML = '';
    layout.lines.forEach((text) => {
      const div = document.createElement('div');
      div.className = 'line';
      div.textContent = text;
      if (!text) div.innerHTML = '&nbsp;'; // prázdny riadok (a0.1.37)
      linesBox.appendChild(div);
    });
    let size = Math.max(6, layout.fontSize);
    linesBox.style.fontSize = `${size}px`;
    // Poistka: canvas a skutočné vykreslenie sa môžu o kúsok líšiť.
    for (let step = 0; step < 30 && size > 6; step += 1) {
      if (linesBox.scrollHeight <= available && linesBox.scrollWidth <= width + 1) break;
      size -= Math.max(1, Math.round(size * 0.02));
      linesBox.style.fontSize = `${size}px`;
    }
    return true;
  }

  let reported;
  /** Ohlási veľkosť písma (onFit) – len keď sa zmenila. */
  function report() {
    if (!options.onFit) return;
    let percent = null;
    let px1080 = null;
    const box = textBox.clientHeight;
    const size = parseFloat(linesBox.style.fontSize);
    if (current && !current.blank && current.lines.length && box >= 8 && size > 0) {
      percent = Math.round((size / Math.floor(box * 0.99)) * 1000) / 10;
      // Pixely na televízore s rozlíšením 1920 × 1080 (náhľad je menší,
      // jeho vlastné pixely by nič nehovorili).
      const full = screen.clientHeight;
      if (full > 0) px1080 = Math.round((size * 1080) / full);
    }
    const key = `${percent}|${px1080}`;
    if (key === reported) return;
    reported = key;
    options.onFit(percent, px1080);
  }

  function fit() {
    fitText();
    report();
  }

  function fitText() {
    if (!current || current.blank || !current.lines.length) return;
    const box = textBox.clientHeight;
    const width = textBox.clientWidth;
    if (box < 8 || width < 8) return;

    // Malá rezerva, aby posledný riadok neskončil tesne na hrane.
    const available = Math.floor(box * 0.99);
    const scale = current.fontScale || 1;
    const maxPercent = clampPercent(current.fontMax, 55);
    const minPercent = clampPercent(current.fontMin, 12);
    const cap = Math.max(10, available * (maxPercent / 100) * scale);
    const floor = Math.min(cap, available * (minPercent / 100) * scale);

    if (current.layout === 'max' && fitMax(available, width, cap)) return;
    if (current.layout === 'max') restoreLines();

    const wrapped = measure(true, available, width, cap);
    const noWrap = measure(false, available, width, cap);

    // Riadkovanie zo súboru chceme zachovať. Zalomíme až vtedy, keď by kvôli
    // nemu bolo písmo menšie, než je nastavené minimum – alebo keď by sme tým
    // stratili viac než desatinu veľkosti.
    const keepBreaks = noWrap >= floor && noWrap >= wrapped * KEEP_BREAKS_RATIO;
    setWrap(!keepBreaks);
    linesBox.style.fontSize = `${keepBreaks ? noWrap : wrapped}px`;
    shrinkToFit(keepBreaks ? noWrap : wrapped, available);
  }

  /** Prepočet po dokreslení – rozmery bývajú hotové až v ďalšom snímku. */
  function refit() {
    fit();
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(fit);
  }

  /** Popisok slohy: „1.“ alebo „Refrén“. */
  function verseLabel(state, inline) {
    if (!state.verseLabel) return '';
    if (state.verseType === 'chorus') return inline ? 'R:' : 'Refrén';
    return `${state.verseLabel}.`;
  }

  function headerText(state) {
    const mode = state.header || (state.showTitle === false ? 'none' : 'both');
    if (mode === 'none') return '';
    if (mode === 'number') return state.number || '';
    if (mode === 'title') return state.title || '';
    return [state.number, state.title].filter(Boolean).join(' · ');
  }

  /** Riadky tak, ako sú v súbore (pôvodné rozloženie). */
  function restoreLines() {
    linesBox.innerHTML = '';
    paintedLines.forEach((text) => {
      const div = document.createElement('div');
      div.className = 'line';
      div.textContent = text;
      if (!text.trim()) div.innerHTML = '&nbsp;';
      linesBox.appendChild(div);
    });
  }

  /** Vypíše obsah bez prelínania. */
  function paint(state) {
    const blank = state.blank || !state.lines || state.lines.length === 0;
    screen.classList.toggle('is-blank', blank);

    if (blank) {
      linesBox.textContent = '';
      metaTitle.textContent = '';
      metaVerse.textContent = '';
      return;
    }

    metaTitle.textContent = headerText(state);
    metaVerse.textContent = state.showVerseLabel ? verseLabel(state, false) : '';
    // „Najväčší text“: prázdny riadok s názvom / číslom slohy nezaberá miesto.
    const max = state.layout === 'max';
    metaTop.hidden = max && !metaTitle.textContent;
    metaBottom.hidden = max && !metaVerse.textContent;

    const prefix = state.verseNumberInline ? verseLabel(state, true) : '';
    paintedLines = state.lines.map((line, index) => (index === 0 && prefix ? `${prefix} ${line}` : line));
    restoreLines();
    refit();
  }

  /** Porovnanie toho, čo je vidieť – podľa toho sa rozhodne o prelínaní. */
  function contentKey(state) {
    if (!state) return '';
    const blank = state.blank || !state.lines || state.lines.length === 0;
    return JSON.stringify([
      blank,
      blank ? '' : state.lines,
      headerText(state),
      state.showVerseLabel ? verseLabel(state, false) : '',
      state.verseNumberInline ? verseLabel(state, true) : '',
      state.layout || '',
    ]);
  }

  function render(state) {
    // Správa, ktorá dorazí neskoro (pomalší prenos), by prepísala obrazovku
    // predchádzajúcou slohou – preto sa staršie stavy zahadzujú.
    const ts = Number(state && state.ts) || 0;
    if (ts && ts < lastTs) return;
    if (ts) lastTs = ts;

    const previousKey = contentKey(current);
    current = state;

    const theme = THEMES[state.theme] || THEMES.dark;
    screen.style.setProperty('--bg', theme.bg);
    screen.style.setProperty('--fg', theme.fg);
    screen.style.setProperty('--meta', theme.meta);
    linesBox.style.lineHeight = String(state.lineSpacing || 1.25);
    linesBox.style.textTransform = state.uppercase ? 'uppercase' : 'none';

    const fade = Math.max(0, Math.min(1500, Number(state.fade) || 0));
    screen.style.setProperty('--fade', `${fade}ms`);

    // Obsah sa vymení okamžite. Prelínanie je len rozsvietenie nového textu,
    // takže na televízore nikdy nevidno predchádzajúcu slohu – aj keby sa
    // časovače v okne druhej obrazovky oneskorili.
    const changed = previousKey !== contentKey(state);
    if (changed) {
      clearTimeout(settleTimer);
      screen.classList.remove('is-swapping', 'is-settled');
    }
    paint(state);

    if (!changed || !fade || !previousKey) {
      // Bez prelínania má byť text hneď plne viditeľný. Ak práve nejaké beží
      // (ten istý stav prišiel druhý raz), nechá sa dobehnúť.
      if (changed || Date.now() >= fadeEndsAt) screen.classList.add('is-settled');
      return;
    }

    fadeEndsAt = Date.now() + fade;
    screen.classList.add('is-swapping');
    void screen.offsetWidth;   // vynúti prepočet štýlu, aby prechod nabehol
    screen.classList.remove('is-swapping');

    // Poistka pre okno na televízore: keby tam prechod zamrzol v polovici,
    // po jeho uplynutí sa text natvrdo prepne na plnú viditeľnosť.
    settleTimer = setTimeout(() => screen.classList.add('is-settled'), fade + 60);
  }

  window.addEventListener('resize', fit);
  if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(root);
  // Písmo sa doťahuje ešte raz, keď sa dokončí načítanie písiem stránky.
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    document.fonts.ready.then(fit).catch(() => {});
  }
  render({ blank: true, theme: 'dark', lines: [] });
  return { render };
}
