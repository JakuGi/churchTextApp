// Súpis súborov v priečinku s piesňami.
//
// Pri štarte aplikácie sa priečinok len prezrie (cesta, veľkosť a čas zmeny
// každého súboru, bez čítania obsahu) a porovná so súpisom z minula. Načítajú
// sa iba nové a zmenené súbory, piesne zo zmazaných súborov sa odoberú.
// Celé načítanie (tlačidlo „Znovu načítať priečinok“) súpis ignoruje.
//
// Položka súpisu: { v, path, folder, name, size, mtime, ids }
//   path  – cesta v rámci priečinka s piesňami, napr. "JKS/342-O_Boze.xml"
//   ids   – identifikátory piesní, ktoré z tohto súboru vznikli

/** Zvýš pri zmene spôsobu čítania piesní – prvý štart potom načíta všetko. */
// 2 = a0.2.0: zbierka len podľa podpriečinka (predtým mala prednosť značka <zbierka>).
export const INDEX_VERSION = 3;

function sameFile(entry, file) {
  return entry
    && entry.v === INDEX_VERSION
    && entry.folder === file.folder
    && Number.isFinite(file.size) && file.size >= 0
    && Number.isFinite(file.mtime) && file.mtime > 0
    && entry.size === file.size
    && entry.mtime === file.mtime;
}

/**
 * Porovná súpis s tým, čo je práve v priečinku.
 *
 * @param {object[]} entries  uložený súpis
 * @param {{path:string, folder:string, name:string, size:number, mtime:number}[]} files
 *                            výsledok prezretia priečinka
 * @param {{full?:boolean, knownIds?:Set<string>}} options
 *        full     – načítať všetko bez ohľadu na súpis,
 *        knownIds – piesne, ktoré sú naozaj v knižnici; keď niektorá zo
 *                   súboru chýba, súbor sa načíta znova
 * @returns {{read:string[], unchanged:object[], changed:object[], added:string[], removed:object[]}}
 */
export function planIndexUpdate(entries, files, options = {}) {
  const old = new Map();
  for (const entry of entries || []) {
    if (entry && typeof entry.path === 'string') old.set(entry.path, entry);
  }
  const present = new Set();
  const read = [];
  const unchanged = [];
  const changed = [];
  const added = [];

  for (const file of files || []) {
    if (!file || typeof file.path !== 'string' || present.has(file.path)) continue;
    present.add(file.path);
    const entry = old.get(file.path);
    const ids = entry && Array.isArray(entry.ids) ? entry.ids : [];
    const inLibrary = !options.knownIds || ids.every((id) => options.knownIds.has(id));
    if (!options.full && sameFile(entry, file) && inLibrary) {
      unchanged.push(entry);
      continue;
    }
    read.push(file.path);
    if (entry) changed.push(entry);
    else added.push(file.path);
  }

  const removed = [];
  for (const [path, entry] of old) {
    if (!present.has(path)) removed.push(entry);
  }
  return { read, unchanged, changed, added, removed };
}

/**
 * Po načítaní zmenených súborov zostaví nový súpis a zistí, ktoré piesne
 * treba z knižnice odobrať.
 *
 * @param {ReturnType<typeof planIndexUpdate>} plan
 * @param {{path:string, folder:string, name:string, size:number, mtime:number}[]} files
 * @param {Map<string, string[]>} idsByPath  piesne zo súborov, ktoré sa podarilo načítať
 * @returns {{entries:object[], deleteIds:string[]}}
 */
export function applyIndexUpdate(plan, files, idsByPath) {
  const byPath = new Map((files || []).map((file) => [file.path, file]));
  const entries = plan.unchanged.slice();
  for (const path of plan.read) {
    const ids = idsByPath.get(path);
    const file = byPath.get(path);
    // Súbor, ktorý sa nepodarilo prečítať, do súpisu nejde – načíta sa
    // pri ďalšom štarte znova.
    if (!ids || !file) continue;
    entries.push({
      v: INDEX_VERSION,
      path,
      folder: file.folder,
      name: file.name,
      size: file.size,
      mtime: file.mtime,
      ids: Array.from(new Set(ids)),
    });
  }

  // Piesne, ktoré niektorý súbor v priečinku stále obsahuje, sa nemažú – aj
  // keby rovnakú pieseň (rovnaký identifikátor) mal aj zmazaný súbor.
  const kept = new Set(entries.flatMap((entry) => entry.ids));
  const drop = new Set();
  for (const entry of plan.removed) {
    for (const id of entry.ids || []) drop.add(id);
  }
  for (const entry of plan.changed) {
    if (!idsByPath.has(entry.path)) continue;  // nečítal sa – nič sa nemení
    for (const id of entry.ids || []) drop.add(id);
  }
  const deleteIds = Array.from(drop).filter((id) => !kept.has(id));
  return { entries, deleteIds };
}

/** Časť identifikátora za zbierkou: „JKS/342.xml#2“ → „342.xml#2“. */
function fileKey(id) {
  const slash = String(id).indexOf('/');
  return slash >= 0 ? String(id).slice(slash + 1) : String(id);
}

/**
 * Piesne, ktoré z knižnice zmizli (zmazaný súbor, alebo pieseň bez súboru),
 * porovná s piesňami zo súborov v priečinku. Keď je súbor s rovnakým názvom
 * v inom podpriečinku, pieseň sa len presunula do inej zbierky.
 *
 * @param {string[]} lostIds    identifikátory, ktoré v knižnici končia
 * @param {Iterable<string>} folderIds  identifikátory piesní zo súborov v priečinku
 * @returns {{moved: Map<string,string>, elsewhere: Set<string>}}
 *          moved     – staré id → nové id (len keď je kandidát jediný),
 *          elsewhere – staré id, ktorých súbor je niekde inde (aj viackrát)
 */
export function matchMovedSongs(lostIds, folderIds) {
  const byKey = new Map();
  for (const id of folderIds) {
    const key = fileKey(id);
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(id);
  }
  const moved = new Map();
  const elsewhere = new Set();
  for (const id of lostIds) {
    const candidates = (byKey.get(fileKey(id)) || []).filter((other) => other !== id);
    if (!candidates.length) continue;
    elsewhere.add(id);
    if (candidates.length === 1) moved.set(id, candidates[0]);
  }
  return { moved, elsewhere };
}
