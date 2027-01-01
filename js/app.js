// Ovládacia aplikácia pre organistu (tablet).

import { store, loadSettings, saveSettings, storageKind } from './store.js';
import { searchSongs, compareSongs, normalize, parseNumber, VERSE_TYPES, songToXml, verseHead, verseTag } from './songs.js';
import { createEditor } from './editor.js';
import { dateKey, todayKey, humanDate, lcUrl, parsePsalmPage, psalmSong } from './psalms.js';
import { importFiles, systemForFolder } from './import.js';
import { planIndexUpdate, applyIndexUpdate, matchMovedSongs } from './songindex.js';
import { createLocalBus, createNetBus, createNativeBus, displayState } from './bus.js';
import { isNative, call } from './native.js';
import { askConfirm, askText } from './ask.js';
import { createDisplay } from './display-core.js';
import { createCast } from './cast.js';

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

const state = {
  songs: [],
  folders: [],
  sets: [],
  activeFolder: null,
  query: '',
  set: { id: null, name: 'Nový set', items: [] },   // items = id piesní
  // air = čo je práve na televízore ({ song, verseIndex } alebo null). Mení sa
  // len ťuknutím na slohu (onAir) – výber inej piesne ho nezmení.
  live: { songs: [], songIndex: 0, verseIndex: 0, blank: false, air: null },
  settings: loadSettings(),
  display: { connected: false, name: '' },
  view: 'library',
};

const bus = createLocalBus();
const net = createNetBus({ onStatus: (status) => renderNetStatus(status) });
const nativeBus = createNativeBus();
let editor = null;
let displayWindow = null;
let wakeLock = null;

const cast = createCast({
  appId: state.settings.castAppId,
  onStatus: (status) => renderCastStatus(status),
});

// ------------------------------------------------------------------ pomôcky

// Neuložené piesne (žalm pridaný do setu alebo premietaný bez uloženia) –
// nie sú v knižnici, preto ich nezmaže ani reloadLibrary(). Do setu sa
// ukladajú priamo s ním (set.inline), aby prežili aj reštart appky.
const tempSongs = new Map();

function songById(id) {
  return state.songs.find((song) => song.id === id) || tempSongs.get(id) || null;
}

/** Neuložené piesne, ktoré set obsahuje – ukladajú sa spolu so setom. */
function inlineSongsFor(items) {
  return items.map((id) => tempSongs.get(id)).filter(Boolean);
}

/** Zaregistruje neuložené piesne, ktoré si set nesie so sebou. */
function registerInlineSongs(set) {
  for (const song of (set && set.inline) || []) {
    if (song && song.id && !tempSongs.has(song.id)) tempSongs.set(song.id, { ...song, temporary: true });
  }
}

/** Slovenské skloňovanie: 1 pieseň, 2–4 piesne, 5+ piesní. */
function pluralSongs(count) {
  if (count === 1) return '1 pieseň';
  if (count >= 2 && count <= 4) return `${count} piesne`;
  return `${count} piesní`;
}

/** Slovenské skloňovanie: 1 sloha, 2–4 slohy, 5+ slôh. */
function pluralVerses(count) {
  if (count === 1) return '1 sloha';
  if (count >= 2 && count <= 4) return `${count} slohy`;
  return `${count} slôh`;
}

function songLabel(song) {
  return song.number ? `${song.system || ''} ${song.number}`.trim() : '';
}

// Notifikácia: vždy sa hneď ukáže posledná správa. Zobrazenie aj skrytie
// rozhoduje časovač (hidden → display: none), nie dobehnutie CSS prechodu –
// prechod vo WebView vedel zamrznúť a pásik potom zostal visieť na obrazovke.
// Prechod je len kozmetické doznenie pred skrytím.
function toast(message, kind = 'info') {
  const box = $('#toast');
  clearTimeout(box._timer);
  clearTimeout(box._hideTimer);
  box.textContent = message;
  box.className = `toast toast--${kind} is-visible`;
  box.hidden = false;
  box._timer = setTimeout(() => {
    box.classList.remove('is-visible');
    box._hideTimer = setTimeout(() => { box.hidden = true; }, 260);
  }, 3200);
}

const JUMP_VIEWS = ['live', 'library', 'set'];

/** Ikonka ceruzky „Upraviť“ – rovnaká ako v premietaní (#liveEdit), používa sa všade. */
const EDIT_ICON = '<svg class="icon-edit" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';

function setView(view) {
  state.view = view;
  $$('.view').forEach((node) => node.classList.toggle('is-active', node.dataset.view === view));
  // Hlavička je rovnaká vo všetkých režimoch – zvýrazní sa ten, v ktorom sme.
  $$('[data-goto]').forEach((node) => node.classList.toggle('is-active', node.dataset.goto === view));
  document.body.classList.toggle('is-live', view === 'live');
  document.body.classList.toggle('is-editor', view === 'editor');
  fitEditorToKeyboard();
  // Rýchly výber čísla: v premietaní skočí na pieseň, v knižnici a v sete ju
  // pridá do setu. V nastaveniach a v editore je tlačidlo neaktívne.
  $('#jumpToggle').disabled = !JUMP_VIEWS.includes(view);
  toggleJumpPanel(false);
  if (view === 'live') enableWakeLock();
  else releaseWakeLock();
  // Premietanie sa prepnutím na inú záložku nezastaví – text na televízore
  // svieti ďalej, kým organista sám neťukne „Zastaviť“ (čierna obrazovka).
  updatePresentingIndicator();
}

/** Červená bodka na „Premietanie“, keď text ide na TV a organista je inde. */
function updatePresentingIndicator() {
  const active = state.view !== 'live' && !screenBlank();
  $('#liveDot').hidden = !active;
  updateSetActive();
}

async function enableWakeLock() {
  if (!state.settings.keepAwake || !navigator.wakeLock || wakeLock) return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => { wakeLock = null; });
  } catch {
    wakeLock = null;
  }
}

function releaseWakeLock() {
  if (wakeLock) {
    wakeLock.release().catch(() => {});
    wakeLock = null;
  }
}

// ------------------------------------------------------------ dáta / načítanie

async function reloadLibrary() {
  const [songs, folders, sets] = await Promise.all([store.allSongs(), store.folders(), store.sets()]);
  state.songs = songs.sort(compareSongs);
  state.folders = folders.sort((a, b) => a.name.localeCompare(b.name, 'sk'));
  state.sets = sets.sort((a, b) => b.updatedAt - a.updatedAt);
  state.sets.forEach(registerInlineSongs);
  renderFolders();
  renderSongList();
  renderSetList();
  renderSavedSets();
  refreshLiveSongs();
}

/**
 * Premietanie si drží objekty piesní (state.live.songs). Po znovunačítaní
 * knižnice (napr. „↻ Znovu načítať priečinok“ po úprave súborov) ich treba
 * nahradiť novou podobou – inak premietanie aj TV ukazovali starý text až do
 * reštartu (a0.2.0).
 */
function refreshLiveSongs() {
  let changed = false;
  state.live.songs = state.live.songs.map((song) => {
    const fresh = songById(song.id);
    if (!fresh || fresh === song) return song;
    changed = true;
    return fresh;
  });
  if (!changed) return;
  const song = currentSong();
  if (song) state.live.verseIndex = Math.min(state.live.verseIndex, song.verses.length - 1);
  verseScreens.key = '';
  renderLive();
  publish();
}

// ------------------------------------------------------------------ knižnica

/**
 * Vyprázdni vyhľadávacie pole v knižnici – pri prepnutí zbierky alebo pri
 * pridaní nájdenej piesne do setu, aby nezostalo filtrovať zvyšok knižnice.
 */
function clearLibrarySearch() {
  if (!state.query) return;
  state.query = '';
  const input = $('#searchInput');
  if (input) input.value = '';
}

function renderFolders() {
  const box = $('#folders');
  const counts = new Map();
  for (const song of state.songs) counts.set(song.folder, (counts.get(song.folder) || 0) + 1);

  const items = [{ name: null, label: 'Všetky piesne', count: state.songs.length, system: '' }]
    .concat(state.folders.map((folder) => ({
      name: folder.name,
      label: folder.name,
      count: counts.get(folder.name) || 0,
      system: folder.system || '',
    })));

  box.innerHTML = '';
  for (const item of items) {
    const button = document.createElement('button');
    button.className = 'folder';
    button.classList.toggle('is-active', state.activeFolder === item.name);
    button.innerHTML = `<span class="folder__name">${item.label}</span>
      <span class="folder__meta">${item.system ? `<em>${item.system}</em>` : ''}${item.count}</span>`;
    button.onclick = () => {
      state.activeFolder = item.name;
      clearLibrarySearch();
      renderFolders();
      renderSongList();
    };
    box.appendChild(button);
  }
}

function visibleSongs() {
  // Jednorázovo načítaný žalm sa neukladá, preto nepatrí do zoznamu knižnice.
  const saved = state.songs.filter((song) => !song.temporary);
  const pool = state.activeFolder
    ? saved.filter((song) => song.folder === state.activeFolder)
    : saved;
  return searchSongs(pool, state.query);
}

function songRow(song, { action, actionLabel, subtitle }) {
  const row = document.createElement('div');
  row.className = 'song';
  if (song.number) row.dataset.number = String(parseInt(song.number, 10));
  const number = songLabel(song);
  row.innerHTML = `
    <div class="song__num">${number || '—'}</div>
    <div class="song__body">
      <div class="song__title">${song.title}</div>
      <div class="song__sub">${subtitle || `${song.folder} · ${pluralVerses(song.verses.filter((verse) => !verse.continued).length)}`}</div>
    </div>`;
  const edit = document.createElement('button');
  edit.className = 'btn btn--icon';
  edit.innerHTML = EDIT_ICON;
  edit.title = 'Upraviť pieseň';
  edit.onclick = (event) => {
    event.stopPropagation();
    openEditor(song);
  };

  // Zelené tlačidlo „✓ V sete“ pieseň zo setu zase odoberie.
  const inSet = isInSet(song.id);
  const locked = inSet && isLocked(song.id);
  const button = document.createElement('button');
  button.className = `btn btn--add${inSet ? ' btn--inset' : ''}${locked ? ' is-locked' : ''}`;
  if (locked) button.innerHTML = `${LOCK_ICON}<span>V sete</span>`;
  else button.textContent = inSet ? '✓ V sete' : actionLabel;
  button.title = locked ? 'Zamknutá v sete – odomkneš ju v Sete alebo v detaile piesne'
    : inSet ? 'Kliknutím pieseň odoberieš zo setu' : 'Pridať pieseň do setu';
  button.onclick = (event) => {
    event.stopPropagation();
    if (isInSet(song.id)) removeSongFromSet(song.id);
    else action(song);
  };
  row.append(edit, button);
  row.onclick = () => openSongPreview(song);
  return row;
}

function renderSongList() {
  const box = $('#songList');
  const songs = visibleSongs();
  $('#songCount').textContent = songs.length ? pluralSongs(songs.length) : '';
  box.innerHTML = '';

  if (!state.songs.length) {
    const path = (isNative && call('songsFolder')) || 'Stiahnuté/Organista/piesne';
    box.innerHTML = `<div class="empty">
      <h3>Knižnica je prázdna</h3>
      <p>Napíš prvú pieseň tlačidlom <strong>${EDIT_ICON} Nová pieseň</strong>, alebo načítaj priečinok
      s .xml súbormi tlačidlom <strong>Načítať priečinok</strong> – každý podpriečinok sa stane
      samostatnou zbierkou (napr. <em>JKS</em>).</p>
      <p class="only-native">Piesne z počítača: tablet pripoj USB káblom, súbory .xml skopíruj
      do priečinka <strong>${path}</strong> a potom ťukni na
      <strong>⬇ Načítať piesne z tabletu</strong>.</p></div>`;
    return;
  }
  if (!songs.length) {
    renderHundreds([]);
    box.innerHTML = '<div class="empty"><h3>Nič sa nenašlo</h3><p>Skús iný názov alebo číslo.</p></div>';
    return;
  }
  // Pri zozname s číslovaním bez hľadania sa ukážu všetky piesne (pás so
  // stovkami musí vedieť skočiť aj na 500), inak stačí prvých 400.
  const jumpable = renderHundreds(songs);
  const fragment = document.createDocumentFragment();
  for (const song of jumpable ? songs : songs.slice(0, 400)) {
    fragment.appendChild(songRow(song, {
      actionLabel: '+ Do setu',
      action: (target) => {
        clearLibrarySearch();
        addToSet(target.id);
      },
    }));
  }
  box.appendChild(fragment);
  if (jumpable) updateHundredsActive();
}

/**
 * Pás so stovkami vpravo od zoznamu (a0.2.10, od a0.2.11 aj vo „Všetkých“): pri zozname
 * s číslovaním (napr. JKS) a prázdnom hľadaní tlačidlá 1, 100, 200 …
 * posunú zoznam na prvú pieseň s aspoň takým číslom. Zvýraznená je stovka,
 * na ktorej zoznam práve stojí.
 * @returns {boolean} true, keď sa pás ukazuje
 */
function renderHundreds(songs) {
  const nav = $('#hundreds');
  const numbered = !state.query.trim()
    ? songs.filter((song) => song.number && Number.isFinite(parseInt(song.number, 10)))
    : [];
  const max = numbered.reduce((top, song) => Math.max(top, parseInt(song.number, 10)), 0);
  const show = numbered.length >= 20 && max >= 100;
  nav.hidden = !show;
  nav.innerHTML = '';
  if (!show) return false;
  for (let start = 0; start <= max; start += 100) {
    if (!numbered.some((song) => {
      const n = parseInt(song.number, 10);
      return n >= start && n < start + 100;
    })) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'hundreds__btn';
    button.dataset.from = String(start);
    button.textContent = start === 0 ? '1' : String(start);
    button.onclick = () => jumpToHundred(start);
    nav.appendChild(button);
  }
  return true;
}

function jumpToHundred(start) {
  const list = $('#songList');
  const rows = [...list.querySelectorAll('.song')];
  const target = rows.find((row) => {
    const n = parseInt(row.dataset.number, 10);
    return Number.isFinite(n) && n >= start;
  });
  if (!target) return;
  const max = list.scrollHeight - list.clientHeight;
  const top = Math.min(max, target.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop);
  animateListScroll(list, top);
}

/**
 * Krátky posun zoznamu (a0.2.11): vždy ~220 ms bez ohľadu na vzdialenosť,
 * takže skok cez 500 piesní trvá rovnako krátko ako cez 20. Prst na zozname
 * animáciu preruší.
 */
let listScrollAnim = null;
function animateListScroll(list, top) {
  if (listScrollAnim) listScrollAnim.cancel();
  const from = list.scrollTop;
  const distance = top - from;
  if (Math.abs(distance) < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    list.scrollTop = top;
    return;
  }
  const duration = 220;
  const started = performance.now();
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    list.removeEventListener('pointerdown', stop);
    list.removeEventListener('wheel', stop);
    listScrollAnim = null;
  };
  const step = (now) => {
    const t = Math.min(1, (now - started) / duration);
    const eased = 1 - (1 - t) ** 3;
    list.scrollTop = from + distance * eased;
    if (t < 1) frame = requestAnimationFrame(step);
    else stop();
  };
  list.addEventListener('pointerdown', stop);
  list.addEventListener('wheel', stop, { passive: true });
  listScrollAnim = { cancel: stop };
  frame = requestAnimationFrame(step);
}

/** Zvýrazní stovku, ktorá je navrchu zoznamu. */
function updateHundredsActive() {
  const nav = $('#hundreds');
  if (nav.hidden) return;
  const list = $('#songList');
  const top = list.getBoundingClientRect().top + 4;
  const first = [...list.querySelectorAll('.song')].find((row) => row.getBoundingClientRect().bottom > top);
  const n = first ? parseInt(first.dataset.number, 10) : NaN;
  const current = Number.isFinite(n) ? Math.floor(n / 100) * 100 : -1;
  nav.querySelectorAll('.hundreds__btn').forEach((button) => {
    button.classList.toggle('is-active', Number(button.dataset.from) === current);
  });
}

function openSongPreview(song) {
  const dialog = $('#songDialog');
  $('#dialogTitle').textContent = song.title;
  $('#dialogMeta').textContent = [songLabel(song), song.folder, song.author].filter(Boolean).join(' · ');
  $('#dialogBody').innerHTML = song.verses.map((verse) => `
    <div class="verse-preview">
      <div class="verse-preview__label">${verse.continued ? '' : verse.type === 'chorus' ? 'Refrén' : `${verse.label}.`}</div>
      <div class="verse-preview__text">${verse.lines.map((line) => line || '&nbsp;').join('<br>')}</div>
    </div>`).join('');
  $('#dialogEdit').onclick = () => {
    dialog.close();
    openEditor(song);
  };
  // Kôš (od a0.1.31) – dočasné piesne (neuložený žalm) sa zmazať nedajú.
  $('#dialogDelete').hidden = Boolean(song.temporary);
  $('#dialogDelete').onclick = async () => {
    if (!await askConfirm(`Naozaj zmazať pieseň „${song.title}“ z knižnice?`, { ok: 'Zmazať', danger: true })) return;
    dialog.close();
    await deleteSong(song);
  };
  const addButton = $('#dialogAdd');
  const alreadyIn = isInSet(song.id);
  const locked = alreadyIn && isLocked(song.id);
  $('#dialogInSet').hidden = !alreadyIn;
  $('#dialogInSet').innerHTML = locked ? `${LOCK_ICON} Zamknutá v sete` : '✓ V sete';
  $('#dialogInSet').classList.toggle('is-locked', locked);
  addButton.textContent = alreadyIn ? '− Odobrať zo setu' : '+ Do setu';
  addButton.title = locked ? 'Zamknutá pieseň sa nedá odobrať – najprv ju odomkni'
    : alreadyIn ? 'Kliknutím pieseň odoberieš zo setu' : 'Pridať pieseň do setu';
  addButton.disabled = locked;
  // Zámok (a0.2.9) – len pre pieseň v sete; dialóg ostane otvorený.
  const lockButton = $('#dialogLock');
  lockButton.hidden = !alreadyIn;
  lockButton.innerHTML = `${locked ? LOCK_ICON : UNLOCK_ICON}<span>${locked ? 'Odomknúť' : 'Zamknúť'}</span>`;
  lockButton.classList.toggle('is-on', locked);
  lockButton.title = locked ? 'Odomknúť – pieseň sa potom dá zo setu odobrať' : 'Zamknúť v sete – nedá sa odobrať, ani Vyprázdniť ju nezmaže';
  lockButton.onclick = () => {
    toggleLock(song.id);
    openSongPreview(song);
  };
  // „+ Do setu“ je zelené (rámik a písmo), „− Odobrať zo setu“ červené.
  addButton.classList.toggle('btn--inset', !alreadyIn);
  addButton.classList.toggle('btn--danger', alreadyIn);
  addButton.classList.remove('btn--primary');
  addButton.onclick = () => {
    if (isInSet(song.id)) removeSongFromSet(song.id);
    else addToSet(song.id);
    dialog.close();
  };
  $('#dialogPlay').onclick = () => {
    dialog.close();
    playSong(song);
  };
  if (!dialog.open) dialog.showModal();
}

/**
 * „▶ Premietať“ v detaile piesne (z Knižnice aj zo Setu): pieseň sa pridá
 * na koniec setu (ak tam ešte nie je – zo Setu teda nikdy), prepne sa na
 * Premietanie a vyberie sa táto pieseň. Na TV
 * zostáva doterajšia sloha, kým organista neťukne na slohu novej piesne.
 */
/** Zmaže pieseň z knižnice aj zo súboru (editor aj kôš v detaile piesne). */
async function deleteSong(song) {
  removeSongFile(song);
  await store.deleteSongs([song.id]);
  if (isLocked(song.id)) setLockedSongIds(lockedSongIds().filter((id) => id !== song.id));
  state.set.items = state.set.items.filter((id) => id !== song.id);
  state.live.songs = state.live.songs.filter((item) => item.id !== song.id);
  state.live.songIndex = Math.min(state.live.songIndex, Math.max(0, state.live.songs.length - 1));
  state.live.verseIndex = 0;
  verseScreens.key = '';
  await reloadLibrary();
  toast(`Pieseň „${song.title}“ zmazaná.`, 'ok');
}

function playSong(song) {
  if (!isInSet(song.id)) addToSet(song.id, { silent: true });
  // Premietanie mimo setu (napr. žalm „Premietať teraz“) sa vráti na set.
  if (!state.live.fromSet) {
    state.live.songs = [];
    state.live.fromSet = true;
  }
  syncSetToLive();
  const index = state.live.songs.findIndex((item) => item.id === song.id);
  if (index >= 0) {
    state.live.songIndex = index;
    state.live.verseIndex = 0;
    // Na TV ide 1. sloha tejto piesne: pri čiernej obrazovke ako pripravená
    // („Zobraziť text“ ju ukáže, a0.2.13), inak sa hneď premietne (a0.2.16).
    putFirstVerseOnAir();
  }
  startViewAuto = false;
  setView('live');
  renderLive();
}

// ------------------------------------------- záloha a aktualizácia (Android)

const AUTO_BACKUP_FILE = 'organista-zaloha-auto.xml';
const RELEASE_API = 'https://api.github.com/repos/JakuGi/churchTextApp/releases';

// ---------------------------------- priečinok s piesňami (Stiahnuté/…/piesne)

/** Názov súboru piesne; ak ho pieseň nemá, odvodí sa z názvu. */
function songFileName(song) {
  if (song.fileName && /\.xml$/i.test(song.fileName)) return song.fileName;
  const base = normalize(song.title || 'piesen')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'piesen';
  return `${song.number ? `${song.number}-` : ''}${base}.xml`;
}

/**
 * Zapíše pieseň do priečinka s piesňami, do podpriečinka podľa zbierky.
 * Priečinok je zároveň úložiskom, z ktorého sa knižnica načíta pri spustení,
 * takže nová pieseň tam musí pribudnúť hneď.
 */
function writeSongFile(song) {
  if (!isNative || !song || song.temporary) return false;
  if (!call('hasSongsFolder')) return false;
  // Pieseň zo súboru s viacerými piesňami (id „…#2“) – súbor sa zapíše celý,
  // inak by ostatné piesne z neho zmizli.
  const group = fileSiblings(song).filter((item) => item.id !== song.id).concat(song);
  const content = group.length > 1 ? songsXml(sortByOrder(group)) : songToXml(song);
  return call('saveSongFile', song.folder || 'Ostatné', songFileName(song), content) === true;
}

/** Zmaže súbor piesne, aby sa pri ďalšom spustení znovu nenačítala. */
function removeSongFile(song) {
  if (!isNative || !song || song.temporary) return false;
  if (!call('hasSongsFolder')) return false;
  const rest = fileSiblings(song).filter((item) => item.id !== song.id);
  if (rest.length) {
    return call('saveSongFile', song.folder || 'Ostatné', songFileName(song),
      rest.length > 1 ? songsXml(sortByOrder(rest)) : songToXml(rest[0])) === true;
  }
  return call('deleteSongFile', song.folder || 'Ostatné', songFileName(song)) === true;
}

/** Piesne z toho istého súboru (id „zbierka/súbor#poradie“). */
function fileSiblings(song) {
  if (!String(song.id || '').includes('#')) return [];
  const prefix = `${song.folder || 'Ostatné'}/${songFileName(song)}#`;
  return state.songs.filter((item) => !item.temporary && String(item.id).startsWith(prefix));
}

function sortByOrder(songs) {
  const order = (song) => parseInt(String(song.id).split('#').pop(), 10) || 0;
  return songs.slice().sort((a, b) => order(a) - order(b));
}

/** Viac piesní v jednom súbore (aj záloha celej knižnice). */
function songsXml(songs) {
  const body = songs
    .map((song) => songToXml(song).replace(/<\?xml[^>]*\?>\s*/, '').trim())
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<piesne>\n${body}\n</piesne>\n`;
}

/**
 * Zapíše piesne do priečinka s piesňami (napr. po obnove zo zálohy) – bez
 * súboru by pri ďalšom prezretí priečinka nemali kam patriť. Každý súbor raz.
 */
function writeSongsToFolder(songs) {
  const done = new Set();
  let written = 0;
  for (const song of songs || []) {
    const key = `${song.folder || 'Ostatné'}/${songFileName(song)}`;
    if (song.temporary || done.has(key)) continue;
    done.add(key);
    if (writeSongFile(songById(song.id) || song)) written += 1;
  }
  return written;
}

// ------------------------------------- sety v priečinku vedľa piesní (Organista/sety)

/** Názov súboru setu podľa jeho (nemenného) id. */
function setFileName(set) {
  const safe = String((set && set.id) || '').replace(/[^a-zA-Z0-9_-]/g, '') || `set-${Date.now()}`;
  return `${safe}.json`;
}

/**
 * Zapíše set do priečinka vedľa piesní. Funguje len s povoleným prístupom
 * k súborom (rovnaká podmienka ako pri priamom zápise piesní).
 */
function writeSetFile(set) {
  if (!isNative || !set || !call('hasFileAccess')) return false;
  return call('saveSetFile', setFileName(set), JSON.stringify(set, null, 2)) === true;
}

/** Zmaže súbor setu, aby sa pri ďalšom spustení znovu nenačítal. */
function removeSetFile(set) {
  if (!isNative || !set || !call('hasFileAccess')) return false;
  return call('deleteSetFile', setFileName(set)) === true;
}

let setsFolderLoaded = false;

/**
 * Sety uložené vedľa priečinka s piesňami sa načítajú pri každom spustení,
 * rovnako ako piesne – doplnia sa do knižnice uložených setov v pamäti.
 * Priečinok je to, čo prežije preinštalovanie appky, preto sa doň zároveň
 * dopíšu sety, ktoré v ňom ešte nie sú (napríklad uložené staršou verziou,
 * ktorá sety do priečinka ešte nezapisovala).
 */
async function loadSetsFolderAtStart() {
  if (!isNative || !call('hasFileAccess')) return;
  setsFolderLoaded = true;
  let files = [];
  try {
    files = JSON.parse(call('readSetsFolder') || '[]');
  } catch {
    files = [];
  }

  if (files.length) showProgress('Načítavam sety…', 0, files.length);
  const parsed = [];
  files.forEach((file, index) => {
    try {
      const set = JSON.parse(file.text);
      if (set && set.id && Array.isArray(set.items)) parsed.push(set);
    } catch {
      /* poškodený súbor sa preskočí */
    }
    showProgress('Načítavam sety…', index + 1, files.length);
  });
  if (files.length) hideProgress();
  parsed.forEach(registerInlineSongs);

  // Pri rovnakom id vyhrá novšia verzia setu.
  const byId = new Map(state.sets.map((set) => [set.id, set]));
  const fromFolder = [];
  for (const set of parsed) {
    const known = byId.get(set.id);
    if (!known || (set.updatedAt || 0) >= (known.updatedAt || 0)) {
      byId.set(set.id, set);
      fromFolder.push(set);
    } else {
      writeSetFile(known);
    }
  }
  state.sets = Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);

  const inFolder = new Set(files.map((file) => file.name));
  const missing = state.sets.filter((set) => !inFolder.has(setFileName(set)));
  missing.forEach((set) => writeSetFile(set));

  if (fromFolder.length) await Promise.all(fromFolder.map((set) => store.putSet(set)));
  renderSavedSets();
}

/** Celá knižnica ako jeden .xml súbor. */
function libraryXml() {
  return songsXml(state.songs.filter((song) => !song.temporary));
}

/**
 * Automatická záloha do priečinka Stiahnuté/Organista/autosave. Robí sa po
 * spustení aplikácie a pred inštaláciou aktualizácie – vždy prepíše
 * predchádzajúci súbor, takže zaberá stále rovnaké miesto. Opakované
 * ukladanie každých 20 minút je vypnuté (knižnica sa aj tak zapisuje priamo
 * do priečinka s piesňami pri každej zmene, takže priebežná záloha navyše
 * nie je potrebná).
 */
function autoBackup() {
  if (!isNative || !state.songs.some((song) => !song.temporary)) return;
  const where = call('exportFileTo', 'autosave', AUTO_BACKUP_FILE, libraryXml());
  const info = $('#autoBackupInfo');
  if (info) {
    const time = new Date().toLocaleTimeString('sk-SK', { hour: '2-digit', minute: '2-digit' });
    info.textContent = where
      ? `Automatická záloha: ${where} (naposledy ${time}).`
      : 'Automatickú zálohu sa nepodarilo uložiť.';
  }
}

function startAutoBackup() {
  if (!isNative) return;
  autoBackup();
}

/**
 * Prázdna knižnica po preinštalovaní aplikácie sa sama obnoví z automatickej
 * zálohy v Stiahnuté/Organista/autosave. Piesne sa vrátia do tých istých
 * zbierok, z ktorých boli – zbierku si každá pieseň nesie v zálohe.
 */
async function restoreFromAutoBackup() {
  if (!isNative || state.songs.length) return false;
  const xml = call('readExportedFile', 'autosave', AUTO_BACKUP_FILE);
  if (!xml || !xml.trim()) return false;
  try {
    const result = await importFiles([{
      name: AUTO_BACKUP_FILE,
      webkitRelativePath: AUTO_BACKUP_FILE,
      text: async () => xml,
    }], { restore: true });
    if (!result.songs) return false;
    await reloadLibrary();
    // Zbierka je podľa podpriečinka – obnovené piesne musia mať svoj súbor.
    writeSongsToFolder(result.list);
    toast(`Knižnica obnovená zo zálohy: ${pluralSongs(result.songs)}.`, 'ok');
    return true;
  } catch {
    return false;
  }
}

// --------------------------------------------------------------- aktualizácia

const update = { waiting: null, latest: null };

window.organistaFetched = (result) => {
  const pending = update.waiting;
  update.waiting = null;
  if (!pending) return;
  if (result && result.ok) pending.resolve(result.text);
  else pending.reject(new Error((result && result.error) || 'Sťahovanie zlyhalo.'));
};

window.organistaUpdateState = (info) => {
  const badge = $('#updateStatus');
  if (!badge || !info) return;
  if (info.stage === 'installer') {
    badge.textContent = 'Spúšťam inštalátor…';
    badge.className = 'badge badge--ok';
  } else {
    badge.textContent = info.error || 'Aktualizácia zlyhala.';
    badge.className = 'badge badge--warn';
    $('#checkUpdate').disabled = false;
  }
};

function fetchNative(url) {
  return new Promise((resolve, reject) => {
    update.waiting = { resolve, reject };
    call('fetchText', url, 'window.organistaFetched');
    setTimeout(() => {
      if (update.waiting) {
        update.waiting = null;
        reject(new Error('GitHub neodpovedal včas.'));
      }
    }, 30000);
  });
}

/**
 * Číslo verzie bez značiek: „v1.2.3“ aj „a0.1.1“ → „1.2.3“ / „0.1.1“.
 * Alfa verzie majú hlavné číslo 0, takže sú vždy staršie ako budúca 1.0.0.
 */
function versionNumbers(value) {
  return String(value || '').replace(/^v/i, '').replace(/^a/i, '');
}

/** Porovná verzie v tvare a0.1.1 aj 1.2.3. */
function isNewer(candidate, current) {
  const parse = (value) => versionNumbers(value).split('.').map((part) => parseInt(part, 10) || 0);
  const [a, b] = [parse(candidate), parse(current)];
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    if ((a[index] || 0) !== (b[index] || 0)) return (a[index] || 0) > (b[index] || 0);
  }
  return false;
}

/** Z vydaní na GitHube vyberie najnovšiu verziu a odkaz na jej APK. */
function newestRelease(releases) {
  let best = null;
  for (const release of releases || []) {
    const version = String(release.tag_name || '').replace(/^v(?=\d)/, '');
    if (!/^a?\d+\.\d+/.test(version)) continue;
    const asset = (release.assets || []).find((item) => /\.apk$/i.test(item.name || ''));
    if (!asset) continue;
    if (!best || isNewer(version, best.version)) {
      best = { version, url: asset.browser_download_url, name: asset.name };
    }
  }
  return best;
}

/**
 * Jedno tlačidlo v nastaveniach: bez novej verzie „↻ Skontrolovať“, keď je
 * nová verzia dostupná, „⬇ Aktualizovať“ (žlté).
 */
function renderUpdateButton() {
  const button = $('#checkUpdate');
  if (!button) return;
  button.textContent = update.latest ? '⬇ Aktualizovať' : '↻ Skontrolovať';
  button.classList.toggle('btn--primary', !!update.latest);
}

/**
 * Zistí najnovšie vydanie na GitHube a stav ukáže v nastaveniach
 * (O aplikácii). Volá sa pri každom spustení appky a tlačidlom Skontrolovať.
 */
async function findUpdate() {
  const button = $('#checkUpdate');
  const badge = $('#updateStatus');
  const current = call('version') || '0.0.0';
  badge.textContent = 'Kontroluje sa nová verzia…';
  badge.className = 'badge';
  button.disabled = true;
  try {
    const releases = JSON.parse(await fetchNative(RELEASE_API));
    const latest = newestRelease(releases);
    if (!latest) throw new Error('Nenašla sa žiadna verzia na stiahnutie.');
    const newer = isNewer(latest.version, current);
    update.latest = newer ? latest : null;
    badge.textContent = newer ? `Dostupná nová verzia ${latest.version}` : 'Verzia je aktuálna';
    badge.className = newer ? 'badge badge--ok' : 'badge';
  } catch {
    // Už známa nová verzia ostane – „Aktualizovať“ ju stiahne aj bez spojenia
    // s GitHubom (a0.2.18).
    badge.textContent = 'Novú verziu sa nepodarilo overiť';
    badge.className = 'badge badge--warn';
  } finally {
    button.disabled = false;
    renderUpdateButton();
  }
  return update.latest;
}

/**
 * Tlačidlo: bez novej verzie len skontroluje. „Aktualizovať“ najprv znova
 * overí vydania na GitHube – keď medzitým vyšla ešte novšia verzia, stiahne
 * tú (a0.2.18).
 */
async function onUpdateButton() {
  if (!update.latest) {
    findUpdate();
    return;
  }
  await findUpdate();
  const latest = update.latest;
  if (!latest) return;
  const badge = $('#updateStatus');
  $('#checkUpdate').disabled = true;
  autoBackup();
  badge.textContent = `Sťahujem verziu ${latest.version}…`;
  badge.className = 'badge';
  call('installUpdate', latest.url, latest.version);
}

// ------------------------------------------------- responzóriový žalm

const psalm = { day: todayKey(), parsed: null, song: null, waiting: null };

/**
 * Stiahne stránku liturgického kalendára. V aplikácii pre Android to robí
 * natívna časť, pri spustení zo servera jeho sprostredkovanie; na statickom
 * hostingu to prehliadač nedovolí (cudzia doména).
 */
function loadLiturgyPage(day) {
  if (isNative) {
    return new Promise((resolve, reject) => {
      psalm.waiting = { resolve, reject };
      call('fetchLiturgy', day);
      setTimeout(() => {
        if (psalm.waiting) {
          psalm.waiting = null;
          reject(new Error('Kalendár neodpovedal včas.'));
        }
      }, 30000);
    });
  }
  return fetch(`api/liturgia?den=${encodeURIComponent(day)}`)
    .then((response) => {
      if (!response.ok) throw new Error('Kalendár sa nepodarilo načítať.');
      return response.text();
    })
    .catch(() => {
      throw new Error('Žalm vie stiahnuť aplikácia v tablete alebo spustenie cez `npm start`. '
        + 'Zo statickej stránky to prehliadač nedovolí.');
    });
}

/** Odpoveď z natívnej časti. */
window.organistaLiturgy = (result) => {
  const pending = psalm.waiting;
  psalm.waiting = null;
  if (!pending) return;
  if (result && result.ok) pending.resolve(result.html);
  else pending.reject(new Error((result && result.error) || 'Kalendár sa nepodarilo načítať.'));
};

function nextSundayKey() {
  const date = new Date();
  date.setDate(date.getDate() + ((7 - date.getDay()) % 7 || 7));
  return dateKey(date);
}

const DAY_SHORT = ['ne', 'po', 'ut', 'st', 'št', 'pi', 'so'];
const MONTHS = ['január', 'február', 'marec', 'apríl', 'máj', 'jún', 'júl', 'august',
  'september', 'október', 'november', 'december'];

/** „po 1. 12. 2026“ – text na tlačidle s dátumom. */
function formatPsalmDay(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return `${DAY_SHORT[date.getDay()]} ${d}. ${m}. ${y}`;
}

// Vlastný kalendár (od a0.1.29) – systémový výber dátumu sa nedal zladiť s appkou.
const calendar = { year: 0, month: 0, months: false }; // months = výber mesiaca

function openCalendar() {
  const iso = $('#psalmDate').dataset.value || dateKeyToIso(todayKey());
  const [y, m] = iso.split('-').map(Number);
  calendar.year = y;
  calendar.month = m - 1;
  calendar.months = false;
  renderCalendar();
  $('#calDialog').showModal();
}

function dateKeyToIso(key) {
  return `${key.slice(0, 4)}-${key.slice(4, 6)}-${key.slice(6, 8)}`;
}

function moveCalendar(delta) {
  if (calendar.months) {
    calendar.year += delta;
    renderCalendar();
    return;
  }
  const date = new Date(calendar.year, calendar.month + delta, 1);
  calendar.year = date.getFullYear();
  calendar.month = date.getMonth();
  renderCalendar();
}

function renderCalendar() {
  const { year, month } = calendar;
  $('#calTitle').textContent = calendar.months ? String(year) : `${MONTHS[month]} ${year} ▾`;
  $('#calPrev').setAttribute('aria-label', calendar.months ? 'Predošlý rok' : 'Predošlý mesiac');
  $('#calNext').setAttribute('aria-label', calendar.months ? 'Ďalší rok' : 'Ďalší mesiac');
  $('#calGrid').hidden = calendar.months;
  $('.cal__week').hidden = calendar.months;
  $('#calMonths').hidden = !calendar.months;
  if (calendar.months) {
    renderCalendarMonths();
    return;
  }
  const grid = $('#calGrid');
  grid.innerHTML = '';
  const selected = psalm.day;
  const today = todayKey();
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // pondelok = 0
  const days = new Date(year, month + 1, 0).getDate();
  for (let i = 0; i < offset; i += 1) grid.appendChild(document.createElement('span'));
  for (let d = 1; d <= days; d += 1) {
    const date = new Date(year, month, d);
    const key = dateKey(date);
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'cal__day';
    cell.textContent = String(d);
    cell.classList.toggle('is-sun', date.getDay() === 0);
    cell.classList.toggle('is-today', key === today);
    cell.classList.toggle('is-selected', key === selected);
    cell.onclick = () => pickCalendarDay(key);
    grid.appendChild(cell);
  }
}

/** Mriežka 12 mesiacov – ťuknutím na názov mesiaca. */
function renderCalendarMonths() {
  const box = $('#calMonths');
  box.innerHTML = '';
  const now = new Date();
  const selected = psalm.day || '';
  MONTHS.forEach((name, index) => {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'cal__month';
    cell.textContent = name;
    cell.classList.toggle('is-today', calendar.year === now.getFullYear() && index === now.getMonth());
    cell.classList.toggle('is-selected', selected.slice(0, 6)
      === `${calendar.year}${String(index + 1).padStart(2, '0')}`);
    cell.onclick = () => {
      calendar.month = index;
      calendar.months = false;
      renderCalendar();
    };
    box.appendChild(cell);
  });
}

function pickCalendarDay(key) {
  $('#calDialog').close();
  setPsalmDay(key);
  loadPsalm();
}

function setPsalmDay(day) {
  psalm.day = day;
  const iso = `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6, 8)}`;
  $('#psalmDate').dataset.value = iso;
  $('#psalmDateText').textContent = formatPsalmDay(iso);
  $$('#psalmQuick [data-day]').forEach((chip) => {
    const key = chip.dataset.day === 'today' ? todayKey()
      : chip.dataset.day === 'tomorrow' ? dateKey(new Date(Date.now() + 86400000))
        : nextSundayKey();
    chip.classList.toggle('is-active', key === day);
  });
}

function renderPsalmResult() {
  const box = $('#psalmResult');
  const parsed = psalm.parsed;
  box.innerHTML = '';
  $('#psalmSave').disabled = !psalm.song;
  $('#psalmPlay').disabled = !psalm.song;
  $('#psalmAddSet').disabled = !psalm.song;
  if (!parsed) return;

  if (!parsed.psalms.length) {
    box.innerHTML = '<p class="field__warn">Na tejto stránke sa nenašiel responzóriový žalm. '
      + 'Pozri si načítaný text nižšie – podľa neho sa dá hľadanie doladiť.</p>';
    return;
  }

  for (const item of parsed.psalms) {
    const card = document.createElement('div');
    card.className = 'psalmcard';
    card.innerHTML = `
      <div class="psalmcard__head">
        <span class="psalmcard__ref">${item.reference || 'Responzóriový žalm'}</span>
        <span class="psalmcard__feast">${[parsed.dateLabel, parsed.feast].filter(Boolean).join(' · ')}</span>
      </div>
      <div class="psalmcard__refrain">${item.lines.join('<br>')}</div>`;
    box.appendChild(card);
  }

  const note = document.createElement('p');
  note.className = 'hint';
  // Názov piesne je zvýraznený (a0.1.30).
  const name = document.createElement('strong');
  name.className = 'psalmnote__name';
  name.textContent = `„${psalm.song.title}“`;
  if (parsed.psalms.length > 1) {
    note.append(`Nájdené ${parsed.psalms.length} žalmy – uložia sa ako jedna pieseň `, name,
      ', každý ako samostatná sloha.');
  } else {
    note.append('Uloží sa ako pieseň ', name, ' do zbierky Žalmy.');
  }
  box.appendChild(note);
}

async function loadPsalm() {
  const button = $('#psalmLoad');
  const error = $('#psalmError');
  button.disabled = true;
  button.textContent = 'Načítavam…';
  error.hidden = true;
  psalm.parsed = null;
  psalm.song = null;
  renderPsalmResult();

  try {
    const html = await loadLiturgyPage(psalm.day);
    const parsed = parsePsalmPage(html, { date: psalm.day });
    psalm.parsed = parsed;
    psalm.song = parsed.psalms.length ? psalmSong(parsed) : null;
    $('#psalmRaw').textContent = parsed.lines.join('\n');
    $('#psalmRawBox').hidden = false;
    renderPsalmResult();
  } catch (failure) {
    error.textContent = failure.message;
    error.hidden = false;
    $('#psalmRawBox').hidden = true;
  } finally {
    button.disabled = false;
    button.textContent = 'Načítať žalm';
  }
}

async function savePsalm() {
  if (!psalm.song) return;
  const song = psalm.song;
  await store.putSongs([song]);
  writeSongFile(song);
  const others = state.songs.filter((item) => item.folder === song.folder && item.id !== song.id).length;
  await store.putFolder({ name: song.folder, system: '', count: others + 1, updatedAt: Date.now() });
  await reloadLibrary();
  toast(`Žalm uložený: „${song.title}“`, 'ok');
}

/** Neuložený žalm ako dočasná pieseň setu (pozri addPsalmToSet). */
function tempPsalmSong() {
  const song = { ...psalm.song, id: `docasny:${psalm.song.id}`, temporary: true };
  tempSongs.set(song.id, song);
  return song;
}

/**
 * „▶ Premietať“ (od a0.1.29) – ako pri piesni: žalm (neuložený) pridá
 * na koniec setu a premietanie prepne rovno naň.
 */
function playPsalm() {
  if (!psalm.song) return;
  const song = tempPsalmSong();
  $('#psalmDialog').close();
  playSong(song);
}

/**
 * Pridá žalm do setu bez uloženia medzi žalmy. V sete zostane (aj po
 * reštarte – ukladá sa so setom), kým ho organista zo setu neodoberie.
 */
function addPsalmToSet() {
  if (!psalm.song) return;
  const song = tempPsalmSong();
  if (addToSet(song.id)) $('#psalmDialog').close();
}

// ---------------------------------------------------------------- editor

/** Odkiaľ sa editor otvoril – po uložení sa tam vrátime. */
let editorReturn = 'library';

function openEditor(song, from = 'library') {
  editorReturn = from;
  editor.open(song || null);
  setView('editor');
}

/**
 * Úprava piesne priamo z premietania: keď je v texte chyba, dá sa opraviť
 * hneď a natrvalo. Premietanie sa počas úpravy neruší – televízor ukazuje
 * ďalej pôvodný text a na „Premietanie“ svieti červená bodka.
 * Po uložení sa premietanie vráti na tú istú pieseň.
 */
function editCurrentSong() {
  const song = currentSong();
  if (!song) {
    toast('Najprv vyber pieseň.', 'warn');
    return;
  }
  if (song.temporary) {
    toast('Túto pieseň (žalm) najprv ulož do knižnice.', 'warn');
    return;
  }
  openEditor(song, 'live');
}

/** Po úprave z premietania nahradí pieseň v zozname jej novou podobou. */
function refreshLiveSong(song, replacedId) {
  const index = state.live.songs.findIndex((item) => item.id === (replacedId || song.id));
  if (index >= 0) state.live.songs[index] = song;
  state.live.verseIndex = Math.min(state.live.verseIndex, song.verses.length - 1);
  verseScreens.key = '';
  renderLive();
}

function setupEditor() {
  editor = createEditor({
    getFolders: () => state.folders,
    getSongs: () => state.songs,
    getSettings: () => state.settings,
    toast,
    onSave: async (song, replacedId) => {
      if (replacedId) {
        // Pieseň sa premenovala alebo presunula do inej zbierky – starý súbor
        // v priečinku s piesňami treba zmazať, inak by sa vrátila pri štarte.
        const previous = songById(replacedId);
        if (previous) removeSongFile(previous);
        state.set.items = state.set.items.map((id) => (id === replacedId ? song.id : id));
      }

      // Knižnicu v pamäti (state.songs) už máme celú, takže sa rovno zapíše
      // ona – bez toho, aby si natívna časť najprv musela prečítať a zlúčiť
      // to, čo je uložené. Práve to bol hlavný dôvod, prečo uloženie jednej
      // piesne pri väčšej knižnici trvalo aj niekoľko sekúnd.
      const withoutOld = replacedId
        ? state.songs.filter((item) => item.id !== replacedId)
        : state.songs;
      const existingIndex = withoutOld.findIndex((item) => item.id === song.id);
      const nextSongs = existingIndex >= 0
        ? withoutOld.map((item, index) => (index === existingIndex ? song : item))
        : [...withoutOld, song];
      state.songs = nextSongs.sort(compareSongs);
      // Presun do inej zbierky: uložené sety a premietanie prejdú na nové id.
      if (replacedId) await remapSongIds(new Map([[replacedId, song.id]]));

      const others = state.songs.filter((item) => item.folder === song.folder && item.id !== song.id).length;
      const folder = {
        name: song.folder,
        system: (state.folders.find((item) => item.name === song.folder) || {}).system
          || (song.number ? song.system : ''),
        count: others + 1,
        updatedAt: Date.now(),
      };
      state.folders = state.folders.filter((item) => item.name !== folder.name)
        .concat(folder)
        .sort((a, b) => a.name.localeCompare(b.name, 'sk'));

      // Najprv súbor piesne (malý, rýchly) a rozhranie; celá knižnica sa do
      // úložiska zapíše až o chvíľu (store.replaceLibraryLater) – inak
      // organista po ťuknutí na „Uložiť“ 1–2 s nevidel žiadnu odozvu.
      const stored = writeSongFile(song);
      renderFolders();
      renderSongList();
      renderSetList();
      renderSavedSets();
      // Pieseň môže byť v premietaní (aj keď sa práve nepremieta) – úprava
      // z Knižnice alebo Setu sa tam musí prejaviť hneď, nielen po návrate
      // z premietania (a0.2.5).
      refreshLiveSongs();
      toast(stored
        ? `Pieseň „${song.title}“ uložená do zbierky ${song.folder}.`
        : `Pieseň „${song.title}“ uložená.`, 'ok');
      store.replaceLibraryLater(state.songs, state.folders, {
        onError: (error) => toast(`Knižnicu sa nepodarilo uložiť: ${error.message}`, 'warn'),
      });
      if (editorReturn === 'live') {
        editorReturn = 'library';
        setView('live');
        refreshLiveSong(song, replacedId);
      }
    },
    onDelete: async (song) => {
      editorReturn = 'library';
      await deleteSong(song);
      setView('library');
    },
    onClose: () => {
      const back = editorReturn;
      editorReturn = 'library';
      setView(back === 'live' && state.live.songs.length ? 'live' : 'library');
    },
  });
}

// ------------------------------------------------------------------- set

const CURRENT_SET_BACKUP_ID = 'aktualny-set-zaloha';
const CURRENT_SET_BACKUP_NAME = 'Aktuálny set (zálohovaný)';
let lastSetBackupKey = null;
// Kým sa pri štarte nepokúsime zálohu obnoviť, nesmie sa prepisovať: prvé
// vykreslenie (ešte prázdneho) setu by ju inak zmazalo skôr, než sa obnoví.
let setBackupReady = false;
// Počas načítania priečinka s piesňami pri štarte – set je už vtedy
// obnovený, len niektoré jeho piesne ešte nemusia byť načítané.
let songsLoading = false;
/** Kým organista sám neprepne záložku, úvodnú stránku vyberá appka podľa setu. */
let startViewAuto = true;

/** Úvodná stránka: s pripraveným setom Premietanie, s prázdnym Knižnica. */
function showStartView() {
  if (!startViewAuto) return;
  setView(state.set.items.length ? 'live' : 'library');
  renderLive();
}

/**
 * Rozpracovaný set sa priebežne zálohuje medzi uložené sety pod pevným id –
 * keby appka počas jeho prípravy spadla, pri ďalšom spustení sa z tejto
 * zálohy obnoví (pozri restoreCurrentSetBackup v main()). Prázdny set zálohu
 * zase zmaže, aby v uložených setoch nezostala zastaraná.
 */
async function persistCurrentSetBackup() {
  if (!setBackupReady) return;
  const key = JSON.stringify(state.set.items);
  if (key === lastSetBackupKey) return;
  lastSetBackupKey = key;

  const existing = state.sets.find((item) => item.id === CURRENT_SET_BACKUP_ID);
  if (!state.set.items.length) {
    if (!existing) return;
    state.sets = state.sets.filter((item) => item.id !== CURRENT_SET_BACKUP_ID);
    removeSetFile(existing);
    await store.deleteSet(CURRENT_SET_BACKUP_ID);
    return;
  }
  const backup = {
    id: CURRENT_SET_BACKUP_ID,
    name: CURRENT_SET_BACKUP_NAME,
    items: state.set.items.slice(),
    inline: inlineSongsFor(state.set.items),
    updatedAt: Date.now(),
  };
  const index = state.sets.findIndex((item) => item.id === CURRENT_SET_BACKUP_ID);
  if (index >= 0) state.sets[index] = backup; else state.sets.push(backup);
  await store.putSet(backup);
  writeSetFile(backup);
}

/**
 * Pri štarte (a po neskoršom povolení prístupu k súborom) obnoví rozpracovaný
 * set zo zálohy – ak appka spadla, reštartovala sa alebo sa preinštalovala.
 */
function restoreCurrentSetBackup() {
  setBackupReady = true;
  if (state.set.items.length) return;
  const backup = state.sets.find((item) => item.id === CURRENT_SET_BACKUP_ID);
  if (!backup || !backup.items.length) return;
  state.set = { id: null, name: 'Nový set', items: backup.items.slice() };
  lastSetBackupKey = JSON.stringify(state.set.items);
  renderSetList();
  renderSongList();
  toast('Obnovený rozpracovaný set zo zálohy.', 'ok');
}

function isInSet(songId) {
  return state.set.items.includes(songId);
}

// ------------------------------------------------ zamknuté piesne v sete
// Zamknutá pieseň (a0.2.9) v sete ostane, kým ju organista neodomkne: nedá
// sa odobrať (✕, švihnutie, kôš v premietaní, „Odobrať zo setu“),
// Vyprázdniť ju nechá a pri otvorení uloženého setu sa pridá na koniec.
// Dá sa len preradiť. Zoznam id je v nastaveniach (settings.lockedSongs).

const LOCK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
const UNLOCK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/></svg>';

function lockedSongIds() {
  return Array.isArray(state.settings.lockedSongs) ? state.settings.lockedSongs : [];
}

function isLocked(songId) {
  return lockedSongIds().includes(songId);
}

function setLockedSongIds(ids) {
  state.settings = saveSettings({ ...state.settings, lockedSongs: [...new Set(ids)] });
}

function toggleLock(songId) {
  const song = songById(songId);
  const locked = isLocked(songId);
  setLockedSongIds(locked ? lockedSongIds().filter((id) => id !== songId) : [...lockedSongIds(), songId]);
  renderSetList();
  renderSetColumn();
  renderSongList();
  toast(locked
    ? `Odomknuté: ${song ? song.title : 'pieseň'}`
    : `Zamknuté v sete: ${song ? song.title : 'pieseň'} – ostane tam, kým ju neodomkneš.`, 'ok');
}

function warnLocked(songId) {
  const song = songById(songId);
  toast(`„${song ? song.title : 'Pieseň'}“ je v sete zamknutá – najprv ju odomkni.`, 'warn');
}

/** @returns {boolean} true, ak pieseň pribudla; false, ak už v sete bola */
function addToSet(songId, { silent } = {}) {
  const song = songById(songId);
  if (!song) return false;
  if (isInSet(songId)) {
    if (!silent) toast(`„${song.title}“ už v sete je.`, 'warn');
    return false;
  }
  state.set.items.push(songId);
  renderSetList();
  renderSongList();
  if (!silent) toast(`Pridané: ${song.title}`, 'ok');
  return true;
}

function removeFromSet(index) {
  if (isLocked(state.set.items[index])) {
    warnLocked(state.set.items[index]);
    return;
  }
  state.set.items.splice(index, 1);
  renderSetList();
  renderSongList();
}

/** Odoberie pieseň zo setu podľa jej id (tlačidlo „✓ V sete“ v knižnici). */
function removeSongFromSet(songId) {
  const index = state.set.items.indexOf(songId);
  if (index < 0) return false;
  if (isLocked(songId)) {
    warnLocked(songId);
    return false;
  }
  const song = songById(songId);
  removeFromSet(index);
  toast(`Odobraté zo setu: ${song ? song.title : 'pieseň'}`, 'ok');
  return true;
}

function moveInSet(index, delta) {
  const target = index + delta;
  if (target < 0 || target >= state.set.items.length) return;
  const [item] = state.set.items.splice(index, 1);
  state.set.items.splice(target, 0, item);
  // Animácia presunu (FLIP): zapamätá sa poloha riadkov, prekreslí sa
  // a riadky sa plynulo dosunú z pôvodného miesta na nové. Presunutá pieseň
  // sa navyše krátko rozsvieti – inak len preblikla a nebolo vidno, že sa
  // niečo stalo.
  const box = $('#setList');
  const before = new Map([...box.querySelectorAll('.setrow')]
    .map((row) => [row.dataset.id, row.getBoundingClientRect().top]));
  renderSetList();
  box.querySelectorAll('.setrow').forEach((row) => {
    const old = before.get(row.dataset.id);
    if (old === undefined || !row.animate) return;
    const dy = old - row.getBoundingClientRect().top;
    const moved = row.dataset.id === item;
    if (!dy && !moved) return;
    // Presúvaná pieseň ide ponad ostatné (grid položka – z-index stačí).
    if (moved) row.style.zIndex = '2';
    const anim = row.animate([
      { transform: `translateY(${dy}px)`, ...(moved ? { boxShadow: 'inset 0 0 0 3px var(--accent)' } : {}) },
      { transform: 'translateY(0)', ...(moved ? { boxShadow: 'inset 0 0 0 3px var(--accent)', offset: 0.7 } : {}) },
      ...(moved ? [{ transform: 'translateY(0)', boxShadow: 'inset 0 0 0 0 transparent' }] : []),
    ], { duration: moved ? 480 : 200, easing: 'ease-out' });
    if (moved) anim.onfinish = () => { row.style.zIndex = ''; };
  });
}

// Zelená v záložke Set = pieseň vybraná v premietaní; obnovuje sa pri
// každom prekreslení premietania, nielen pri zmene setu.
// Značka „Premieta sa“ (a0.2.11) = pieseň, ktorej sloha je práve na TV
// (nie pri čiernej obrazovke).
function updateSetActive() {
  const playing = state.live.fromSet ? currentSong() : null;
  const onAir = screenBlank() ? null : state.live.air;
  $$('#setList .setpos').forEach((pos) => {
    const id = state.set.items[Number(pos.textContent) - 1];
    pos.classList.toggle('is-active', !!(playing && playing.id === id));
  });
  $$('#setList .setrow').forEach((row) => {
    row.classList.toggle('is-active', !!(playing && playing.id === row.dataset.id));
    const live = !!(onAir && onAir.song.id === row.dataset.id);
    row.classList.toggle('is-onair', live);
    const badge = $('.setrow__onair', row);
    if (!badge) return;
    badge.hidden = !live;
    if (!live) return;
    const verse = (airSong() || onAir.song).verses[onAir.verseIndex];
    let label = '';
    if (verse) {
      const { verses } = airSong() || onAir.song;
      const head = verseHead(verses, onAir.verseIndex);
      label = verse.type === 'chorus' ? 'Refrén' : `${verses[head].label}. sloha`;
      if (verse.continued) label += `, ${onAir.verseIndex - head + 1}. časť`;
    }
    $('.setrow__onairtext', badge).textContent = label || 'Na TV';
  });
}

function renderSetList() {
  persistCurrentSetBackup();
  const box = $('#setList');
  $('#setCount').textContent = String(state.set.items.length);
  $('#setNameInput').value = state.set.name;
  box.innerHTML = '';

  if (!state.set.items.length) {
    box.innerHTML = `<div class="empty">
      <h3>Set je prázdny</h3>
      <p>Pridaj piesne v Knižnici tlačidlom „+ Do setu“.</p></div>`;
    syncSetToLive();
    return;
  }

  const playing = state.live.fromSet ? currentSong() : null;
  state.set.items.forEach((id, index) => {
    const song = songById(id);
    const row = document.createElement('div');
    row.className = 'setrow';
    row.dataset.id = id;
    row.classList.toggle('is-active', !!(playing && playing.id === id));
    const missingTitle = songsLoading ? 'Načítavam pieseň…' : 'Pieseň sa nenašla';
    const sub = song
      ? [song.folder, pluralVerses(song.verses.filter((verse) => !verse.continued).length), song.temporary ? 'neuložený (len v sete)' : '']
        .filter(Boolean).join(' · ')
      : id;
    row.innerHTML = `
      <div class="draghandle" title="Chyť a presuň" aria-hidden="true">⠿</div>
      <div class="song__num">${song && song.number ? songLabel(song) : '—'}</div>
      <div class="setrow__body">
        <div class="song__title"></div>
        <div class="setrow__subline">
          <div class="song__sub"></div>
          <span class="setrow__onair" hidden title="Táto sloha sa práve premieta"><span class="setrow__onairtext"></span></span>
        </div>
      </div>
      <div class="setrow__tools">
        <button class="btn btn--icon" data-up title="Hore"${index === 0 ? ' disabled' : ''}>▲</button>
        <button class="btn btn--icon" data-down title="Dole"${index === state.set.items.length - 1 ? ' disabled' : ''}>▼</button>
        <button class="btn btn--icon btn--lock" data-lock></button>
        <button class="btn btn--icon btn--danger" data-del title="Odobrať">✕</button>
      </div>`;
    const locked = isLocked(id);
    row.classList.toggle('is-locked', locked);
    const lockBtn = $('[data-lock]', row);
    lockBtn.innerHTML = locked ? LOCK_ICON : UNLOCK_ICON;
    lockBtn.classList.toggle('is-on', locked);
    lockBtn.title = locked ? 'Zamknutá – ťuknutím odomkneš' : 'Zamknúť v sete (nedá sa odobrať)';
    lockBtn.setAttribute('aria-pressed', String(locked));
    lockBtn.onclick = () => toggleLock(id);
    // ✕ zmizne, ale miesto si nechá, aby tlačidlá v riadkoch stáli pod sebou.
    $('[data-del]', row).style.visibility = locked ? 'hidden' : '';
    $('.song__title', row).textContent = song ? song.title : missingTitle;
    $('.song__sub', row).textContent = sub;
    $('[data-up]', row).onclick = () => moveInSet(index, -1);
    $('[data-down]', row).onclick = () => moveInSet(index, 1);
    $('[data-del]', row).onclick = () => removeFromSet(index);
    $('.draghandle', row).addEventListener('pointerdown', (event) => startSetDrag(event, row));
    row.addEventListener('pointerdown', (event) => startSetSwipe(event, row, index));
    row.onclick = (event) => {
      if (event.target.closest('button, .draghandle')) return;
      if (row.dataset.swiped) return;
      if (!song) return;
      // Ťuknutie na pieseň = detail piesne (ako v Knižnici); premieta sa
      // tlačidlom „▶ Premietať“ v detaile.
      openSongPreview(song);
    };
    box.appendChild(row);
    // Poradové číslo stojí vľavo mimo boxu a pri presúvaní či švihaní sa
    // nehýbe (od a0.1.35) – v mriežke má pevný riadok, piesne idú za sebou.
    const pos = document.createElement('div');
    pos.className = 'setpos';
    pos.style.gridRow = String(index + 1);
    pos.textContent = String(index + 1);
    pos.classList.toggle('is-active', !!(playing && playing.id === id));
    box.appendChild(pos);
  });
  syncSetToLive();
  updateSetActive();
}

/**
 * Presúvanie piesne v sete prstom – chytí sa za úchyt ⠿ vľavo. Riadok ide
 * za prstom, ostatné sa odsúvajú (presúva sa priamo DOM uzol, aby sa
 * ťahanie neprerušilo prekreslením). Poradie sa zapíše až po pustení.
 */
function startSetDrag(event, row) {
  event.preventDefault();
  const box = $('#setList');
  const startY = event.clientY;
  let offset = 0;
  row.classList.add('is-dragging');
  const move = (moveEvent) => {
    const others = [...box.querySelectorAll('.setrow')].filter((item) => item !== row);
    const before = others.find((item) => {
      const rect = item.getBoundingClientRect();
      return moveEvent.clientY < rect.top + rect.height / 2;
    }) || null;
    if (row.nextElementSibling !== before) {
      const oldTop = row.offsetTop;
      box.insertBefore(row, before);
      offset += row.offsetTop - oldTop;
    }
    row.style.transform = `translateY(${moveEvent.clientY - startY - offset}px)`;
  };
  const end = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', end);
    window.removeEventListener('pointercancel', end);
    row.classList.remove('is-dragging');
    row.style.transform = '';
    const order = [...box.querySelectorAll('.setrow')].map((item) => item.dataset.id).filter(Boolean);
    if (order.join('|') !== state.set.items.join('|')) state.set.items = order;
    renderSetList();
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
}

/**
 * Potiahnutie piesne v sete do strany ju odoberie (od a0.1.35). Riadok ide za
 * prstom, pod ním sa ukáže červený pás s košom; po pustení za tretinou šírky
 * (alebo rýchlym švihnutím) odletí, zoznam sa zatiahne a pieseň sa odoberie.
 * Inak sa vráti na miesto. Zvislý pohyb nechá zoznam normálne posúvať.
 */
function startSetSwipe(event, row, index) {
  if (event.button > 0 || event.target.closest('button, .draghandle')) return;
  if (isLocked(row.dataset.id)) {
    // Zamknutá pieseň sa švihnutím neodoberie – len upozornenie a ťuknutie
    // po potiahnutí neotvorí detail piesne.
    const x0 = event.clientX;
    const y0 = event.clientY;
    const lockedMove = (e) => {
      if (Math.abs(e.clientX - x0) > 30 && Math.abs(e.clientX - x0) > Math.abs(e.clientY - y0)) {
        row.dataset.swiped = '1';
        setTimeout(() => { delete row.dataset.swiped; }, 350);
        warnLocked(row.dataset.id);
        lockedEnd();
      }
    };
    const lockedEnd = () => {
      window.removeEventListener('pointermove', lockedMove);
      window.removeEventListener('pointerup', lockedEnd);
      window.removeEventListener('pointercancel', lockedEnd);
    };
    window.addEventListener('pointermove', lockedMove);
    window.addEventListener('pointerup', lockedEnd);
    window.addEventListener('pointercancel', lockedEnd);
    return;
  }
  const box = $('#setList');
  const startX = event.clientX;
  const startY = event.clientY;
  let dx = 0;
  let swiping = false;
  let bg = null;
  let last = { x: startX, t: event.timeStamp };
  let speed = 0;
  const cleanup = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', end);
    window.removeEventListener('pointercancel', cancel);
  };
  const move = (moveEvent) => {
    if (moveEvent.pointerId !== event.pointerId) return;
    dx = moveEvent.clientX - startX;
    const dy = moveEvent.clientY - startY;
    if (!swiping) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { cleanup(); return; }
      if (Math.abs(dx) < 12) return;
      swiping = true;
      row.classList.add('is-swiping');
      bg = document.createElement('div');
      bg.className = 'setswipe';
      bg.innerHTML = '<span class="setswipe__label">🗑 Odobrať</span>';
      bg.style.top = `${row.offsetTop}px`;
      bg.style.left = `${row.offsetLeft}px`;
      bg.style.height = `${row.offsetHeight}px`;
      box.insertBefore(bg, row);
    }
    const dt = moveEvent.timeStamp - last.t;
    if (dt > 0) speed = (moveEvent.clientX - last.x) / dt;
    last = { x: moveEvent.clientX, t: moveEvent.timeStamp };
    bg.classList.toggle('is-right', dx > 0);
    bg.classList.toggle('is-armed', Math.abs(dx) > row.offsetWidth / 3);
    row.style.transform = `translateX(${dx}px)`;
    // Časť riadku za okrajom stĺpca sa oreže, aby neprekryla poradové čísla.
    row.style.clipPath = dx < 0 ? `inset(0 0 0 ${-dx}px)` : `inset(0 ${dx}px 0 0)`;
  };
  const finish = (remove) => {
    cleanup();
    if (!swiping) return;
    row.dataset.swiped = '1';
    setTimeout(() => { delete row.dataset.swiped; }, 350);
    row.classList.remove('is-swiping');
    row.classList.add('is-settling');
    if (!remove) {
      row.style.transform = '';
      row.style.clipPath = '';
      row.style.opacity = '';
      setTimeout(() => { row.classList.remove('is-settling'); bg.remove(); }, 220);
      return;
    }
    const direction = dx > 0 ? 1 : -1;
    const away = row.offsetWidth + 40;
    row.style.transform = `translateX(${direction * away}px)`;
    row.style.clipPath = direction < 0 ? `inset(0 0 0 ${away}px)` : `inset(0 ${away}px 0 0)`;
    row.style.opacity = '0';
    setTimeout(() => {
      // Zatiahnutie medzery: riadok aj červený pás sa zmrštia na nulu.
      const height = row.offsetHeight;
      for (const node of [row, bg]) {
        node.style.height = `${height}px`;
        node.style.minHeight = '0';
      }
      row.classList.add('is-collapsing');
      bg.classList.add('is-collapsing');
      requestAnimationFrame(() => {
        row.style.height = '0px';
        row.style.marginTop = '-8px';
        row.style.paddingTop = row.style.paddingBottom = '0px';
        row.style.borderWidth = '0px';
        bg.style.height = '0px';
        bg.style.opacity = '0';
      });
      setTimeout(() => {
        const song = songById(state.set.items[index]);
        removeFromSet(index);
        toast(`Odobraté zo setu: ${song ? song.title : 'pieseň'}`, 'ok');
      }, 200);
    }, 200);
  };
  const end = () => {
    const width = row.offsetWidth;
    const fling = Math.abs(speed) > 0.8 && Math.abs(dx) > 80 && Math.sign(speed) === Math.sign(dx);
    finish(Math.abs(dx) > width / 3 || fling);
  };
  const cancel = () => finish(false);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', cancel);
}

/**
 * Premietanie je hlavná stránka a ukazuje pripravený set. Každá zmena setu
 * (pridanie z knižnice, poradie, odobratie, načítanie uloženého setu) sa
 * hneď prenesie aj do premietania – hraná pieseň pritom zostane vybraná.
 * Keď sa premieta niečo mimo setu (žalm „Premietať teraz“), set to neprepíše.
 */
function syncSetToLive() {
  if (state.live.songs.length && !state.live.fromSet) return;
  const songs = state.set.items.map(songById).filter(Boolean);
  const ids = songs.map((song) => song.id).join('|');
  if (state.live.fromSet && ids === state.live.songs.map((song) => song.id).join('|')) return;
  const current = currentSong();
  const wasEmpty = !state.live.songs.length;
  let index = current ? songs.findIndex((song) => song.id === current.id) : -1;
  state.live.songs = songs;
  state.live.fromSet = true;
  if (wasEmpty) {
    // Nový set sa začína čiernou obrazovkou – text sa objaví, až keď chce
    // organista. Ak na TV ešte svieti sloha (set sa vyprázdnil a znovu
    // naplnil), zostáva, kým sa neťukne na inú.
    if (!state.live.air) state.live.blank = true;
    index = 0;
  }
  if (index < 0) {
    index = Math.min(state.live.songIndex, songs.length - 1);
    state.live.verseIndex = 0;
  }
  state.live.songIndex = Math.max(0, index);
  if (!songs.length) state.live.verseIndex = 0;
  renderLive();
}

function renderSavedSets() {
  const box = $('#savedSets');
  $('#savedSetsCount').textContent = String(state.sets.length);
  box.innerHTML = '';
  if (!state.sets.length) {
    box.innerHTML = '<p class="hint">Zatiaľ nemáš uložený žiadny set.</p>';
    return;
  }
  for (const saved of state.sets) {
    const row = document.createElement('div');
    row.className = 'savedset';
    const date = new Date(saved.updatedAt).toLocaleDateString('sk-SK');
    row.innerHTML = `<div><strong>${saved.name}</strong><span class="song__sub">${pluralSongs(saved.items.length)} · ${date}</span></div>`;
    const open = document.createElement('button');
    open.className = 'btn';
    open.textContent = 'Otvoriť';
    open.onclick = () => {
      const items = saved.items.slice();
      for (const id of lockedSongIds()) if (state.set.items.includes(id) && !items.includes(id)) items.push(id);
      state.set = { id: saved.id, name: saved.name, items };
      renderSetList();
      renderSongList();
      $('#savedSetsDialog').close();
      toast(`Načítaný set „${saved.name}“`, 'ok');
    };
    const remove = document.createElement('button');
    remove.className = 'btn btn--danger';
    remove.textContent = 'Zmazať';
    remove.onclick = async () => {
      if (!await askConfirm(`Zmazať set „${saved.name}“?`, { ok: 'Zmazať', danger: true })) return;
      removeSetFile(saved);
      await store.deleteSet(saved.id);
      await reloadLibrary();
    };
    row.append(open, remove);
    box.appendChild(row);
  }
}

async function saveCurrentSet() {
  if (!state.set.items.length) {
    toast('Set je prázdny.', 'warn');
    return;
  }
  const name = $('#setNameInput').value.trim() || 'Set bez názvu';
  const existing = state.sets.find((item) => normalize(item.name) === normalize(name));

  // Rovnaký názov prepíše pôvodný set (po potvrdení), iný názov uloží nový.
  if (existing && !await askConfirm(`Set s názvom „${existing.name}“ už existuje. Chceš ho prepísať?`, { ok: 'Prepísať' })) return;

  const set = {
    id: existing ? existing.id : `set-${Date.now()}`,
    name,
    items: state.set.items.slice(),
    inline: inlineSongsFor(state.set.items),
    updatedAt: Date.now(),
  };
  await store.putSet(set);
  state.set.id = set.id;
  state.set.name = set.name;
  await reloadLibrary();
  const stored = writeSetFile(set);
  toast(existing
    ? `Set „${set.name}“ prepísaný${stored ? ' aj v priečinku' : ''}.`
    : `Set „${set.name}“ uložený${stored ? ' aj do priečinka' : ''}.`, 'ok');
}

// -------------------------------------------------------- rýchly výber čísla

/**
 * Zadané číslo hľadá ako predponu, nie presnú zhodu – „25“ tak nájde aj 250,
 * 251, 252…, presná zhoda (ak existuje) je vždy prvá. Uľahčuje to písanie na
 * číselnej klávesnici, kde sa píše po jednej číslici.
 */
function quickMatches(value) {
  const raw = String(value || '').trim();
  if (!raw) return [];
  const asNumber = parseNumber(raw);
  if (asNumber) {
    const prefix = String(parseInt(asNumber.number, 10));
    const target = Number(prefix);
    return state.songs
      .filter((song) => song.number
        && String(parseInt(song.number, 10)).startsWith(prefix)
        && (!asNumber.system || song.system === asNumber.system))
      .sort((a, b) => {
        const an = parseInt(a.number, 10);
        const bn = parseInt(b.number, 10);
        if (an === target && bn !== target) return -1;
        if (bn === target && an !== target) return 1;
        return an - bn;
      });
  }
  return searchSongs(state.songs, raw);
}

// -------------------------------------------------------------- živý režim

function currentSong() {
  return state.live.songs[state.live.songIndex] || null;
}

function currentVerse() {
  const song = currentSong();
  return song ? song.verses[state.live.verseIndex] || null : null;
}

function startLive(ids, index = 0) {
  const songs = ids.map(songById).filter(Boolean);
  if (!songs.length) {
    toast('Najprv pridaj aspoň jednu pieseň.', 'warn');
    return;
  }
  state.live = {
    songs,
    songIndex: Math.min(index, songs.length - 1),
    verseIndex: 0,
    // Premietanie začína čierno, aby sa text objavil až keď organista chce.
    blank: state.settings.blankOnStart,
    // Na TV zostáva doterajšia sloha, kým sa neťukne na novú.
    air: state.live.air,
    // Spustené z pripraveného setu (nie jedna pieseň z náhľadu) – zmeny
    // počas premietania sa potom prenášajú aj do setu (syncLiveToSet).
    fromSet: ids === state.set.items,
  };
  setView('live');
  renderLive();
}

/**
 * Zmeny bežiaceho setu (rýchly výber čísla, pridanie, poradie, odobratie)
 * zostanú natrvalo v pripravenom sete – aj po odchode z premietania.
 * Pri premietaní jednej piesne mimo setu sa nová pieseň do setu len pridá.
 */
function syncLiveToSet(added) {
  if (state.live.fromSet) {
    state.set.items = state.live.songs.map((song) => song.id);
  } else if (added && !isInSet(added.id)) {
    state.set.items.push(added.id);
  } else {
    return;
  }
  renderSetList();
  renderSongList();
}

/**
 * Na televízor ide vybraná sloha. Toto je jediné miesto, kde sa mení to, čo
 * sa premieta – prepnutie piesne (set, číslo piesne, šípky piesní, úpravy
 * setu) mení len výber a na TV zostáva doterajšia sloha.
 */
function putOnAir() {
  const song = currentSong();
  state.live.air = song ? { song, verseIndex: state.live.verseIndex } : null;
}

/**
 * Premietanie prejde na vybranú (1.) slohu: pri čiernej obrazovke ostane
 * čierna a sloha je pripravená, inak sa hneď ukáže na TV (a0.2.16).
 */
function putFirstVerseOnAir() {
  const blank = screenBlank();
  putOnAir();
  state.live.blank = blank;
}

/** Je vybraná sloha tá, ktorá je práve na televízore? */
function isOnAir(songId, verseIndex) {
  const air = state.live.air;
  return !!air && air.song.id === songId && air.verseIndex === verseIndex;
}

/** Ide na TV práve čierna obrazovka? (aj keď ešte nebola premietnutá žiadna sloha) */
function screenBlank() {
  return state.live.blank || !airSong();
}

/** Premietaná pieseň – po úprave v editore jej aktuálna podoba z premietania. */
function airSong() {
  const air = state.live.air;
  if (!air) return null;
  return state.live.songs.find((song) => song.id === air.song.id) || air.song;
}

function selectVerse(index) {
  const song = currentSong();
  if (!song) return;
  state.live.verseIndex = Math.max(0, Math.min(index, song.verses.length - 1));
  putOnAir();
  // Aj ťuknutie na už vybranú slohu posunie náhľady späť na ňu – organista
  // si ich mohol medzitým odscrollovať (a0.2.19).
  verseScreens.force = true;
  renderLive();
}

function stepVerse(delta) {
  const song = currentSong();
  if (!song) return;
  // Vybraná pieseň ešte nie je na TV – „Ďalšia sloha“ premietne najprv vybranú.
  if (delta > 0 && !(state.live.air && state.live.air.song.id === song.id)) {
    selectVerse(state.live.verseIndex);
    return;
  }
  // Šípky slôh neprechádzajú do inej piesne (od a0.2.8) – na prvej / poslednej
  // slohe sú vypnuté, pieseň sa mení v stĺpci SET.
  const next = state.live.verseIndex + delta;
  if (next < 0 || next >= song.verses.length) return;
  state.live.verseIndex = next;
  putOnAir();
  renderLive();
}

function stepSong(delta) {
  const next = state.live.songIndex + delta;
  if (next < 0 || next >= state.live.songs.length) return;
  state.live.songIndex = next;
  state.live.verseIndex = 0;
  putFirstVerseOnAir();
  renderLive();
}

/** Čierna obrazovka – výber slohy zostáva nezmenený. */
function toggleBlank(force) {
  state.live.blank = force === undefined ? !screenBlank() : !!force;
  // Prvé „Zobraziť text“ (na TV ešte nič nebolo) premietne vybranú slohu.
  if (!state.live.blank && !state.live.air) putOnAir();
  renderLive();
}

const jump = { system: '', search: false, picked: null };

/**
 * @param {boolean} [force]
 * @param {{ search?: boolean }} [options] search = klávesnica len píše do
 *   poľa hľadania v Knižnici (a0.2.14), bez vlastného zoznamu piesní.
 */
/** true = používateľ prepol hľadanie na bežnú klávesnicu (do odchodu z poľa). */
let searchAbc = false;

/** Hľadá sa skôr číslom? Všetky piesne a zbierka s číslovaním (JKS, LS). */
function searchPrefersNumbers() {
  if (!state.activeFolder) return true;
  const folder = state.folders.find((item) => item.name === state.activeFolder);
  return Boolean(folder && folder.system);
}

function toggleJumpPanel(force, { search = false } = {}) {
  const panel = $('#jumpPanel');
  const open = force === undefined ? panel.hidden : force;
  panel.hidden = !open;
  jump.search = open && search;
  panel.classList.toggle('is-search', jump.search);
  $('#jumpToggle').classList.toggle('is-open', open && !jump.search);
  $('#searchKbd').classList.toggle('is-open', jump.search);
  document.body.classList.toggle('is-jumping', open);
  document.body.classList.toggle('is-kbdsearch', jump.search);
  if (open) {
    $('#jumpValue').textContent = '';
    jump.picked = null;
    renderJump();
  }
}

/**
 * Nájdené piesne v paneli s číslom piesne. Tlačidlá vpravo od klávesnice
 * („+ Do setu“, „▶ Premietať“, a0.2.17) pracujú s vybranou piesňou –
 * predvolene prvou (presnou zhodou); ťuknutím sa dá vybrať iná, zmena
 * čísla vyberie znova prvú.
 */
function renderJump({ keepPick = false } = {}) {
  const box = $('#jumpResults');
  const value = $('#jumpValue').textContent;
  const query = `${jump.system} ${value}`.trim();
  const matches = value ? quickMatches(query).slice(0, 8) : [];
  // Zmena čísla / číselníka vyberie znova prvú (presnú) zhodu.
  if (!keepPick || !matches.some((song) => song.id === jump.picked)) jump.picked = matches.length ? matches[0].id : null;
  box.innerHTML = '';
  if (value && !matches.length) box.innerHTML = '<p class="hint">Žiadna zhoda.</p>';
  for (const song of matches) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quickhit';
    button.classList.toggle('is-picked', song.id === jump.picked);
    const mark = isInSet(song.id) ? '<span class="quickhit__in">✓ v sete</span>' : '';
    button.innerHTML = `<span class="quickhit__num">${songLabel(song) || '—'}</span>
      <span class="quickhit__title">${song.title}</span>${mark}<span class="quickhit__folder">${song.folder}</span>`;
    button.onclick = () => {
      jump.picked = song.id;
      renderJump({ keepPick: true });
    };
    box.appendChild(button);
  }
  renderJumpActions();
}

function jumpPickedSong() {
  return jump.picked ? songById(jump.picked) : null;
}

function renderJumpActions() {
  const song = jumpPickedSong();
  const inSet = !!song && isInSet(song.id);
  const add = $('#jumpAdd');
  add.disabled = !song || inSet;
  add.classList.toggle('is-in', inSet);
  $('#jumpAddLabel').textContent = inSet ? '✓ V sete' : '+ Do setu';
  $('#jumpPlay').disabled = !song;
}

/** „+ Do setu“: pridá vybranú pieseň na koniec setu, panel ostane otvorený. */
function addFromJump() {
  const song = jumpPickedSong();
  if (!song) return;
  addToSet(song.id);
  $('#jumpValue').textContent = '';
  renderJump();
}

/** „▶ Premietať“: rovnako ako v detaile piesne (playSong). */
function playFromJump() {
  const song = jumpPickedSong();
  if (!song) return;
  toggleJumpPanel(false);
  playSong(song);
}

// --------------------------------- stĺpec so setom v premietaní (vľavo)

/** Zbierka a číslo každej piesne bežiaceho setu; hraná je zvýraznená. */
function renderSetColumn() {
  const box = $('#setCol');
  if (!box) return;
  box.innerHTML = '';
  if (!state.live.songs.length) {
    box.innerHTML = '<div class="setcol__empty">Prázdny</div>';
    return;
  }
  state.live.songs.forEach((song, index) => {
    const item = document.createElement('button');
    item.type = 'button';
    const current = index === state.live.songIndex;
    item.className = 'setitem';
    item.classList.toggle('is-current', current);
    item.classList.toggle('is-onair', !screenBlank() && airSong().id === song.id);
    item.title = song.title;
    const sys = document.createElement('span');
    sys.className = 'setitem__sys';
    const num = document.createElement('span');
    num.className = 'setitem__num';
    if (song.number) {
      sys.textContent = song.system || song.folder || '';
      num.textContent = String(song.number);
    } else {
      sys.textContent = song.folder || '';
      num.textContent = song.title;
      num.classList.add('setitem__num--text');
    }
    item.dataset.id = song.id;
    item.append(sys, num);
    if (isLocked(song.id)) {
      item.classList.add('is-locked');
      const lock = document.createElement('span');
      lock.className = 'setitem__lock';
      lock.innerHTML = LOCK_ICON;
      item.appendChild(lock);
    }
    item.addEventListener('pointerdown', (event) => startSetColumnDrag(event, item));
    item.addEventListener('contextmenu', (event) => event.preventDefault());
    item.onclick = () => {
      if (setColumnDrag.justDropped) return;
      selectLiveSongById(song.id);
    };
    box.appendChild(item);
  });
  const current = box.children[state.live.songIndex];
  if (current && state.view === 'live') current.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/**
 * Presúvanie piesní v stĺpci SET prstom. Stĺpec sa normálne posúva a ťuknutie
 * preskočí na pieseň, preto sa ťahanie zapne až podržaním prsta (~0,35 s).
 * Na šírku sa ťahá zvisle, na výšku (vodorovný pás) vodorovne. Hraná pieseň
 * zostane vybraná; keď premietanie ukazuje set, nové poradie sa zapíše aj
 * do setu (syncLiveToSet).
 */
/** Ťuknutie na pieseň v stĺpci SET – vyberie ju (TV sa nemení). */
function selectLiveSongById(id) {
  const index = state.live.songs.findIndex((song) => song.id === id);
  if (index < 0 || index === state.live.songIndex) return;
  state.live.songIndex = index;
  // Návrat na pieseň s vybranou (premietanou alebo pripravenou) slohou:
  // vyberie sa tá a náhľady sa na ňu posunú (a0.2.19). Iné piesne začínajú
  // 1. slohou – vybraná je vždy len jedna sloha jednej piesne.
  const air = state.live.air;
  state.live.verseIndex = air && air.song.id === id ? air.verseIndex : 0;
  renderLive();
}

const setColumnDrag = { justDropped: false };
let hundredsFrame = 0;

const TRASH_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h12M3 12h8M3 18h6"/><circle cx="17.5" cy="16.5" r="5"/><path d="M15 16.5h5"/></svg>';

/**
 * Kôš, ktorý sa pri podržaní piesne v stĺpci SET ukáže vedľa nej (na šírku
 * vpravo, na výšku pod ňou) a ide s prstom. Pustenie nad ním pieseň odoberie.
 */
function setTrash() {
  let trash = $('#setTrash');
  if (!trash) {
    trash = document.createElement('div');
    trash.id = 'setTrash';
    trash.className = 'settrash';
    trash.innerHTML = `${TRASH_ICON}<span>Odobrať zo setu</span>`;
    trash.hidden = true;
    document.body.appendChild(trash);
  }
  return trash;
}

function startSetColumnDrag(event, item) {
  if (event.button > 0) return;
  const box = $('#setCol');
  const horizontal = getComputedStyle(box).flexDirection === 'row';
  const pos = (e) => (horizontal ? e.clientX : e.clientY);
  const startX = event.clientX;
  const startY = event.clientY;
  const pointerId = event.pointerId;
  let dragging = false;
  let offset = 0;
  let start = 0;
  let overTrash = false;
  const trash = setTrash();
  const colRect = box.getBoundingClientRect();

  // Kôš je na šírku vpravo od stĺpca, na výšku pod pásom; ide s prstom.
  // Poloha sa berie z políčka piesne (nie zo súradníc prsta) – na tablete
  // sa súradnice dotyku s rozložením stránky nižšie rozchádzali a kôš bol
  // tým nižšie, čím nižšie bola pieseň (a0.2.8).
  const placeTrash = () => {
    const rect = item.getBoundingClientRect();
    if (horizontal) {
      trash.style.left = `${Math.max(8, Math.min(window.innerWidth - trash.offsetWidth - 8, rect.left + (rect.width - trash.offsetWidth) / 2))}px`;
      trash.style.top = `${colRect.bottom + 14}px`;
    } else {
      trash.style.left = `${colRect.right + 14}px`;
      trash.style.top = `${Math.max(8, Math.min(window.innerHeight - trash.offsetHeight - 8, rect.top + (rect.height - trash.offsetHeight) / 2))}px`;
    }
  };
  const canRemove = !isLocked(item.dataset.id);
  const inTrash = (x, y) => canRemove && (horizontal ? y > colRect.bottom + 4 : x > colRect.right + 4);

  const blockScroll = (touchEvent) => { if (dragging) touchEvent.preventDefault(); };
  const timer = setTimeout(() => {
    dragging = true;
    start = lastPos;
    item.classList.add('is-dragging');
    box.classList.add('is-sorting');
    // Kôš má rovnakú veľkosť ako políčko piesne.
    trash.style.width = `${item.offsetWidth}px`;
    trash.style.height = `${item.offsetHeight}px`;
    trash.style.borderRadius = getComputedStyle(item).borderRadius;
    trash.hidden = !canRemove;
    trash.classList.remove('is-over');
    placeTrash();
    if (navigator.vibrate) navigator.vibrate(15);
  }, 220);
  let lastPos = pos(event);
  let lastX = event.clientX;
  let lastY = event.clientY;

  const move = (moveEvent) => {
    if (moveEvent.pointerId !== pointerId) return;
    lastPos = pos(moveEvent);
    lastX = moveEvent.clientX;
    lastY = moveEvent.clientY;
    if (!dragging) {
      // Prst sa pohol skôr, než ťahanie začalo – je to posúvanie stĺpca.
      if (Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) > 10) finish(false);
      return;
    }
    moveEvent.preventDefault();
    overTrash = inTrash(lastX, lastY);
    trash.classList.toggle('is-over', overTrash);
    item.classList.toggle('is-removing', overTrash);
    if (overTrash) return;
    const others = [...box.children].filter((other) => other !== item);
    const before = others.find((other) => {
      const rect = other.getBoundingClientRect();
      return horizontal ? lastPos < rect.left + rect.width / 2 : lastPos < rect.top + rect.height / 2;
    }) || null;
    if (item.nextElementSibling !== before) {
      const old = horizontal ? item.offsetLeft : item.offsetTop;
      box.insertBefore(item, before);
      offset += (horizontal ? item.offsetLeft : item.offsetTop) - old;
    }
    const shift = lastPos - start - offset;
    item.style.transform = horizontal ? `translateX(${shift}px)` : `translateY(${shift}px)`;
    placeTrash();
  };

  const finish = (commit) => {
    clearTimeout(timer);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', cancel);
    item.removeEventListener('touchmove', blockScroll);
    if (!dragging) return;
    dragging = false;
    trash.hidden = true;
    trash.classList.remove('is-over');
    item.classList.remove('is-dragging', 'is-removing');
    box.classList.remove('is-sorting');
    item.style.transform = '';
    // Klik, ktorý príde hneď po pustení, nemá preskočiť na pieseň.
    setColumnDrag.justDropped = true;
    setTimeout(() => { setColumnDrag.justDropped = false; }, 50);
    const order = [...box.children].map((child) => child.dataset.id);
    // Prst sa nepohol – bolo to len dlhšie ťuknutie, nie presúvanie
    // (a0.2.16; predtým sa také ťuknutie zahodilo).
    const still = Math.hypot(lastX - startX, lastY - startY) <= 10;
    if (commit && still && !overTrash) {
      renderSetColumn();
      selectLiveSongById(item.dataset.id);
      return;
    }
    if (commit && overTrash) removeLiveSong(item.dataset.id);
    else if (commit) reorderLiveSongs(order);
    else renderSetColumn();
  };
  const up = (upEvent) => { if (upEvent.pointerId === pointerId) finish(true); };
  const cancel = (cancelEvent) => { if (cancelEvent.pointerId === pointerId) finish(false); };

  item.addEventListener('touchmove', blockScroll, { passive: false });
  window.addEventListener('pointermove', move, { passive: false });
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', cancel);
}

/** Nové poradie piesní v premietaní (podľa id); hraná pieseň zostane vybraná. */
function reorderLiveSongs(order) {
  const songs = state.live.songs;
  if (order.join('|') === songs.map((song) => song.id).join('|')) {
    renderSetColumn();
    return;
  }
  const current = currentSong();
  const byId = new Map(songs.map((song) => [song.id, song]));
  state.live.songs = order.map((id) => byId.get(id)).filter(Boolean);
  if (current) state.live.songIndex = Math.max(0, state.live.songs.indexOf(current));
  renderLive();
  syncLiveToSet();
}

/**
 * Odobratie piesne zo setu v premietaní (pustenie na kôš). Hraná pieseň
 * zostane vybraná; keď sa odoberá práve ona, vyberie sa tá, ktorá prišla na
 * jej miesto. Na TV zostáva doterajšia sloha (air sa nemení).
 */
function removeLiveSong(songId) {
  if (isLocked(songId)) { warnLocked(songId); renderSetColumn(); return; }
  const songs = state.live.songs;
  const index = songs.findIndex((song) => song.id === songId);
  if (index < 0) { renderSetColumn(); return; }
  const removed = songs[index];
  const current = currentSong();
  state.live.songs = songs.filter((song) => song.id !== songId);
  if (current && current.id !== songId) {
    state.live.songIndex = Math.max(0, state.live.songs.indexOf(current));
  } else {
    state.live.songIndex = Math.min(index, Math.max(0, state.live.songs.length - 1));
    state.live.verseIndex = 0;
  }
  if (!state.live.fromSet) {
    state.set.items = state.set.items.filter((id) => id !== songId);
    renderSetList();
    renderSongList();
  }
  renderLive();
  syncLiveToSet();
  toast(`Odobraté zo setu: ${removed.title}`, 'ok');
}

function renderLive() {
  const song = currentSong();
  const verse = currentVerse();
  // Čierna obrazovka: pripravená sloha („kurzor“) je vždy v zobrazenej
  // piesni – po prepnutí piesne jej vybraná (1.) sloha (a0.2.21). Pri
  // premietaní sa prepnutím piesne TV nemení.
  if (song && screenBlank() && (!state.live.air || state.live.air.song.id !== song.id)) {
    state.live.blank = true;
    putOnAir();
  }
  updateSetActive();

  $('#liveTitle').textContent = song ? song.title
    : 'Set je prázdny – pridaj piesne v Knižnici';
  $('#liveNumber').textContent = song ? songLabel(song) : '';
  $('#liveEdit').disabled = !song;
  $('#blankBtn').disabled = !song && !state.live.air;
  renderSetColumn();
  $('#prevSong').disabled = state.live.songIndex === 0;
  $('#nextSong').disabled = state.live.songIndex >= state.live.songs.length - 1;
  $('#prevSongLabel').textContent = state.live.songIndex > 0
    ? state.live.songs[state.live.songIndex - 1].title : '';
  $('#nextSongLabel').textContent = state.live.songIndex < state.live.songs.length - 1
    ? state.live.songs[state.live.songIndex + 1].title : '';

  const blankButton = $('#blankBtn');
  const blank = screenBlank();
  blankButton.classList.toggle('is-on', blank);
  blankButton.querySelector('.bigbtn__icon').textContent = blank ? '▶' : '◼';
  blankButton.querySelector('.bigbtn__label').textContent = blank ? 'ZOBRAZIŤ TEXT' : 'ZASTAVIŤ';

  const grid = $('#verseGrid');
  grid.innerHTML = '';
  if (song) {
    song.verses.forEach((item, index) => {
      const button = document.createElement('button');
      button.className = `versebtn versebtn--${item.type}`;
      // Zvýraznená je sloha, ktorá je na TV – v inej piesni nie je zvýraznené nič.
      button.classList.toggle('is-active', isOnAir(song.id, index));
      const short = verseTag(song.verses, index);
      button.classList.toggle('is-continued', !!item.continued);
      button.innerHTML = `<span class="versebtn__num">${short}</span>
        <span class="versebtn__hint">${(item.lines[0] || '').slice(0, 28)}</span>`;
      button.setAttribute('aria-label', `${VERSE_TYPES[item.type] ? VERSE_TYPES[item.type].label : 'Sloha'} ${item.continued ? short : item.label}`);
      button.onclick = () => selectVerse(index);
      grid.appendChild(button);
    });
  }

  renderVerseScreens();

  // Len v rámci piesne; „Ďalšia sloha“ ostane zapnutá, kým vybraná pieseň
  // nie je na TV (prvé ťuknutie ju premietne).
  const songOnAir = !!(song && state.live.air && state.live.air.song.id === song.id);
  $('#prevVerse').disabled = !song || state.live.verseIndex === 0;
  $('#nextVerse').disabled = !song || (songOnAir && state.live.verseIndex >= song.verses.length - 1);

  publish();
}

// ------------------------------------------- obrazovky slôh v živom režime

const verseScreens = { key: '', items: [], scrolledTo: '', force: false };

/** Podľa čoho sa pozná, že sa obrazovky slôh musia prekresliť. */
function verseScreensKey(song) {
  if (!song) return '';
  const look = [
    state.settings.theme, state.settings.fontScale, state.settings.fontMin, state.settings.fontMax,
    state.settings.header, state.settings.showVerseLabel, state.settings.verseNumberInline,
    state.settings.uppercase, state.settings.lineSpacing, state.settings.layout,
    (state.settings.folderLook || {})[song.folder] || null,
  ];
  return JSON.stringify([song.id, song.verses.map((verse) => [verse.type, verse.label, !!verse.continued, verse.lines.join('|')]), look]);
}

/** 12.3 → „12,3“, 12 → „12“ (slovenská desatinná čiarka). */
function formatPercent(value) {
  return String(Math.round(value * 10) / 10).replace('.', ',');
}

/**
 * Sloha po slohe ako malé obrazovky pod sebou. Ťuknutím sa sloha premietne,
 * práve premietaná má červený rámik.
 */
function renderVerseScreens() {
  const box = $('#verseScreens');
  if (!box) return;
  const song = currentSong();
  const key = verseScreensKey(song);
  if (key === verseScreens.key) {
    updateVerseScreens();
    return;
  }
  verseScreens.key = key;
  verseScreens.items = [];
  box.innerHTML = '';
  if (!song) return;

  song.verses.forEach((verse, index) => {
    const item = document.createElement('button');
    item.className = `vscreen vscreen--${verse.type}${verse.continued ? ' is-continued' : ''}`;
    item.type = 'button';
    const label = verseTag(song.verses, index);
    const name = VERSE_TYPES[verse.type] ? VERSE_TYPES[verse.type].label : 'Sloha';
    item.setAttribute('aria-label', `${name} ${verse.continued ? label : verse.label}`);
    item.innerHTML = `<div class="vscreen__label">${label}<span class="vscreen__size"></span><span class="vscreen__size vscreen__px"></span></div>
      <div class="vscreen__frame"><div class="vscreen__screen"></div></div>`;
    // Pod číslom slohy veľkosť použitého písma – v % výšky plochy s textom,
    // rovnako ako „Najmenšie / Najväčšie písmo“ v nastaveniach.
    const sizeBox = item.querySelector('.vscreen__size');
    const pxBox = item.querySelector('.vscreen__px');
    const display = createDisplay(item.querySelector('.vscreen__screen'), {
      onFit: (percent, px1080) => {
        sizeBox.textContent = percent == null ? '' : `${formatPercent(percent)} %`;
        sizeBox.title = 'Veľkosť písma v % výšky plochy s textom';
        pxBox.textContent = px1080 == null ? '' : `${px1080} px`;
        pxBox.title = 'Veľkosť písma v pixeloch na televízore 1920 × 1080';
      },
    });
    display.render(displayState({
      song, verse, blank: false, settings: state.settings, position: '',
    }));
    item.onclick = () => selectVerse(index);
    box.appendChild(item);
    verseScreens.items.push(item);
  });
  updateVerseScreens();
}

/**
 * Zvýraznenie vybranej slohy a rámik okolo tej premietanej. Vybraná sloha sa
 * posunie navrch zoznamu, aby pod ňou bolo vidno aj tú nasledujúcu. Posúva
 * sa len pri zmene výberu – napr. čierna obrazovka zoznam neposunie späť,
 * keď si ho organista medzitým sám posunul.
 */
function updateVerseScreens() {
  const live = state.view === 'live' && !screenBlank();
  const song = currentSong();
  const box = $('#verseScreens');
  const target = `${verseScreens.key}#${state.live.verseIndex}`;
  // force (a0.2.19): ťuknutie na slohu posunie aj na už vybranú; plynulo,
  // keď je to tá istá pieseň (a0.2.20 – predtým vynulovanie skákalo bez animácie).
  const scroll = (target !== verseScreens.scrolledTo || verseScreens.force) && state.view === 'live';
  verseScreens.force = false;
  const sameSong = verseScreens.scrolledTo && verseScreens.scrolledTo.startsWith(`${verseScreens.key}#`);
  verseScreens.items.forEach((item, index) => {
    const selected = index === state.live.verseIndex;
    item.classList.toggle('is-selected', !!song && isOnAir(song.id, index));
    item.classList.toggle('is-live', live && !!song && isOnAir(song.id, index));
    if (selected && scroll && box) {
      const top = box.scrollTop + item.getBoundingClientRect().top - box.getBoundingClientRect().top;
      box.scrollTo({ top, behavior: sameSong ? 'smooth' : 'auto' });
      verseScreens.scrolledTo = target;
    }
  });
}

// ------------------------------------------------------------- publikovanie

function publish() {
  // Na TV ide premietaná sloha (state.live.air), nie vybraná pieseň.
  const song = airSong();
  const verse = song ? song.verses[Math.min(state.live.air.verseIndex, song.verses.length - 1)] || null : null;
  const index = song ? state.live.songs.findIndex((item) => item.id === song.id) : -1;
  const payload = displayState({
    song,
    verse,
    blank: screenBlank() || !verse,
    settings: state.settings,
    position: index >= 0 && state.live.songs.length > 1 ? `${index + 1}/${state.live.songs.length}` : '',
  });
  // V aplikácii pre Android chodí stav na druhú obrazovku natívne; miestny
  // prenos cez localStorage by ten istý stav doručil ešte raz a s oneskorením.
  if (!isNative) bus.send(payload);
  net.send(payload);
  nativeBus.send(payload);
  cast.send(payload);
  updateVerseScreens();
  updatePresentingIndicator();
}

// -------------------------------------------- hodiny a batéria (vrchný panel)

let batteryPercent = null;
let batteryCharging = false;

/** Ikonka batérie (a0.1.32): naplnenie podľa percent, blesk pri nabíjaní. */
function batteryIcon(percent, charging) {
  const width = Math.max(1.5, Math.round((percent / 100) * 17 * 10) / 10);
  const bolt = charging
    ? '<path class="battery__bolt" d="M12.6 3.2 8.4 10.4h3.2l-1 5.4 4.4-7.4h-3.3z"/>'
    : '';
  return `<svg class="battery__icon" viewBox="0 0 26 19" aria-hidden="true">
    <rect x="1" y="2" width="21" height="15" rx="3" fill="none" stroke="currentColor" stroke-width="2"/>
    <rect x="23" y="7" width="2.5" height="5" rx="1" fill="currentColor"/>
    <rect class="battery__fill" x="3" y="4" width="${width}" height="11" rx="1.5"/>
    ${bolt}
  </svg>`;
}

function renderClock() {
  const time = new Date().toLocaleTimeString('sk-SK', { hour: '2-digit', minute: '2-digit' });
  $$('.statusbar__time').forEach((el) => { el.textContent = time; });
}

function renderBatteryDisplay() {
  $$('.statusbar__battery').forEach((el) => {
    el.hidden = batteryPercent === null;
    el.innerHTML = batteryPercent === null ? ''
      : `${batteryIcon(batteryPercent, batteryCharging)}<span>${batteryPercent} %</span>`;
    el.title = batteryCharging ? 'Nabíja sa' : '';
    // 20 % a menej: výrazne červené (ikonka, percentá aj pozadie) – a0.1.32.
    el.classList.toggle('is-low', batteryPercent !== null && batteryPercent <= 20 && !batteryCharging);
    el.classList.toggle('is-charging', batteryPercent !== null && batteryCharging);
  });
}

/** V appke sa číta cez natívny most, v prehliadači skúsi Battery Status API (ak ho má). */
async function refreshBattery() {
  if (isNative) {
    const level = call('batteryLevel');
    batteryPercent = typeof level === 'number' && level >= 0 ? level : null;
    batteryCharging = call('batteryCharging') === true;
  } else if (navigator.getBattery) {
    try {
      const battery = await navigator.getBattery();
      batteryPercent = Math.round(battery.level * 100);
      batteryCharging = Boolean(battery.charging);
    } catch {
      batteryPercent = null;
    }
  }
  renderBatteryDisplay();
}

/** Čas a percento batérie sú vždy vidno vo vrchnom paneli aj v premietaní. */
function startStatusBar() {
  renderClock();
  refreshBattery();
  setInterval(renderClock, 30 * 1000);
  // Nabíjačka sa má prejaviť hneď (inak zostane červená až minútu) – a0.1.33.
  setInterval(refreshBattery, 5 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshBattery(); });
}

function renderDisplayStatus({ connected, name }) {
  state.display = { connected, name };
  // V hlavičke len ikonka: zelená = pripojená, červená preškrtnutá = nie je.
  const icon = $('#displayStatus');
  icon.classList.toggle('is-on', connected);
  icon.classList.toggle('is-off', !connected);
  icon.title = connected
    ? `Druhá obrazovka: ${name || 'pripojená'}`
    : 'Druhá obrazovka nie je pripojená – ťukni pre nastavenia zobrazenia';
  icon.setAttribute('aria-label', icon.title);

  const detail = $('#displayDetail');
  if (detail) {
    detail.textContent = connected ? `Pripojený: ${name || 'televízor'}` : 'Televízor nie je pripojený';
    detail.className = connected ? 'badge badge--ok' : 'badge badge--warn';
  }
  publish();
}

/** Stav povolenia „Zobrazovať cez iné aplikácie“ (premietanie na pozadí). */
function renderBackgroundPresenting() {
  const allowed = !!call('canPresentInBackground');
  const badge = $('#bgPresentStatus');
  badge.textContent = allowed ? 'Povolené' : 'Nepovolené – premieta len otvorená appka';
  badge.className = allowed ? 'badge badge--ok' : 'badge badge--warn';
  $('#bgPresentAllow').textContent = allowed ? 'Zmeniť povolenie' : 'Povoliť premietanie na pozadí';
}

function renderNetStatus(status) {
  const badge = $('#netStatus');
  badge.hidden = !status.available;
  if (status.available) {
    badge.textContent = status.screens
      ? `Obrazovka cez sieť: ${status.screens === 1 ? '1 pripojená' : `${status.screens} pripojené`}`
      : 'Obrazovka cez sieť: pripravená';
    badge.className = status.screens ? 'badge badge--ok' : 'badge';
  }

  const hint = $('#netHint');
  const list = $('#netAddresses');
  const screens = $('#netScreens');
  if (!hint) return;

  if (!status.available) {
    hint.innerHTML = 'Táto možnosť funguje, keď je aplikácia spustená z priloženého servera '
      + '(<code>npm start</code>) v počítači na rovnakej sieti. Teraz je aplikácia otvorená '
      + 'zo statického hostingu alebo zo súboru, takže nemá cez čo posielať text na iné zariadenie. '
      + 'Použi Chromecast alebo tlačidlo <strong>Okno na TV</strong>.';
    list.innerHTML = '';
    screens.textContent = '';
    return;
  }

  hint.innerHTML = 'Na televízore alebo počítači pri televízore otvor v prehliadači túto adresu '
    + 'a daj ju na celú obrazovku. Text sa tam objaví okamžite a sám sa mení podľa toho, '
    + 'čo robíš na tablete. Obrazoviek môže byť aj viac naraz.';
  const port = status.port || location.port || 8080;
  const addresses = (status.addresses.length ? status.addresses : [location.hostname])
    .map((address) => `http://${address}:${port}/display.html`);
  list.innerHTML = '';
  for (const address of addresses) {
    const row = document.createElement('div');
    row.className = 'netaddr__row';
    const code = document.createElement('code');
    code.className = 'netaddr__url';
    code.textContent = address;
    const copy = document.createElement('button');
    copy.className = 'btn';
    copy.textContent = 'Kopírovať';
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(address);
        toast('Adresa skopírovaná.', 'ok');
      } catch {
        toast('Kopírovanie sa nepodarilo – prepíš adresu ručne.', 'warn');
      }
    };
    row.append(code, copy);
    list.appendChild(row);
  }
  screens.textContent = status.screens
    ? `Práve pripojené obrazovky: ${status.screens}`
    : 'Zatiaľ nie je pripojená žiadna obrazovka.';
}

/**
 * Tlačidlo na pripojenie Chromecastu sa z lišty odstránilo – premietanie sa
 * na tomto branchi rieši natívnou druhou obrazovkou. Cast API sa napriek
 * tomu môže pripojiť z nastavení (Application ID), preto stav aj naďalej
 * posielame na obrazovku, len bez samostatnej lišty.
 */
function renderCastStatus(status) {
  if (status.connected) publish();
}

function openDisplayWindow() {
  if (displayWindow && !displayWindow.closed) {
    displayWindow.focus();
    publish();
    return;
  }
  displayWindow = window.open('display.html', 'organista-display', 'width=1280,height=720');
  if (!displayWindow) {
    toast('Prehliadač zablokoval nové okno. Povoľ vyskakovacie okná.', 'warn');
    return;
  }
  setTimeout(publish, 600);
}

// ------------------------------------------------------------- nastavenia

let netPollTimer = null;

function watchNetStatus(active) {
  clearInterval(netPollTimer);
  netPollTimer = active ? setInterval(() => net.probe(), 5000) : null;
}

/** Posuvníky s najmenším a najväčším písmom. */
function renderFontLimits() {
  $('#fontMin').value = String(state.settings.fontMin);
  $('#fontMax').value = String(state.settings.fontMax);
  $('#fontMinValue').textContent = `${state.settings.fontMin} %`;
  $('#fontMaxValue').textContent = `${state.settings.fontMax} %`;
}

/**
 * Verzia aplikácie v nastaveniach. V Androide ju dá natívna časť
 * (versionName), v prehliadači sa prečíta z package.json – číslo sa tak
 * nezapisuje na ďalšie, štvrté miesto.
 */
async function renderAppVersion() {
  const node = $('#appVersion');
  if (!node) return;
  let version = isNative ? call('version') : '';
  if (!version) {
    try {
      const response = await fetch('package.json', { cache: 'no-store' });
      if (response.ok) version = (await response.json()).version || '';
    } catch {
      version = '';
    }
  }
  node.textContent = version || 'neznáma';
}

function renderSettings() {
  $('#castAppId').value = state.settings.castAppId;
  $('#themeSelect').value = state.settings.theme;
  $('#fontScale').value = String(state.settings.fontScale);
  $('#fontScaleValue').textContent = `${Math.round(state.settings.fontScale * 100)} %`;
  $('#lineSpacing').value = String(state.settings.lineSpacing);
  $('#lineSpacingValue').textContent = state.settings.lineSpacing.toFixed(2);
  renderFontLimits();
  renderLookSettings();
  $('#fadeSelect').value = String(state.settings.fade);
  $('#blankOnStart').checked = state.settings.blankOnStart;
  $('#uppercase').checked = state.settings.uppercase;
  $('#layoutMax').checked = state.settings.layout === 'max';
  $('#keepAwake').checked = state.settings.keepAwake;
  $('#defaultSystem').value = state.settings.defaultSystem;
  renderFolderAdmin();
}

function renderFolderAdmin() {
  const box = $('#folderAdmin');
  box.innerHTML = '';
  if (!state.folders.length) {
    box.innerHTML = '<p class="hint">Zatiaľ žiadne zbierky.</p>';
    return;
  }
  for (const folder of state.folders) {
    const row = document.createElement('div');
    row.className = 'savedset';
    row.innerHTML = `<div><strong>${folder.name}</strong>
      <span class="song__sub">${pluralSongs(folder.count || 0)}</span></div>`;
    const select = document.createElement('select');
    select.className = 'input input--small';
    for (const option of ['', 'JKS', 'LS']) {
      const node = document.createElement('option');
      node.value = option;
      node.textContent = option || 'bez čísel';
      node.selected = (folder.system || '') === option;
      select.appendChild(node);
    }
    select.onchange = async () => {
      const system = select.value;
      const songs = state.songs.filter((song) => song.folder === folder.name)
        .map((song) => ({
          ...song,
          system: song.number ? system : song.system,
          numberKey: song.number ? `${system}${parseInt(song.number, 10)}` : '',
        }));
      await store.putSongs(songs);
      await store.putFolder({ ...folder, system });
      await reloadLibrary();
      toast(`Zbierka ${folder.name}: číselník ${system || 'vypnutý'}`, 'ok');
    };
    const remove = document.createElement('button');
    remove.className = 'btn btn--danger';
    remove.textContent = 'Odstrániť';
    remove.onclick = async () => {
      const inFolder = state.songs.filter((song) => song.folder === folder.name);
      const extra = isNative && call('hasSongsFolder')
        ? `\n\nZmažú sa aj súbory v priečinku ${call('songsFolder')}/${folder.name}.` : '';
      if (!await askConfirm(`Odstrániť zbierku „${folder.name}“ z knižnice?${extra}`, { ok: 'Odstrániť', danger: true })) return;
      for (const song of inFolder) removeSongFile(song);
      await store.deleteFolder(folder.name);
      if (state.activeFolder === folder.name) state.activeFolder = null;
      await reloadLibrary();
      renderSettings();
    };
    row.append(select, remove);
    box.appendChild(row);
  }
}

const LOOK_OPTIONS = [
  ['Hlavička', [['headerNumber', 'číslo piesne'], ['headerTitle', 'názov piesne']]],
  ['Číslo slohy', [['showVerseLabel', 'v rohu obrazovky'], ['verseNumberInline', 'pred textom']]],
];

/** Zaškrtávatká Údajov → hodnoty nastavení a späť. */
function lookToChecks(look) {
  return {
    headerNumber: ['both', 'number'].includes(look.header),
    headerTitle: ['both', 'title'].includes(look.header),
    showVerseLabel: Boolean(look.showVerseLabel),
    verseNumberInline: Boolean(look.verseNumberInline),
  };
}
function checksToLook(checks) {
  const { headerNumber: number, headerTitle: title } = checks;
  return {
    header: number && title ? 'both' : number ? 'number' : title ? 'title' : 'none',
    showVerseLabel: checks.showVerseLabel,
    verseNumberInline: checks.verseNumberInline,
  };
}

/**
 * Časť „Údaje“ (a0.1.36): navrchu predvolené zaškrtávatká, pod nimi zoznam
 * zbierok so zaškrtávatkom „použiť vlastné“; po zaškrtnutí sa pod zbierkou
 * rozbalia jej vlastné nastavenia (`settings.folderLook[zbierka]`).
 */
function renderLookSettings() {
  const checks = lookToChecks(state.settings);
  for (const id of Object.keys(checks)) $(`#${id}`).checked = checks[id];
  const box = $('#folderLookList');
  box.innerHTML = '';
  const folderLook = state.settings.folderLook || {};
  if (!state.folders.length) {
    box.innerHTML = '<p class="hint">Zatiaľ žiadne zbierky.</p>';
    return;
  }
  for (const folder of state.folders) {
    const own = folderLook[folder.name];
    const item = document.createElement('div');
    item.className = 'folderlook';
    item.classList.toggle('is-open', Boolean(own));
    const head = document.createElement('label');
    head.className = 'check folderlook__head';
    head.innerHTML = '<input type="checkbox"> <strong></strong>';
    $('strong', head).textContent = folder.name;
    const toggle = $('input', head);
    toggle.checked = Boolean(own);
    toggle.onchange = () => setFolderLookOwn(folder.name, toggle.checked);
    item.appendChild(head);
    if (own) {
      const values = lookToChecks({ ...state.settings, ...own });
      const body = document.createElement('div');
      body.className = 'folderlook__body';
      for (const [title, options] of LOOK_OPTIONS) {
        const group = document.createElement('div');
        group.className = 'checkgroup';
        group.innerHTML = '<span class="checkgroup__title"></span>';
        $('.checkgroup__title', group).textContent = title;
        for (const [key, label] of options) {
          const row = document.createElement('label');
          row.className = 'check';
          row.innerHTML = '<input type="checkbox"> <span></span>';
          $('span', row).textContent = label;
          const input = $('input', row);
          input.checked = values[key];
          input.onchange = () => {
            values[key] = input.checked;
            const next = { ...(state.settings.folderLook || {}) };
            next[folder.name] = checksToLook(values);
            updateSettings({ folderLook: next });
          };
          group.appendChild(row);
        }
        body.appendChild(group);
      }
      item.appendChild(body);
    }
    box.appendChild(item);
  }
}

/** Zapne / vypne vlastné Údaje zbierky – začína sa od predvolených hodnôt. */
function setFolderLookOwn(name, on) {
  const folderLook = { ...(state.settings.folderLook || {}) };
  if (on) folderLook[name] = checksToLook(lookToChecks(state.settings));
  else delete folderLook[name];
  updateSettings({ folderLook });
  renderLookSettings();
}

function updateSettings(patch) {
  state.settings = saveSettings({ ...state.settings, ...patch });
  publish();
}

// ------------------------------------------------------------------- vstupy

/** Prispôsobí editor klávesnici; nastaví ju bindEvents (a0.2.24). */
let fitEditorToKeyboard = () => {};

function bindEvents() {
  // Odložený zápis knižnice (po uložení piesne) sa dokončí hneď, keď appka
  // ide na pozadie – Android ju potom môže kedykoľvek ukončiť.
  const flushLibrary = () => { store.flushLibrary().catch(() => {}); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushLibrary(); });
  window.addEventListener('pagehide', flushLibrary);

  // Klik/ťuknutie do poľa, kam sa píše, ho presunie navrch jeho scrollovanej
  // časti (sidebar, dialóg, editor) – aby ho na tablete nezakryla klávesnica
  // spolu s výsledkami vyhľadávania, ktoré sa zobrazujú pod ním.
  document.addEventListener('focusin', (event) => {
    const el = event.target;
    if (!el.matches || !el.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea')) return;
    requestAnimationFrame(() => el.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  });

  // Otvorený dialóg (napr. vyhľadávanie v sete počas premietania) sa pri
  // otvorení klávesnice posunie k vrchu viditeľnej plochy a skráti, aby bol
  // celý – aj to, čo sa práve vyhľadáva – vidno nad klávesnicou.
  if (window.visualViewport) {
    // Editor pri otvorenej klávesnici (a0.2.24): klávesnica zmenší len viditeľnú
    // plochu a stránka sa pod ňou posunie, takže hlavička odišla hore. Appka sa
    // preto zmenší presne na viditeľnú časť a posúva sa len zoznam slôh.
    const fitEditor = () => {
      const view = window.visualViewport;
      const { style } = document.body;
      const shrunk = state.view === 'editor' && Math.abs(view.scale - 1) < 0.01
        && window.innerHeight - view.height > 80;
      style.height = shrunk ? `${Math.floor(view.height)}px` : '';
      style.transform = shrunk && view.offsetTop > 0 ? `translateY(${Math.round(view.offsetTop)}px)` : '';
    };
    const keepVerseVisible = () => {
      const area = document.activeElement;
      const form = $('.editor__form');
      if (state.view !== 'editor' || !area || !form.contains(area)) return;
      const box = form.getBoundingClientRect();
      const rect = area.getBoundingClientRect();
      if (rect.top > box.bottom - 60 || rect.bottom < box.top + 30) form.scrollTop += rect.top - box.top - 8;
    };
    window.visualViewport.addEventListener('resize', () => { fitEditor(); keepVerseVisible(); });
    window.visualViewport.addEventListener('scroll', fitEditor);
    fitEditorToKeyboard = fitEditor;

    const repositionOpenDialog = () => {
      const dialog = $('dialog[open]');
      if (!dialog) return;
      const shrink = window.innerHeight - window.visualViewport.height;
      if (shrink > 80) {
        dialog.style.position = 'fixed';
        dialog.style.margin = '0 auto';
        dialog.style.top = `${Math.max(8, Math.round(window.visualViewport.offsetTop))}px`;
        dialog.style.maxHeight = `${Math.round(window.visualViewport.height - 16)}px`;
      } else {
        dialog.style.position = '';
        dialog.style.margin = '';
        dialog.style.top = '';
        dialog.style.maxHeight = '';
      }
    };
    window.visualViewport.addEventListener('resize', repositionOpenDialog);
    window.visualViewport.addEventListener('scroll', repositionOpenDialog);
  }

  $$('[data-goto]').forEach((node) => {
    node.onclick = async () => {
      startViewAuto = false;
      if (state.view === 'editor' && editor.isDirty()
        && !await askConfirm('Máš neuložené zmeny v piesni. Naozaj odísť bez uloženia?', { ok: 'Odísť' })) return;
      setView(node.dataset.goto);
      if (node.dataset.goto === 'live') {
        syncSetToLive();
        renderLive();
      }
      if (node.dataset.goto === 'settings') {
        renderSettings();
        net.probe();
      }
      watchNetStatus(node.dataset.goto === 'settings');
      publish();
    };
  });

  $('#searchInput').oninput = (event) => {
    state.query = event.target.value;
    renderSongList();
  };
  // „123“ pri vyhľadávaní otvorí tú istú číselnú klávesnicu ako v premietaní
  // (pieseň pridá do setu); pole samo má plnú klávesnicu na hľadanie názvu.
  // Od a0.2.14 „123“ len píše čísla do poľa hľadania (zoznam je Knižnica
  // sama) a ikonka klávesnice vedľa prepne na systémovú klávesnicu.
  $('#searchKbd').onclick = () => {
    if (jump.search) {
      toggleJumpPanel(false);
      return;
    }
    $('#searchInput').blur();
    toggleJumpPanel(true, { search: true });
  };
  const typeInSearch = () => {
    const input = $('#searchInput');
    toggleJumpPanel(false);
    // Pole mohlo mať inputmode „none“ (číselná klávesnica appky) – systémová
    // klávesnica sa ukáže až po novom zameraní s bežným režimom.
    input.inputMode = 'search';
    input.blur();
    searchAbc = true;
    input.focus();
    const end = input.value.length;
    try { input.setSelectionRange(end, end); } catch { /* type=search */ }
  };
  $('#searchAbc').onclick = typeInSearch;
  // Ťuknutie kamkoľvek mimo klávesnice a poľa hľadania ju zavrie (a0.2.14).
  document.addEventListener('pointerdown', (event) => {
    if ($('#jumpPanel').hidden) return;
    if (jump.search) {
      if (event.target.closest('#jumpPanel, #searchInput, #searchKbd, #searchAbc')) return;
      toggleJumpPanel(false);
      return;
    }
    // Panel Číslo piesne (a0.2.18): ťuknutie mimo neho ho zavrie a samo nič
    // neurobí – napr. v Premietaní by inak prepisovalo slohu na TV.
    if (event.target.closest('#jumpPanel, #jumpToggle')) return;
    toggleJumpPanel(false);
    const swallow = (click) => { click.preventDefault(); click.stopPropagation(); };
    document.addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(() => document.removeEventListener('click', swallow, { capture: true }), 700);
  }, true);
  $('#jumpAbc').onclick = typeInSearch;
  // Ťuknutie do textového poľa otvorí systémovú klávesnicu – číselná
  // klávesnica sa vtedy zavrie, aby nezostala schovaná pod ňou (a0.2.13).
  document.addEventListener('focusin', (event) => {
    const target = event.target;
    if (!target.matches || !target.matches('input, textarea')) return;
    if (target.closest('#jumpPanel') || $('#jumpPanel').hidden) return;
    if (target.id === 'searchInput' && jump.search) return;
    toggleJumpPanel(false);
  });
  // Ťuknutie do hľadania (a0.2.15): vo Všetkých piesňach a v zbierke
  // s číslovaním sa namiesto systémovej klávesnice otvorí číselná klávesnica
  // appky (inputmode „none“), inak bežná. ABC prepne na bežnú až do odchodu z poľa.
  $('#searchInput').addEventListener('pointerdown', () => {
    const input = $('#searchInput');
    if (searchAbc || !searchPrefersNumbers()) {
      input.inputMode = 'search';
      return;
    }
    input.inputMode = 'none';
    if (!jump.search) toggleJumpPanel(true, { search: true });
  });
  $('#searchInput').addEventListener('blur', () => {
    searchAbc = false;
  });
  $('#searchClear').onclick = () => {
    state.query = '';
    $('#searchInput').value = '';
    renderSongList();
  };

  // import priečinka / súborov
  $('#newSong').onclick = () => openEditor(null);
  $('#psalmBtn').onclick = () => {
    setPsalmDay(psalm.day || todayKey());
    $('#psalmDialog').showModal();
    if (!psalm.parsed) loadPsalm();
  };
  $('#psalmLoad').onclick = loadPsalm;
  $('#psalmSave').onclick = savePsalm;
  $('#psalmPlay').onclick = playPsalm;
  $('#psalmAddSet').onclick = addPsalmToSet;
  $('#psalmDate').onclick = openCalendar;
  $('#calPrev').onclick = () => moveCalendar(-1);
  $('#calNext').onclick = () => moveCalendar(1);
  $('#calToday').onclick = () => pickCalendarDay(todayKey());
  $('#calTitle').onclick = () => {
    calendar.months = !calendar.months;
    renderCalendar();
  };
  $$('#psalmQuick [data-day]').forEach((chip) => {
    chip.onclick = () => {
      const key = chip.dataset.day === 'today' ? todayKey()
        : chip.dataset.day === 'tomorrow' ? dateKey(new Date(Date.now() + 86400000))
          : nextSundayKey();
      setPsalmDay(key);
      loadPsalm();
    };
  });
  $('#importSongsFolder').onclick = async () => {
    if (call('hasSongsFolder')) {
      await loadSongsFolder({ full: true });
      return;
    }
    const result = await startNativeImport('songs');
    await syncSongsToFolder(result && result.filesInFolder);
  };
  // Úplné načítanie – súpis súborov sa nanovo zostaví zo všetkých súborov.
  $('#reloadSongsFolder').onclick = async () => {
    await loadSongsFolder({ full: true });
    // Tablet niekedy ohlási zmenu súboru skopírovaného z počítača až o chvíľu
    // (vtedy sa prečíta ešte starý obsah) – o pár sekúnd sa priečinok
    // prezrie ešte raz a čo sa medzitým zmenilo, sa načíta (a0.2.0).
    setTimeout(() => { loadSongsFolder(); }, 4000);
  };
  $('#pickFolder').onclick = () => {
    if (isNative) startNativeImport('pick');
    else $('#folderInput').click();
  };
  $('#liveEdit').onclick = editCurrentSong;
  $('#pickFiles').onclick = () => $('#fileInput').click();
  const handleFiles = async (files, folderName) => {
    if (!files || !files.length) return;
    $('#importInfo').textContent = 'Načítavam...';
    const result = await importFiles(files, {
      folderName,
      restore: true,
      onProgress: (done, total) => { $('#importInfo').textContent = `Načítavam ${done}/${total}...`; },
    });
    await reloadLibrary();
    // V Androide sa nové piesne hneď zapíšu do priečinka s piesňami, do
    // podpriečinka svojej zbierky – priečinok je úložisko knižnice.
    writeSongsToFolder(result.list);
    renderSettings();
    $('#importInfo').textContent = `Načítaných ${pluralSongs(result.songs)} z ${result.files} ${result.files === 1 ? 'súboru' : 'súborov'}.`;
    if (result.errors.length) {
      toast(`Načítaných ${pluralSongs(result.songs)}, ${result.errors.length} súborov s chybou.`, 'warn');
      console.warn('Chyby pri načítaní:', result.errors);
    } else {
      toast(`Načítaných ${pluralSongs(result.songs)}.`, 'ok');
    }
  };
  $('#folderInput').onchange = (event) => handleFiles(event.target.files);
  $('#fileInput').onchange = async (event) => {
    const name = await askText('Do ktorej zbierky uložiť tieto súbory?', 'Ostatné', { title: 'Zbierka', ok: 'Uložiť' });
    if (name === null) return;
    handleFiles(event.target.files, name.trim() || 'Ostatné');
  };

  const dropZone = document.body;
  dropZone.addEventListener('dragover', (event) => { event.preventDefault(); });
  dropZone.addEventListener('drop', async (event) => {
    event.preventDefault();
    const files = Array.from(event.dataTransfer.files || []);
    if (files.length) await handleFiles(files, 'Ostatné');
  });

  // set
  $('#setNameInput').oninput = (event) => { state.set.name = event.target.value; };
  $('#saveSet').onclick = saveCurrentSet;
  $('#openSavedSets').onclick = () => {
    renderSavedSets();
    $('#savedSetsDialog').showModal();
  };
  $('#clearSet').onclick = async () => {
    const keep = state.set.items.filter(isLocked);
    const question = keep.length
      ? 'Vyprázdniť aktuálny set? Zamknuté piesne v ňom ostanú, uložené sety zostanú zachované.'
      : 'Vyprázdniť aktuálny set? Uložené sety zostanú zachované.';
    if (state.set.items.length > keep.length && !await askConfirm(question, { ok: 'Vyprázdniť', danger: true })) return;
    state.set = { id: null, name: 'Nový set', items: keep };
    renderSetList();
    renderSongList();
  };

  // živý režim
  $('#prevVerse').onclick = () => stepVerse(-1);
  $('#nextVerse').onclick = () => stepVerse(1);
  $('#blankBtn').onclick = () => toggleBlank();
  $('#prevSong').onclick = () => stepSong(-1);
  $('#nextSong').onclick = () => stepSong(1);
  $('#openDisplay').onclick = openDisplayWindow;
  // rýchly skok na pieseň podľa čísla počas hrania
  $('#jumpToggle').onclick = () => toggleJumpPanel();
  $('#jumpClose').onclick = () => toggleJumpPanel(false);
  $('#jumpAdd').onclick = addFromJump;
  $('#jumpPlay').onclick = playFromJump;
  $$('#keypad [data-key]').forEach((key) => {
    key.onclick = () => {
      const digit = key.dataset.key;
      if (jump.search) {
        const input = $('#searchInput');
        if (digit === 'del') input.value = input.value.slice(0, -1);
        else if (digit === 'clr') input.value = '';
        else input.value += digit;
        state.query = input.value;
        renderSongList();
        return;
      }
      const node = $('#jumpValue');
      if (digit === 'del') node.textContent = node.textContent.slice(0, -1);
      else if (digit === 'clr') node.textContent = '';
      else node.textContent = (node.textContent + digit).slice(0, 4);
      renderJump();
    };
  });
  $$('#jumpSystem [data-system]').forEach((button) => {
    button.onclick = () => {
      $$('#jumpSystem [data-system]').forEach((other) => other.classList.remove('is-active'));
      button.classList.add('is-active');
      jump.system = button.dataset.system;
      renderJump();
    };
  });

  // nastavenia
  $('#castAppId').onchange = (event) => {
    const value = event.target.value.trim();
    updateSettings({ castAppId: value });
    cast.setAppId(value);
    toast(value ? 'Cast Application ID uložené.' : 'Cast vypnutý.', 'ok');
  };
  $('#themeSelect').onchange = (event) => updateSettings({ theme: event.target.value });
  $('#fontScale').oninput = (event) => {
    updateSettings({ fontScale: Number(event.target.value) });
    $('#fontScaleValue').textContent = `${Math.round(state.settings.fontScale * 100)} %`;
  };
  $('#lineSpacing').oninput = (event) => {
    updateSettings({ lineSpacing: Number(event.target.value) });
    $('#lineSpacingValue').textContent = state.settings.lineSpacing.toFixed(2);
  };
  // Najmenšie písmo nesmie prerásť najväčšie a naopak.
  $('#fontMin').oninput = (event) => {
    const value = Math.min(Number(event.target.value), state.settings.fontMax - 3);
    updateSettings({ fontMin: value });
    renderFontLimits();
  };
  // Najväčšie písmo ide až po 10 %; keď ho organista stiahne pod najmenšie,
  // najmenšie sa posunie s ním (inak by sa posuvník zasekol na fontMin + 3).
  $('#fontMax').oninput = (event) => {
    const value = Number(event.target.value);
    const patch = { fontMax: value };
    if (value < state.settings.fontMin + 3) patch.fontMin = Math.max(4, value - 3);
    updateSettings(patch);
    renderFontLimits();
  };
  const onHeaderChange = () => {
    const number = $('#headerNumber').checked;
    const title = $('#headerTitle').checked;
    updateSettings({ header: number && title ? 'both' : number ? 'number' : title ? 'title' : 'none' });
  };
  $('#headerNumber').onchange = onHeaderChange;
  $('#headerTitle').onchange = onHeaderChange;
  $('#fadeSelect').onchange = (event) => updateSettings({ fade: Number(event.target.value) });
  $('#showVerseLabel').onchange = (event) => updateSettings({ showVerseLabel: event.target.checked });
  $('#verseNumberInline').onchange = (event) => updateSettings({ verseNumberInline: event.target.checked });
  $('#blankOnStart').onchange = (event) => updateSettings({ blankOnStart: event.target.checked });
  $('#uppercase').onchange = (event) => updateSettings({ uppercase: event.target.checked });
  $('#layoutMax').onchange = (event) => updateSettings({ layout: event.target.checked ? 'max' : 'classic' });
  $('#keepAwake').onchange = (event) => {
    updateSettings({ keepAwake: event.target.checked });
    if (event.target.checked && state.view === 'live') enableWakeLock();
    else releaseWakeLock();
  };
  $('#fontInfoBtn').onclick = () => {
    const info = $('#fontInfo');
    info.hidden = !info.hidden;
    $('#fontInfoBtn').classList.toggle('is-on', !info.hidden);
    $('#fontInfoBtn').setAttribute('aria-expanded', String(!info.hidden));
  };
  $('#defaultSystem').onchange = (event) => updateSettings({ defaultSystem: event.target.value });
  $('#clearLibrary').onclick = async () => {
    const extra = isNative && call('hasSongsFolder')
      ? `\n\nZmažú sa aj súbory v priečinku ${call('songsFolder')}.` : '';
    if (!await askConfirm(`Naozaj zmazať celú knižnicu piesní?${extra}`, { ok: 'Zmazať všetko', danger: true })) return;
    for (const song of state.songs) removeSongFile(song);
    await store.clearSongs();
    state.activeFolder = null;
    await reloadLibrary();
    renderSettings();
    toast('Knižnica vymazaná.', 'ok');
  };
  $('#loadSamples').onclick = loadSampleSongs;
  $('#songList').addEventListener('scroll', () => {
    if (hundredsFrame) return;
    hundredsFrame = requestAnimationFrame(() => { hundredsFrame = 0; updateHundredsActive(); });
  }, { passive: true });
  if ($('#checkUpdate')) $('#checkUpdate').onclick = onUpdateButton;
  $('#exportLibrary').onclick = exportLibrary;

  $$('[data-close-dialog]').forEach((node) => {
    node.onclick = () => node.closest('dialog').close();
  });

  // Detail piesne (a0.1.34), žalm a jeho kalendár (a0.1.36) sa zavrú ťuknutím
  // mimo okna (na stmavené pozadie). Ťuknutie musí začať aj skončiť mimo,
  // aby ho nezavrelo napr. posúvanie textu.
  ['#songDialog', '#psalmDialog', '#calDialog'].forEach((selector) => {
    const dialog = $(selector);
    if (!dialog) return;
    const outside = (event) => {
      const rect = dialog.getBoundingClientRect();
      return event.clientX < rect.left || event.clientX > rect.right
        || event.clientY < rect.top || event.clientY > rect.bottom;
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (event) => { pressedOutside = outside(event); });
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog && pressedOutside && outside(event)) dialog.close();
      pressedOutside = false;
    });
  });

  // klávesnica / pedál
  document.addEventListener('keydown', (event) => {
    if (state.view !== 'live') return;
    if (event.target.matches('input, textarea, select')) return;
    const song = currentSong();
    switch (event.key) {
      case 'ArrowRight': case 'PageDown': case ' ': stepVerse(1); event.preventDefault(); break;
      case 'ArrowLeft': case 'PageUp': stepVerse(-1); event.preventDefault(); break;
      case 'ArrowDown': stepSong(1); event.preventDefault(); break;
      case 'ArrowUp': stepSong(-1); event.preventDefault(); break;
      case 'b': case 'B': case '.': toggleBlank(); event.preventDefault(); break;
      default:
        if (/^[1-9]$/.test(event.key) && song) {
          const index = song.verses.findIndex((verse) => verse.label === event.key);
          // Pri rozdelených slohách poradie obrazovky nie je číslo slohy.
          if (index >= 0) selectVerse(index);
          else if (!song.verses.some((verse) => verse.continued)) selectVerse(Number(event.key) - 1);
          event.preventDefault();
        } else if (event.key === '0' && song) {
          const index = song.verses.findIndex((verse) => verse.type === 'chorus');
          if (index >= 0) selectVerse(index);
          event.preventDefault();
        }
    }
  });
}

/** Uloží všetky piesne do jedného .xml súboru ako zálohu. */
function exportLibrary() {
  if (!state.songs.length) {
    toast('Knižnica je prázdna.', 'warn');
    return;
  }
  const xml = libraryXml();
  const fileName = `organista-zaloha-${new Date().toISOString().slice(0, 10)}.xml`;

  if (isNative) {
    const where = call('exportFile', fileName, xml);
    toast(where ? `Záloha uložená: ${where}` : 'Zálohu sa nepodarilo uložiť.', where ? 'ok' : 'warn');
    return;
  }
  const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast(`Záloha uložená ako ${fileName}`, 'ok');
}

// ------------------------------------------------- import v aplikácii Android

// raw: výsledok sa nespracúva v organistaImportDone, len sa vráti volajúcemu
// (čítanie vybraných súborov podľa súpisu – loadSongsFolder).
const nativeImport = { files: [], running: false, total: 0, resolve: null, raw: false };

/** Pásik s priebehom načítavania piesní a setov – ukazuje každé číslo aj %. */
function showProgress(label, done, total) {
  const box = $('#importProgress');
  if (!box) return;
  box.hidden = false;
  const percent = total ? Math.round((done / total) * 100) : 0;
  $('#importProgressLabel').textContent = total
    ? `${label} ${done}/${total} (${percent} %)`
    : label;
  $('#importProgressBar').style.width = `${Math.max(4, Math.min(100, total ? percent : 8))}%`;
}

function hideProgress() {
  const box = $('#importProgress');
  if (box) box.hidden = true;
}

/**
 * @param {'songs'|'pick'} mode  'songs' = priečinok Stiahnuté/Organista/piesne
 *                               (prvýkrát si ho dá Android potvrdiť),
 *                               'pick'  = vždy vybrať priečinok ručne.
 * @returns {Promise<object|null>} výsledok načítania
 */
function startNativeImport(mode = 'pick') {
  if (nativeImport.running) return Promise.resolve(null);
  nativeImport.files = [];
  nativeImport.total = 0;
  nativeImport.running = true;
  nativeImport.raw = false;
  const known = mode === 'songs' && call('hasSongsFolder');
  $('#importInfo').textContent = known
    ? 'Čítam priečinok s piesňami…'
    : 'Potvrď priečinok s piesňami…';
  if (known) showProgress('Načítavam piesne…', 0, 0);
  call(mode === 'songs' ? 'importSongsFolder' : 'importFolder');
  return new Promise((resolve) => { nativeImport.resolve = resolve; });
}

/**
 * Načítanie priečinka s piesňami pri spustení aplikácie. Priečinok je hlavné
 * úložisko: čo je v ňom, to je v knižnici. Keď má aplikácia prístup k súborom,
 * nič sa nevyberá – priečinok je predvolený a číta sa rovno.
 */
async function loadSongsFolderAtStart() {
  await loadSongsFolder();
}

/** Prezretie priečinka s piesňami bez čítania obsahu (natívna časť). */
const nativeScan = { resolve: null };

function scanNativeSongsFolder() {
  if (nativeScan.resolve) return Promise.resolve(null);
  return new Promise((resolve) => {
    nativeScan.resolve = resolve;
    call('scanSongsFolder');
  });
}

window.organistaScanDone = (result) => {
  const finish = nativeScan.resolve;
  nativeScan.resolve = null;
  if (finish) finish(result || null);
};

/** Načíta z natívnej časti obsah vybraných súborov (podľa cesty v priečinku). */
function readNativeSongFiles(paths) {
  if (nativeImport.running) return Promise.resolve(null);
  nativeImport.files = [];
  nativeImport.total = paths.length;
  nativeImport.running = true;
  nativeImport.raw = true;
  showProgress('Načítavam piesne…', 0, paths.length);
  call('readSongFiles', JSON.stringify(paths));
  return new Promise((resolve) => { nativeImport.resolve = resolve; });
}

/**
 * Načítanie priečinka s piesňami podľa súpisu súborov (songindex.js): načítajú
 * sa len nové a zmenené súbory, piesne zo zmazaných súborov sa odoberú.
 * @param {{full?:boolean}} options  full = načítať všetko a súpis zostaviť nanovo
 */
async function loadSongsFolder({ full = false } = {}) {
  if (!isNative || !call('hasSongsFolder') || nativeImport.running) return;
  if (typeof window.OrganistaNative?.scanSongsFolder !== 'function') {
    const result = await startNativeImport('songs');
    await syncSongsToFolder(result && result.filesInFolder);
    return;
  }
  if (full) showProgress('Načítavam piesne…', 0, 0);
  const scan = await scanNativeSongsFolder();
  if (!scan || !scan.ok || !Array.isArray(scan.files)) {
    hideProgress();
    if (scan) toast('Priečinok s piesňami sa nepodarilo prečítať.', 'warn');
    return;
  }

  const files = scan.files;
  const [index, songs] = await Promise.all([store.songIndex(), store.allSongs()]);
  const plan = planIndexUpdate(index, files, { full, knownIds: new Set(songs.map((song) => song.id)) });

  let imported = { songs: 0, files: 0, errors: [], idsByPath: new Map() };
  if (plan.read.length) {
    const read = await readNativeSongFiles(plan.read);
    const items = (read && read.files) || [];
    showProgress('Spracúvam piesne…', items.length, plan.read.length);
    imported = await importFiles(items.map((item) => ({
      name: item.name,
      path: item.path,
      webkitRelativePath: `${item.folder}/${item.name}`,
      text: async () => item.text,
    })));
  }

  const update = applyIndexUpdate(plan, files, imported.idsByPath);

  // Zbierka = podpriečinok. Piesne v knižnici, ktoré z priečinka nepochádzajú
  // (staršie načítanie podľa značky <zbierka>, výber iného priečinka, záloha):
  // keď je súbor s rovnakým názvom v inom podpriečinku, pieseň sa presunula –
  // stará sa odoberie a sety sa prepnú na novú. Inak sa jej súbor dopíše.
  const folderIds = new Set(update.entries.flatMap((entry) => entry.ids));
  const dropping = new Set(update.deleteIds);
  const paths = new Set(files.map((file) => file.path));
  const orphans = songs.filter((song) => !song.temporary && !folderIds.has(song.id) && !dropping.has(song.id)
    // súbor tam je, len sa ho teraz nepodarilo prečítať – nechať tak
    && !paths.has(`${song.folder}/${songFileName(song)}`)
    && !(song.folder === 'Ostatné' && paths.has(songFileName(song))));
  const { moved, elsewhere } = matchMovedSongs([...dropping, ...orphans.map((song) => song.id)], folderIds);
  const homeless = orphans.filter((song) => !elsewhere.has(song.id));
  const deleteIds = [...dropping, ...orphans.filter((song) => elsewhere.has(song.id)).map((song) => song.id)];

  const byId = new Map(songs.map((song) => [song.id, song]));
  const touchedFolders = new Set(deleteIds.map((id) => byId.get(id)?.folder).filter(Boolean));
  if (deleteIds.length) await store.deleteSongs(deleteIds);
  await store.saveSongIndex(update.entries);
  if (plan.read.length || deleteIds.length) {
    await refreshFolderCounts(touchedFolders);
    await reloadLibrary();
    await remapSongIds(moved);
    renderSettings();
  }
  renderSongsFolderHint();
  hideProgress();

  const removed = deleteIds.length - moved.size;
  const info = full
    ? `Načítaných ${pluralSongs(imported.songs)} z ${imported.files} súborov.`
    : `Priečinok s piesňami: ${files.length} súborov, načítaných ${imported.files} nových alebo zmenených`
      + `${removed ? `, odobratých ${pluralSongs(removed)}` : ''}.`;
  $('#importInfo').textContent = info;
  if (full) toast(`Načítaných ${pluralSongs(imported.songs)}.`, 'ok');
  else if (imported.files || removed) {
    const parts = [];
    if (imported.files) parts.push(`načítaných ${pluralSongs(imported.songs)}`);
    if (removed) parts.push(`odobratých ${pluralSongs(removed)}`);
    toast(`Priečinok s piesňami: ${parts.join(', ')}.`, 'ok');
  }
  if (imported.errors.length) console.warn('Chyby pri načítaní piesní', imported.errors);

  // Piesne bez súboru sa do priečinka dopíšu (do podpriečinka svojej zbierky).
  const written = writeSongsToFolder(homeless);
  if (written) toast(`Do priečinka pribudlo ${pluralSongs(homeless.length)}.`, 'ok');
}

/**
 * Pieseň sa presunula do inej zbierky (súbor v inom podpriečinku) – set,
 * uložené sety aj premietanie sa prepnú na jej nové id.
 * @param {Map<string,string>} moved  staré id → nové id
 */
async function remapSongIds(moved) {
  if (!moved || !moved.size) return;
  const touches = (items) => Array.isArray(items) && items.some((id) => moved.has(id));
  const remap = (items) => Array.from(new Set(items.map((id) => moved.get(id) || id)));
  for (const set of state.sets) {
    if (set.id === CURRENT_SET_BACKUP_ID || !touches(set.items)) continue;
    set.items = remap(set.items);
    await store.putSet(set);
    writeSetFile(set);
  }
  let live = false;
  state.live.songs = state.live.songs.map((song) => {
    const next = moved.has(song.id) && songById(moved.get(song.id));
    if (!next) return song;
    live = true;
    return next;
  });
  const air = state.live.air;
  if (air && moved.has(air.song.id)) {
    const next = songById(moved.get(air.song.id));
    if (next) {
      state.live.air = { ...air, song: next };
      live = true;
    }
  }
  if (touches(state.set.items)) state.set.items = remap(state.set.items);
  if (touches(lockedSongIds())) setLockedSongIds(remap(lockedSongIds()));
  renderSetList();
  renderSavedSets();
  if (live) {
    verseScreens.key = '';
    renderLive();
    publish();
  }
}

/**
 * Počty piesní v zbierkach podľa toho, čo je naozaj v knižnici. Zbierky,
 * z ktorých sa piesne práve odobrali a už nie je v nich žiadna, zmiznú.
 */
async function refreshFolderCounts(touched = new Set()) {
  const [songs, folders] = await Promise.all([store.allSongs(), store.folders()]);
  const counts = new Map();
  for (const song of songs) counts.set(song.folder, (counts.get(song.folder) || 0) + 1);
  const empty = folders.filter((folder) => !counts.get(folder.name) && touched.has(folder.name));
  const changed = folders.filter((folder) => counts.get(folder.name) && counts.get(folder.name) !== folder.count);
  for (const folder of changed) await store.putFolder({ ...folder, count: counts.get(folder.name) });
  await store.deleteFolders(empty.map((folder) => folder.name));
}

/** Nastavenia: kde sú piesne uložené a ako to zmeniť. */
function renderSongsDir() {
  const info = $('#songsDirInfo');
  if (!info || !isNative) return;
  const path = call('songsFolderFull') || call('songsFolder') || '';
  const access = call('hasFileAccess') === true;
  info.textContent = path || '–';
  // Rovnako ako „Premietanie na pozadí“: tlačidlo + stav povolenia vedľa neho.
  const badge = $('#songsDirAccess');
  badge.textContent = access ? 'Povolené' : 'Nepovolené – appka nevidí priečinok';
  badge.className = access ? 'badge badge--ok' : 'badge badge--warn';
  $('#songsDirAllow').textContent = access ? 'Zmeniť povolenie' : 'Povoliť prístup k súborom';
}

/** Po zmene priečinka sa knižnica načíta z nového miesta. */
window.organistaSongsDirChanged = async (result) => {
  hideProgress();
  if (!result || !result.ok) {
    renderSongsDir();
    renderSongsFolderHint();
    toast('Priečinok sa nepodarilo zmeniť.', 'warn');
    return;
  }
  renderSongsDir();
  renderSongsFolderHint();
  toast(`Piesne sa presunuli do ${result.path}.`, 'ok');
  await loadSongsFolderAtStart();
  await loadSetsFolderAtStart();
};

/**
 * Piesne, ktoré v priečinku ešte nemajú súbor (napríklad písané v aplikácii
 * pred jeho potvrdením), sa doň dopíšu. Pri ďalších spusteniach už netreba
 * zapisovať nič.
 */
async function syncSongsToFolder(present) {
  if (!isNative || !call('hasSongsFolder') || !present) return;
  const missing = state.songs.filter((song) => !song.temporary
    && !present.has(`${song.folder}/${songFileName(song)}`)
    && !present.has(songFileName(song)));
  if (!missing.length) return;

  let done = 0;
  for (const song of missing) {
    writeSongFile(song);
    done += 1;
    showProgress('Dopĺňam piesne do priečinka…', done, missing.length);
  }
  hideProgress();
  toast(`Do priečinka pribudlo ${pluralSongs(missing.length)}.`, 'ok');
}

/** Vysvetlivka, kam sa dajú nahrať piesne z počítača. */
function renderSongsFolderHint() {
  if (!isNative) return;
  // Vysvetľujúci text nad tlačidlami bol na želanie odstránený (a0.1.17) –
  // ostáva len prepínanie medzi veľkým a malým tlačidlom.
  // Keď je priečinok potvrdený, číta sa sám pri každom spustení a veľké
  // tlačidlo netreba – zostane len malé na opätovné načítanie.
  const known = !!call('hasSongsFolder');
  const big = $('#importSongsFolder');
  const again = $('#reloadSongsFolder');
  if (big) big.hidden = known;
  if (again) again.hidden = !known;
}

/** Natívna časť najprv povie, koľko súborov v priečinku našla. */
window.organistaImportStart = (total) => {
  if (!nativeImport.running) return;
  nativeImport.total = Number(total) || 0;
  showProgress('Načítavam piesne…', 0, nativeImport.total);
};

/**
 * Natívna časť posiela tento signál za KAŽDÝ súbor zvlášť (obsah chodí
 * dávkovo nižšie, kvôli rýchlosti) – vďaka tomu pásik ukazuje skutočné
 * číslo namiesto skokov po 25.
 */
window.organistaImportTick = (done) => {
  if (!nativeImport.running) return;
  showProgress('Načítavam piesne…', Number(done) || 0, nativeImport.total);
};

/** Natívna časť posiela obsah súborov po dávkach (kvôli rýchlosti prenosu). */
window.organistaImportChunk = (batch) => {
  if (!nativeImport.running) return;
  for (const item of batch || []) nativeImport.files.push(item);
  $('#importInfo').textContent = `Načítavam ${nativeImport.files.length} súborov…`;
};

window.organistaImportDone = async (total) => {
  if (!nativeImport.running) return;
  nativeImport.running = false;
  const files = nativeImport.files;
  const finish = nativeImport.resolve;
  nativeImport.files = [];
  nativeImport.resolve = null;
  if (nativeImport.raw) {
    nativeImport.raw = false;
    if (finish) finish({ files });
    return;
  }

  if (!files.length) {
    hideProgress();
    const path = call('songsFolder') || 'Stiahnuté/Organista/piesne';
    $('#importInfo').textContent = Number(total) === 0
      ? `V priečinku nie sú žiadne súbory .xml. Skopíruj ich tam z počítača (${path}).`
      : 'Načítanie sa nepodarilo.';
    renderSongsFolderHint();
    if (finish) finish(null);
    return;
  }

  showProgress('Spracúvam piesne…', files.length, nativeImport.total || files.length);
  const result = await importFiles(files.map((item) => ({
    name: item.name,
    webkitRelativePath: `${item.folder}/${item.name}`,
    text: async () => item.text,
  })));
  // Zoznam toho, čo v priečinku naozaj je – podľa neho sa dopíšu chýbajúce.
  result.filesInFolder = new Set(files.flatMap((item) => [`${item.folder}/${item.name}`, item.name]));
  await reloadLibrary();
  renderSettings();
  renderSongsFolderHint();
  hideProgress();
  $('#importInfo').textContent = `Načítaných ${pluralSongs(result.songs)} z ${result.files} súborov.`;
  toast(`Načítaných ${pluralSongs(result.songs)}.`, 'ok');
  if (finish) finish(result);
};

/** Zmena druhej obrazovky – volá natívna časť. */
window.organistaDisplayChanged = (info) => {
  renderDisplayStatus({ connected: !!(info && info.connected), name: (info && info.name) || '' });
};

async function loadSampleSongs() {
  const samples = [
    ['JKS', '342-Ó_Bože_náš.xml'],
    ['JKS', '078-Vitaj_svetlo.xml'],
    ['JKS', '501-Chvalme_Pana.xml'],
    ['Ukazkove', 'adventna.xml'],
    ['Ukazkove', 'velkonocna.xml'],
    ['Ukazkove', 'viacero-piesni.xml'],
  ];
  try {
    const files = await Promise.all(samples.map(async ([folder, name]) => {
      const response = await fetch(`songs/${folder}/${encodeURIComponent(name)}`);
      if (!response.ok) throw new Error(name);
      const text = await response.text();
      const file = new File([text], name, { type: 'text/xml' });
      Object.defineProperty(file, 'webkitRelativePath', { value: `songs/${folder}/${name}` });
      return file;
    }));
    const byFolder = new Map();
    files.forEach((file, index) => {
      const folder = samples[index][0];
      if (!byFolder.has(folder)) byFolder.set(folder, []);
      byFolder.get(folder).push(file);
    });
    let total = 0;
    for (const [folder, group] of byFolder) {
      const result = await importFiles(group, { folderName: folder, system: systemForFolder(folder) });
      total += result.songs;
    }
    await reloadLibrary();
    renderSettings();
    toast(`Načítaných ${pluralSongs(total)} (ukážky).`, 'ok');
  } catch (error) {
    toast('Ukážkové piesne sa nepodarilo načítať.', 'warn');
  }
}

// -------------------------------------------------------------------- štart

async function main() {
  setupEditor();
  bindEvents();
  renderSettings();
  renderAppVersion();
  if (isNative) {
    document.body.classList.add('is-native');
    renderDisplayStatus({ connected: !!call('displayName'), name: call('displayName') || '' });
    $('#displayStatus').onclick = () => call('openDisplaySettings');
    renderBackgroundPresenting();
    $('#bgPresentAllow').onclick = () => call('requestOverlayPermission');
    $('#displaySettingsBtn').onclick = () => call('openDisplaySettings');
    renderSongsFolderHint();
    renderSongsDir();
    $('#songsDirPick').onclick = () => {
      showProgress('Presúvam piesne…', 0, 0);
      call('pickSongsFolder');
    };
    $('#songsDirAllow').onclick = () => call('requestFileAccess');
    // Pri každom spustení sa zistí, či nie je nová verzia (stav je vedľa
    // tlačidla „Aktualizovať“ v nastaveniach). Chvíľu počká, nech nebrzdí štart.
    setTimeout(findUpdate, 3000);

    // Po návrate zo systémových nastavení sa prístup skontroluje znovu.
    // Po preinštalovaní appka prístup ešte nemá – sety aj piesne z priečinka
    // sa preto načítajú až vtedy, keď sa používateľ vráti s povolením.
    document.addEventListener('visibilitychange', async () => {
      if (!document.hidden) {
        renderBackgroundPresenting();
        renderSongsDir();
      }
      if (document.hidden || !call('hasFileAccess')) return;
      if (!state.songs.length) {
        renderSongsDir();
        renderSongsFolderHint();
        await loadSongsFolderAtStart();
      } else {
        // Po návrate do appky (napr. po kopírovaní piesní z počítača) sa
        // priečinok prezrie a zmenené súbory sa načítajú (a0.2.0).
        await loadSongsFolder();
      }
      if (!setsFolderLoaded) {
        await loadSetsFolderAtStart();
        restoreCurrentSetBackup();
      }
    });
  } else {
    renderCastStatus(cast.state);
    renderNetStatus(net.status);
    cast.start();
    await net.probe();
  }
  await reloadLibrary();
  // Hlavná stránka je premietanie; keď je set prázdny, appka začne v Knižnici.
  showStartView();
  publish();
  startStatusBar();

  // Sety (aj rozpracovaný set zo zálohy) sa načítajú hneď, ešte pred
  // piesňami – priečinok s piesňami môže pri veľkej knižnici trvať dlhšie.
  songsLoading = isNative && !!call('hasSongsFolder');
  await loadSetsFolderAtStart();
  restoreCurrentSetBackup();
  // Rozpracovaný set sa práve mohol obnoviť – úvodná stránka podľa neho.
  showStartView();
  startViewAuto = false;
  // Priečinok s piesňami je úložisko – načíta sa pri každom spustení.
  try {
    await loadSongsFolderAtStart();
  } finally {
    songsLoading = false;
    renderSetList();
  }
  // Ak je knižnica aj tak prázdna (napríklad po preinštalovaní a priečinok
  // ešte nie je potvrdený), skúsi sa posledná automatická záloha.
  await restoreFromAutoBackup();
  startAutoBackup();

  const kind = await storageKind();
  $('#storageInfo').hidden = kind === 'android';
  $('#storageInfo').textContent = 'Piesne sa ukladajú do databázy prehliadača (IndexedDB) v tomto zariadení.';

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

main();
