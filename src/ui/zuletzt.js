// Zuletzt geöffnete Dateien (seit 0.14): Gemerkt wird nur der Verweis auf die Datei (File System
// Access API, in IndexedDB), nie ihr Inhalt – geöffnet wird also immer der aktuelle Stand von der
// Platte. Das können Chrome und Edge (lokal oder https); andere Browser haben keinen solchen Verweis.
const DB = 'netport-doku';
const LAGER = 'zuletzt';
export const ZULETZT_MAX = 5;

const warte = (anfrage) => new Promise((ok, fehler) => { anfrage.onsuccess = () => ok(anfrage.result); anfrage.onerror = () => fehler(anfrage.error); });

async function lager(modus) {
  const oeffnen = indexedDB.open(DB, 1);
  oeffnen.onupgradeneeded = () => oeffnen.result.createObjectStore(LAGER);
  const db = await warte(oeffnen);
  const t = db.transaction(LAGER, modus);
  t.oncomplete = () => db.close(); t.onabort = () => db.close();
  return t.objectStore(LAGER);
}

export const kannZuletzt = () => typeof window.showOpenFilePicker === 'function' && typeof indexedDB !== 'undefined';

// Liste [{ name, anlage, zeit, handle }], neueste zuerst; leer bei jedem Fehler.
export async function ladeZuletzt() {
  if (!kannZuletzt()) return [];
  try { return (await warte((await lager('readonly')).get('liste'))) ?? []; } catch { return []; }
}

async function schreibe(liste) {
  try { await warte((await lager('readwrite')).put(liste, 'liste')); } catch { /* Komfort, kein Muss */ }
}

// Neuer Eintrag nach vorn; dieselbe Datei steht nur einmal da. gleich(a, b) → Promise<boolean>.
export async function einreihen(liste, neu, gleich) {
  const rest = [];
  for (const e of liste) if (!(await gleich(e.handle, neu.handle))) rest.push(e);
  return [neu, ...rest].slice(0, ZULETZT_MAX);
}

const selbeDatei = async (a, b) => { try { return await a.isSameEntry(b); } catch { return false; } };

export async function merkeZuletzt(handle, anlage) {
  if (!handle || !kannZuletzt()) return;
  await schreibe(await einreihen(await ladeZuletzt(), { name: handle.name, anlage: anlage ?? '', zeit: Date.now(), handle }, selbeDatei));
}

export async function vergissZuletzt(eintrag) {
  const liste = await ladeZuletzt();
  const rest = [];
  for (const e of liste) if (!(await selbeDatei(e.handle, eintrag.handle))) rest.push(e);
  await schreibe(rest);
}

export const leereZuletzt = () => schreibe([]);
