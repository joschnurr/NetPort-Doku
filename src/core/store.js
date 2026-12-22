// Zentraler Zustand. Grafik und Tabelle lesen nur hier und ändern nur über apply() –
// so können die beiden Ansichten nicht auseinanderlaufen.
import { createProject } from './model.js';
import { serializeProject, parseProject } from './io.js';
import { STANDARD_POOL, parsePool, serializePool } from './pool.js';

const UNDO_TIEFE = 100;
// Notfallkopie je Fenster/Tab unter eigenem Schlüssel „netzplan.notfall.<Startzeit>-<Zufall>“: Alle
// Tabs teilen sich den Speicher, ein gemeinsamer Schlüssel ließ sie sich gegenseitig löschen. Der
// Schlüssel ohne Zusatz stammt aus Versionen bis 0.12 und wird noch gelesen.
const KEY_NOTFALL = 'netzplan.notfall';
const KEY_POOL = 'netzplan.pool';

// localStorage kann fehlen, gesperrt oder voll sein (privates Fenster, file://-Regeln):
// jeder Zugriff ist abgesichert, der Store läuft dann eben ohne Notfallkopie.
function sicher(fn, ersatz = null) {
  try { return fn(); } catch { return ersatz; }
}

function standardStorage() {
  return sicher(() => globalThis.localStorage ?? null);
}

// Gewählte Geräte (seit 0.9 auch mehrere): auswahl = { art: 'device', id, ids? } – id ist das zuletzt
// angeklickte, ids (ab zwei Geräten) alle. Ergebnis: Liste der IDs, leer ohne Geräteauswahl.
export const gewaehlteGeraete = (auswahl) => (auswahl?.art === 'device' ? (auswahl.ids?.length ? auswahl.ids : [auswahl.id]) : []);
export const geraeteAuswahl = (ids, id = ids.at(-1)) => {
  const liste = [...new Set(ids)];
  if (!liste.length) return null;
  return liste.length === 1 ? { art: 'device', id: liste[0] } : { art: 'device', id: liste.includes(id) ? id : liste.at(-1), ids: liste };
};

// Schlüssel aller Notfallkopien, neueste zuerst.
const kopieSchluesselAlle = (storage) => sicher(() => Array.from({ length: storage?.length ?? 0 }, (_, i) => storage.key(i))
  .filter((k) => k?.startsWith(KEY_NOTFALL)).sort().reverse(), []);

// beiKopieFehler: wird gerufen, wenn sich die Notfallkopie nicht schreiben lässt (Speicher voll).
export function createStore({ storage = standardStorage(), project, pool, beiKopieFehler = () => {} } = {}) {
  const kopieSchluessel = `${KEY_NOTFALL}.${String(Date.now()).padStart(15, '0')}-${Math.random().toString(36).slice(2, 8)}`;
  let angeboten = null; // Schlüssel der Kopie, die holeNotfallkopie() zuletzt geliefert hat
  let fehlerGemeldet = false;
  const gemerkterPool = sicher(() => {
    const t = storage?.getItem(KEY_POOL);
    return t ? parsePool(t) : null;
  });
  let zustand = { project: project ?? createProject(), pool: pool ?? gemerkterPool ?? STANDARD_POOL, auswahl: null };
  let zurueck = [];
  let vor = [];
  let gespeichert = zustand.project;
  const hoerer = new Set();

  const melden = () => { for (const h of [...hoerer]) h(zustand); };

  const auswahlNochGueltig = (auswahl, p) => {
    if (!auswahl) return null;
    if (auswahl.art === 'device' && auswahl.ids) {
      const da = new Set(p.devices.map((d) => d.id));
      const ids = auswahl.ids.filter((id) => da.has(id));
      if (!ids.length) return null;
      return ids.length === 1 ? { art: 'device', id: ids[0] } : { art: 'device', id: da.has(auswahl.id) ? auswahl.id : ids[0], ids };
    }
    const liste = auswahl.art === 'device' ? p.devices : p.connections;
    return liste.some((x) => x.id === auswahl.id) ? auswahl : null;
  };

  // Die Notfallkopie hält nur, was in keiner Datei steht: entspricht der Stand dem zuletzt
  // geöffneten/gespeicherten, wird sie gelöscht – sonst käme nach bloßem Öffnen beim nächsten
  // Start die Frage „Letzten Stand wiederherstellen?“.
  // Ergebnis false = Kopie nötig, aber nicht geschrieben; gemeldet wird das einmal je Störung.
  const sichereNotfallkopie = () => {
    if (zustand.project === gespeichert) { sicher(() => storage?.removeItem(kopieSchluessel)); return true; }
    const ok = sicher(() => { storage.setItem(kopieSchluessel, serializeProject(zustand.project)); return true; }, false);
    if (!ok && !fehlerGemeldet) beiKopieFehler();
    fehlerGemeldet = !ok;
    return ok;
  };

  const setzeProjekt = (p) => {
    zustand = { ...zustand, project: p, auswahl: auswahlNochGueltig(zustand.auswahl, p) };
    sichereNotfallkopie();
    melden();
  };

  return {
    get: () => zustand,

    apply(fn) {
      const r = fn(zustand.project);
      if (r && r.error) return { error: r.error };
      const neu = r && r.project ? r.project : r;
      if (!neu || neu === zustand.project) return {};
      zurueck = [...zurueck, zustand.project].slice(-UNDO_TIEFE);
      vor = [];
      setzeProjekt(neu);
      return {};
    },

    undo() {
      if (!zurueck.length) return;
      vor = [...vor, zustand.project];
      const p = zurueck[zurueck.length - 1];
      zurueck = zurueck.slice(0, -1);
      setzeProjekt(p);
    },

    redo() {
      if (!vor.length) return;
      zurueck = [...zurueck, zustand.project];
      const p = vor[vor.length - 1];
      vor = vor.slice(0, -1);
      setzeProjekt(p);
    },

    canUndo: () => zurueck.length > 0,
    canRedo: () => vor.length > 0,

    // Öffnen/Neu: anderer Stand, alter Verlauf passt nicht mehr dazu.
    ersetzeProjekt(p) {
      zurueck = [];
      vor = [];
      gespeichert = p;
      setzeProjekt(p);
    },

    // Rückgabe gespeichert:false = Browserspeicher voll/gesperrt; der Pool gilt im Fenster
    // trotzdem, die Oberfläche bittet dann, die Bibliothek als Datei zu sichern.
    setPool(neuerPool) {
      zustand = { ...zustand, pool: neuerPool };
      const gespeichert = sicher(() => { storage?.setItem(KEY_POOL, serializePool(neuerPool)); return true; }, false);
      melden();
      return { gespeichert };
    },

    setAuswahl(auswahl) {
      zustand = { ...zustand, auswahl: auswahlNochGueltig(auswahl, zustand.project) };
      melden();
    },

    isDirty: () => zustand.project !== gespeichert,
    // stand: der Stand, der tatsächlich in der Datei steht (beim asynchronen Schreiben kann
    // sich das Projekt inzwischen geändert haben – dann bleibt es „ungespeichert“).
    markSaved(stand = zustand.project) { gespeichert = stand; sichereNotfallkopie(); melden(); },

    subscribe(h) {
      hoerer.add(h);
      return () => hoerer.delete(h);
    },

    kopieSchluessel,

    // Neueste lesbare Kopie (auch aus anderen, geschlossenen Tabs).
    holeNotfallkopie() {
      for (const k of kopieSchluesselAlle(storage)) {
        const p = sicher(() => parseProject(storage.getItem(k)).project ?? null);
        if (p) { angeboten = k; return p; }
      }
      angeboten = null;
      return null;
    },

    // Die eigene und die gerade angebotene Kopie löschen – nie die der übrigen Tabs.
    verwerfeNotfallkopie() {
      for (const k of [kopieSchluessel, angeboten]) if (k) sicher(() => storage?.removeItem(k));
      angeboten = null;
    },

    // Nach dem Wiederherstellen: Der Stand liegt jetzt unter dem eigenen Schlüssel, die Vorlage kann
    // weg – aber nur, wenn die eigene Kopie wirklich geschrieben ist.
    uebernehmeNotfallkopie() {
      if (angeboten && angeboten !== kopieSchluessel && sichereNotfallkopie()) sicher(() => storage?.removeItem(angeboten));
      angeboten = null;
    },

    // Aus dem storage-Ereignis: Hat ein anderer Tab unsere Kopie verworfen, neu schreiben.
    speicherGeaendert(schluessel) {
      if (schluessel === kopieSchluessel || schluessel === null) sichereNotfallkopie();
    },
  };
}
