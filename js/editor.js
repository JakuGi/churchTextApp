// Editor piesní – organista píše text do formulára, nie do XML.

import { composeSong, splitPastedText, songToXml, VERSE_TYPES, parseNumber, verseHead, verseTag } from './songs.js';
import { createDisplay } from './display-core.js';
import { displayState } from './bus.js';
import { askConfirm } from './ask.js';

const DRAFT_KEY = 'organista-koncept';

const TYPE_OPTIONS = [
  ['verse', 'Sloha'],
  ['chorus', 'Refrén'],
  ['bridge', 'Medzihra'],
  ['ending', 'Záver'],
];

const $ = (selector, scope = document) => scope.querySelector(selector);

function emptyForm() {
  return {
    title: '', folder: '', system: '', number: '', author: '', melody: '',
    verses: [{ type: 'verse', text: '' }],
  };
}

/** Popisok slohy tak, ako ho neskôr vyrobí composeSong; pokračovania „7b“, „7c“. */
function labelFor(verses, index) {
  const head = verseHead(verses, index);
  const { type } = verses[head];
  let counter = 0;
  for (let i = 0; i <= head; i += 1) {
    if (verses[i].type === type && !isContinued(verses, i)) counter += 1;
  }
  const short = VERSE_TYPES[type] ? VERSE_TYPES[type].short : '*';
  const tag = type === 'verse' ? String(counter) : (counter > 1 ? `${short}${counter}` : short);
  return verseTag(verses, index, tag);
}

/** Patrí k predchádzajúcej slohe? Prvá sloha nemá k čomu patriť. */
function isContinued(verses, index) {
  return index > 0 && !!verses[index].continued;
}

/** Koniec slohy aj s pokračovaniami (index za jej poslednou časťou). */
function groupEnd(verses, head) {
  let end = head + 1;
  while (end < verses.length && verses[end].continued) end += 1;
  return end;
}

/**
 * @param {{onSave, onDelete, onClose, getFolders, getSongs, getSettings, toast}} deps
 */
export function createEditor(deps) {
  const form = emptyForm();
  let editing = null;      // pôvodná pieseň pri úprave
  let savedSnapshot = '';
  let focusIndex = 0;
  let preview = null;

  const snapshot = () => JSON.stringify(form);
  const isDirty = () => snapshot() !== savedSnapshot;

  // ------------------------------------------------------------- koncept ---

  function saveDraft() {
    if (!isDirty()) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({
        id: editing ? editing.id : null,
        title: form.title,
        form,
        at: Date.now(),
      }));
    } catch {
      /* plná pamäť – koncept je len pomôcka */
    }
  }

  function readDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function clearDraft() {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* nevadí */
    }
    $('#editorDraft').hidden = true;
  }

  function offerDraft() {
    const draft = readDraft();
    const bar = $('#editorDraft');
    const sameSong = draft && ((editing && draft.id === editing.id) || (!editing && !draft.id));
    if (!draft || !sameSong) {
      bar.hidden = true;
      return;
    }
    const when = new Date(draft.at).toLocaleString('sk-SK', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
    $('#editorDraftText').textContent = `Máš rozpísanú pieseň „${draft.title || 'bez názvu'}“ (${when}).`;
    bar.hidden = false;
    $('#editorDraftRestore').onclick = () => {
      Object.assign(form, draft.form);
      clearDraft();
      render();
    };
    $('#editorDraftDiscard').onclick = clearDraft;
  }

  // ------------------------------------------------------------ vykreslenie

  function renderFolders() {
    const select = $('#edFolder');
    const folders = deps.getFolders();
    const names = folders.map((folder) => folder.name);
    if (form.folder && !names.includes(form.folder)) names.push(form.folder);
    if (!names.includes('Vlastné')) names.push('Vlastné');

    select.innerHTML = '';
    for (const name of names) {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      option.selected = name === form.folder;
      select.appendChild(option);
    }
    const custom = document.createElement('option');
    custom.value = '__new__';
    custom.textContent = '+ nová zbierka…';
    select.appendChild(custom);
    if (!form.folder) {
      form.folder = names.includes('Vlastné') ? 'Vlastné' : names[0];
      select.value = form.folder;
    }
  }

  function renderNumberWarning() {
    const box = $('#edNumberWarn');
    if (!form.number) {
      box.hidden = true;
      return;
    }
    const clash = deps.getSongs().find((song) => song.number
      && parseInt(song.number, 10) === parseInt(form.number, 10)
      && (song.system || '') === (form.system || '')
      && (!editing || song.id !== editing.id));
    if (clash) {
      box.hidden = false;
      box.textContent = `Pozor: číslo ${[form.system, form.number].filter(Boolean).join(' ')} už má pieseň „${clash.title}“.`;
    } else {
      box.hidden = true;
    }
  }

  /** Názov piesne v hlavičke vedľa „Úprava piesne“ / „Nová pieseň“ (a0.2.2). */
  function renderHeadTitle() {
    const title = String(form.title || '').trim();
    $('#editorHeadTitle').textContent = title ? `· ${title}` : '';
  }

  function renderPreview() {
    if (!preview) return;
    const verse = form.verses[focusIndex];
    const lines = verse ? verse.text.split('\n').map((line) => line.replace(/\s+$/, '')) : [];
    const hasText = lines.join('').trim() !== '';
    preview.render(displayState({
      song: { title: form.title || 'Bez názvu', number: form.number, system: form.system, folder: form.folder },
      verse: hasText ? { label: isContinued(form.verses, focusIndex) ? '' : labelFor(form.verses, focusIndex), type: verse.type, lines } : null,
      blank: !hasText,
      settings: deps.getSettings(),
    }));
  }

  function renderVerses() {
    const box = $('#edVerses');
    box.innerHTML = '';

    form.verses.forEach((verse, index) => {
      const continued = isContinued(form.verses, index);
      // Pokračovanie je vždy toho istého druhu ako sloha, ku ktorej patrí.
      if (continued) verse.type = form.verses[index - 1].type;
      const card = document.createElement('div');
      card.className = `versecard versecard--${verse.type}`;
      card.classList.toggle('is-focused', index === focusIndex);
      card.classList.toggle('is-continued', continued);

      const head = document.createElement('div');
      head.className = 'versecard__head';

      const badge = document.createElement('span');
      badge.className = 'versecard__badge';
      badge.textContent = labelFor(form.verses, index);

      const type = document.createElement('select');
      type.className = 'input input--small';
      for (const [value, label] of TYPE_OPTIONS) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = label;
        option.selected = verse.type === value;
        type.appendChild(option);
      }
      type.onchange = () => {
        verse.type = type.value;
        touched();
        renderVerses();
        renderPreview();
      };
      type.hidden = continued;

      // Dlhá sloha na viac obrazoviek: ďalšia časť nemá číslo (a0.2.24).
      const join = document.createElement('label');
      join.className = 'check versecard__join';
      join.hidden = index === 0;
      const joinBox = document.createElement('input');
      joinBox.type = 'checkbox';
      joinBox.checked = continued;
      joinBox.onchange = () => {
        verse.continued = joinBox.checked;
        focusIndex = index;
        touched();
        renderVerses();
        renderPreview();
      };
      join.append(joinBox, 'Bez čísla – patrí k predchádzajúcej');

      const tools = document.createElement('div');
      tools.className = 'versecard__tools';
      const tool = (label, title, action, extra = '') => {
        const button = document.createElement('button');
        button.className = `btn btn--icon ${extra}`;
        button.innerHTML = label;
        button.title = title;
        button.onclick = action;
        return button;
      };
      tools.append(
        tool('▲', 'Posunúť vyššie', () => moveVerse(index, -1)),
        tool('▼', 'Posunúť nižšie', () => moveVerse(index, 1)),
        tool('⧉', 'Duplikovať', () => duplicateVerse(index)),
        tool('✕', 'Zmazať slohu', () => removeVerse(index), 'btn--danger'),
      );

      head.append(badge, type, join, tools);

      const area = document.createElement('textarea');
      area.className = 'input textarea';
      area.value = verse.text;
      area.placeholder = verse.type === 'chorus'
        ? 'Text refrénu – každý spievaný riadok na samostatný riadok'
        : 'Text slohy – každý spievaný riadok na samostatný riadok';
      area.rows = Math.max(3, verse.text.split('\n').length + 1);
      area.oninput = () => {
        verse.text = area.value;
        area.rows = Math.max(3, area.value.split('\n').length + 1);
        focusIndex = index;
        touched();
        renderPreview();
        badge.textContent = labelFor(form.verses, index);
      };
      area.onfocus = () => {
        focusIndex = index;
        renderPreview();
        box.querySelectorAll('.versecard').forEach((node, position) => {
          node.classList.toggle('is-focused', position === index);
        });
      };

      card.append(head, area);
      box.appendChild(card);
    });
  }

  function render() {
    $('#editorHeading').textContent = editing ? 'Úprava piesne' : 'Nová pieseň';
    $('#editorDelete').hidden = !editing;
    $('#edTitle').value = form.title;
    renderHeadTitle();
    $('#edSystem').value = form.system;
    $('#edNumber').value = form.number;
    $('#edAuthor').value = form.author;
    $('#edMelody').value = form.melody;
    renderFolders();
    $('#edFolder').value = form.folder;
    $('#edNewFolderField').hidden = true;
    renderNumberWarning();
    renderVerses();
    renderPreview();
    $('#editorDirty').hidden = !isDirty();
    $('#edTitleError').hidden = true;
    $('#edVersesError').hidden = true;
  }

  function touched() {
    $('#editorDirty').hidden = !isDirty();
    saveDraft();
  }

  // -------------------------------------------------------------- operácie

  function moveVerse(index, delta) {
    const { verses } = form;
    let target = index + delta;
    if (target < 0 || target >= verses.length) return;
    if (isContinued(verses, index)) {
      // Časť slohy: vymení sa so susednou. Keď predbehne začiatok slohy,
      // číslo prevezme ona.
      const other = verses[target];
      if (delta < 0 && !isContinued(verses, target)) {
        verses[index].continued = false;
        other.continued = true;
      }
      [verses[index], verses[target]] = [other, verses[index]];
    } else {
      // Sloha sa presúva celá, aj so svojimi pokračovaniami.
      const end = groupEnd(verses, index);
      if (delta > 0 && end >= verses.length) return;
      const block = verses.splice(index, end - index);
      target = delta < 0 ? verseHead(verses, index - 1) : groupEnd(verses, index);
      block[0].continued = false;
      verses.splice(target, 0, ...block);
    }
    focusIndex = target;
    touched();
    renderVerses();
    renderPreview();
  }

  function duplicateVerse(index) {
    // Kópia celej slohy ide až za jej pokračovania, aby sa od nej neodtrhli.
    const target = isContinued(form.verses, index) ? index + 1 : groupEnd(form.verses, index);
    form.verses.splice(target, 0, { ...form.verses[index] });
    focusIndex = target;
    touched();
    renderVerses();
  }

  async function removeVerse(index) {
    if (form.verses[index].text.trim() && !await askConfirm('Zmazať túto slohu?', { ok: 'Zmazať', danger: true })) return;
    // Zmazaný začiatok slohy: číslo prevezme jej ďalšia časť.
    const next = form.verses[index + 1];
    if (next && next.continued && !isContinued(form.verses, index)) next.continued = false;
    form.verses.splice(index, 1);
    if (!form.verses.length) form.verses.push({ type: 'verse', text: '' });
    focusIndex = Math.max(0, Math.min(focusIndex, form.verses.length - 1));
    touched();
    renderVerses();
    renderPreview();
  }

  function addVerse(type) {
    form.verses.push({ type, text: '' });
    focusIndex = form.verses.length - 1;
    touched();
    renderVerses();
    renderPreview();
    const areas = document.querySelectorAll('#edVerses textarea');
    const last = areas[areas.length - 1];
    if (last) {
      last.focus();
      last.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }

  function currentSong() {
    // Zbierka = podpriečinok (a0.2.0): pri zmene zbierky dostane pieseň nové
    // id „zbierka/súbor“, aby sa jej súbor presunul (onSave zmaže starý).
    const sameFolder = editing && String(form.folder || '').trim() === editing.folder;
    return composeSong(form, editing
      ? { id: sameFolder ? editing.id : undefined, fileName: editing.fileName, importedAt: editing.importedAt }
      : {});
  }

  async function save() {
    const hasTitle = form.title.trim() !== '';
    const hasText = form.verses.some((verse) => verse.text.trim() !== '');
    $('#edTitleError').hidden = hasTitle;
    $('#edVersesError').hidden = hasText;
    if (!hasTitle) {
      $('#edTitle').focus();
      deps.toast('Pieseň potrebuje názov.', 'warn');
      return;
    }
    if (!hasText) {
      deps.toast('Pieseň potrebuje aspoň jednu slohu s textom.', 'warn');
      return;
    }

    const song = currentSong();
    // Zmena zbierky alebo názvu mení aj id – starý záznam treba odstrániť.
    const replacedId = editing && editing.id !== song.id ? editing.id : null;
    // V cieľovej zbierke už je súbor s rovnakým názvom (iná pieseň) – prepísal by sa.
    const taken = replacedId && deps.getSongs().find((item) => item.id === song.id);
    if (taken && !await askConfirm(`V zbierke ${song.folder} už je pieseň „${taken.title}“ v súbore ${song.fileName}. Nahradiť ju?`, { ok: 'Nahradiť', danger: true })) return;
    // Okamžitá odozva: tlačidlo ukáže „Ukladám…“ a prehliadač ho stihne
    // vykresliť skôr, než začne samotné ukladanie.
    const button = $('#editorSave');
    const label = button.innerHTML;
    button.disabled = true;
    button.textContent = '…';
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
    try {
      await deps.onSave(song, replacedId);
    } finally {
      button.disabled = false;
      button.innerHTML = label;
    }
    savedSnapshot = snapshot();
    clearDraft();
    $('#editorDirty').hidden = true;
    editing = song;
    $('#editorHeading').textContent = 'Úprava piesne';
    $('#editorDelete').hidden = false;
  }

  function exportXml() {
    const song = currentSong();
    const blob = new Blob([songToXml(song)], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = song.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    deps.toast(`Uložené ako ${song.fileName}`, 'ok');
  }

  // ---------------------------------------------------------------- vstupy

  function bind() {
    preview = createDisplay($('#edPreview'));

    const bindField = (id, key, after) => {
      $(id).oninput = (event) => {
        form[key] = event.target.value;
        touched();
        if (after) after();
        renderPreview();
      };
    };
    bindField('#edTitle', 'title', renderHeadTitle);
    bindField('#edAuthor', 'author');
    bindField('#edMelody', 'melody');
    $('#edNumber').oninput = (event) => {
      const parsed = parseNumber(event.target.value);
      form.number = event.target.value.replace(/[^0-9]/g, '').slice(0, 4);
      if (parsed && parsed.system && !form.system) {
        form.system = parsed.system;
        $('#edSystem').value = form.system;
      }
      event.target.value = form.number;
      touched();
      renderNumberWarning();
      renderPreview();
    };
    $('#edSystem').onchange = (event) => {
      form.system = event.target.value;
      touched();
      renderNumberWarning();
      renderPreview();
    };
    $('#edFolder').onchange = (event) => {
      if (event.target.value === '__new__') {
        $('#edNewFolderField').hidden = false;
        $('#edNewFolder').value = '';
        $('#edNewFolder').focus();
        return;
      }
      $('#edNewFolderField').hidden = true;
      form.folder = event.target.value;
      const system = /JKS/i.test(form.folder) ? 'JKS' : (/^LS$|LITURGIC/i.test(form.folder) ? 'LS' : '');
      if (system && !form.system) {
        form.system = system;
        $('#edSystem').value = system;
      }
      touched();
    };
    $('#edNewFolder').oninput = (event) => {
      form.folder = event.target.value.trim();
      touched();
    };

    $('#edAddVerse').onclick = () => addVerse('verse');
    $('#edAddChorus').onclick = () => addVerse('chorus');
    $('#editorSave').onclick = save;
    $('#editorExport').onclick = exportXml;
    $('#editorDelete').onclick = async () => {
      if (!editing) return;
      if (!await askConfirm(`Naozaj zmazať pieseň „${editing.title}“ z knižnice?`, { ok: 'Zmazať', danger: true })) return;
      await deps.onDelete(editing);
      savedSnapshot = snapshot();
      clearDraft();
    };
    $('#editorCancel').onclick = async () => {
      if (isDirty() && !await askConfirm('Máš neuložené zmeny. Naozaj odísť bez uloženia?', { ok: 'Odísť' })) return;
      clearDraft();
      deps.onClose();
    };

    // vloženie celého textu naraz
    // Od a0.1.31 sa okno otvorí s textom všetkých slôh piesne („1. …“, „R: …“),
    // takže sa dá upraviť naraz a potvrdiť cez „Nahradiť všetky slohy“.
    $('#edPasteAll').onclick = () => {
      let number = 0;
      $('#pasteText').value = form.verses
        .filter((verse) => verse.text.trim() !== '')
        .map((verse, index) => {
          const text = verse.text.replace(/\n\s*\n+/g, '\n');
          if (verse.continued && index > 0) return `+ ${text}`;
          if (verse.type === 'chorus') return `R: ${text}`;
          number += 1;
          return `${number}. ${text}`;
        })
        .join('\n\n');
      $('#pasteDialog').showModal();
    };
    const applyPaste = (replace) => {
      const parsed = splitPastedText($('#pasteText').value);
      if (!parsed.length) {
        deps.toast('Nenašiel sa žiadny text.', 'warn');
        return;
      }
      const incoming = parsed.map((verse) => ({ type: verse.type, text: verse.lines.join('\n'), continued: !!verse.continued }));
      const existing = form.verses.filter((verse) => verse.text.trim() !== '');
      form.verses = replace ? incoming : existing.concat(incoming);
      focusIndex = 0;
      $('#pasteDialog').close();
      touched();
      renderVerses();
      renderPreview();
      const head = document.querySelector('.verses-head');
      if (head) head.scrollIntoView({ block: 'start', behavior: 'smooth' });
      deps.toast(`Rozdelené na ${parsed.length} ${parsed.length === 1 ? 'slohu' : 'slohy'}.`, 'ok');
    };
    $('#pasteReplace').onclick = () => applyPaste(true);
    $('#pasteAppend').onclick = () => applyPaste(false);
  }

  bind();

  return {
    isDirty,
    /** @param {object|null} song null = nová pieseň */
    open(song) {
      editing = song || null;
      focusIndex = 0;
      if (song) {
        Object.assign(form, {
          title: song.title === 'Bez názvu' ? '' : song.title,
          folder: song.folder,
          system: song.system || '',
          number: song.number || '',
          author: song.author || '',
          melody: song.melody || '',
          verses: song.verses.map((verse) => ({ type: verse.type, text: verse.lines.join('\n'), continued: !!verse.continued })),
        });
        if (!form.verses.length) form.verses = [{ type: 'verse', text: '' }];
      } else {
        Object.assign(form, emptyForm());
      }
      savedSnapshot = snapshot();
      render();
      offerDraft();
      if (!song) setTimeout(() => $('#edTitle').focus(), 50);
    },
  };
}
