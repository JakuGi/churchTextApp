// Načítanie .xml súborov z priečinka (alebo výberu súborov) do knižnice.

import { parseSongFile } from './songs.js';
import { store } from './store.js';

function folderOf(file, fallback) {
  const path = file.webkitRelativePath || file.relativePath || '';
  const parts = path.split('/').filter(Boolean);
  if (parts.length > 1) return parts[parts.length - 2];
  return fallback || 'Ostatné';
}

/** Odhad číselníka podľa názvu priečinka: "JKS", "LS", "Liturgicky spevnik". */
export function systemForFolder(folderName, defaultSystem) {
  const name = String(folderName || '').toUpperCase();
  if (/\bJKS\b|JEDNOTN/.test(name)) return 'JKS';
  if (/\bLS\b|LITURGIC/.test(name)) return 'LS';
  return defaultSystem && /^JKS|LS$/.test(defaultSystem) ? '' : '';
}

/**
 * @param {FileList|File[]} fileList
 * @param {{folderName?:string, system?:string, restore?:boolean, onProgress?:Function}} options
 *        restore – súbor môže byť záloha knižnice; piesne z nej idú do zbierok
 *                  zapísaných v zálohe (inak rozhoduje priečinok)
 */
export async function importFiles(fileList, options = {}) {
  const files = Array.from(fileList).filter((file) => /\.xml$/i.test(file.name));
  // idsByPath: ktoré piesne vznikli z ktorého súboru (len pre súbory s `path`,
  // t. j. z priečinka s piesňami) – podľa toho sa vedie súpis súborov.
  const result = { files: files.length, songs: 0, folders: new Set(), errors: [], idsByPath: new Map() };
  if (!files.length) return result;

  const songs = [];
  const importedAt = Date.now();
  // Číselník zbierky nastavený v Nastaveniach má prednosť pred odhadom z názvu.
  let known = new Map();
  try {
    known = new Map(((await store.folders()) || []).map((item) => [item.name, item.system || '']));
  } catch (error) { /* bez uložených zbierok */ }
  const folderSystem = (folder) => (options.system
    || (known.has(folder) ? known.get(folder) : systemForFolder(folder)) || '').toUpperCase();

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const folder = options.folderName || folderOf(file, options.folderName);
    const system = folderSystem(folder);
    try {
      const text = await file.text();
      const parsed = parseSongFile(text, {
        folder,
        fileName: file.name,
        folderSystem: system,
        importedAt,
        restore: !!options.restore,
      });
      if (!parsed.length) result.errors.push(`${file.name}: nenašli sa slohy`);
      songs.push(...parsed);
      if (file.path) result.idsByPath.set(file.path, parsed.map((song) => song.id));
      // Zbierka je podľa priečinka; len záloha knižnice (options.restore)
      // si ju nesie v sebe a obnoví piesne do viacerých zbierok naraz.
      for (const song of parsed) result.folders.add(song.folder);
    } catch (error) {
      result.errors.push(`${file.name}: ${error.message}`);
    }
    if (options.onProgress) options.onProgress(i + 1, files.length);
  }

  if (songs.length) await store.putSongs(songs);
  result.list = songs;
  for (const folder of result.folders) {
    const inFolder = songs.filter((song) => song.folder === folder);
    await store.putFolder({
      name: folder,
      system: known.has(folder) ? known.get(folder)
        : (options.restore ? (systemForFolder(folder) || (inFolder.find((s) => s.system) || {}).system || '') : folderSystem(folder)).toUpperCase(),
      count: inFolder.length,
      updatedAt: importedAt,
    });
  }
  result.songs = songs.length;
  result.folders = Array.from(result.folders);
  return result;
}
