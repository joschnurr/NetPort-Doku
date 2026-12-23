// Dateien: Projekt öffnen/speichern, Pool laden/speichern, CSV, PNG. Alles lokal, kein Netzwerk.
// Speichern: Chrome/Edge können über den Dateidialog des Systems eine Datei wählen und später
// wieder in dieselbe Datei schreiben (File System Access API). Ohne diese Schnittstelle
// (Firefox) ist Speichern ein Download; „Speichern unter …“ fragt dann nach dem Dateinamen.
import { T } from './texte.js';
import { createProject } from '../core/model.js';
import { serializeProject, parseProject, dateiname } from '../core/io.js';
import { parsePool, serializePool, fuehreZusammen, bilderAusProjekt, standardTypenBehalteBilder } from '../core/pool.js';
import { SPALTEN, freigabeSpalten, freigabeZeilen, GERAETE_SPALTEN, geraeteSpalten, geraeteZeilen, NAT_SPALTEN, natZeilen, toCsv, zuLangeIps, mappe, mappeVorlage } from '../core/exports.js';
import { importiereCsv, importiereMappe } from '../core/csvimport.js';
import { schreibeXlsx, leseXlsx, istXlsx, istAltesExcel, FEHLER_XLSX } from '../core/xlsx.js';
import { zeigeFehler, zeigeHinweis, zeigeBericht, speicherePool } from './dialogs.js';
import { bildSvg } from './print.js';
import { ladeZuletzt, merkeZuletzt, vergissZuletzt } from './zuletzt.js';

const anlagenName = (project) => dateiname(project).replace(/\.netport\.json$/, '');

export function herunterladen(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// Datei wählen: mit bekannter Projektdatei öffnet der Dialog in deren Ordner, sonst die normale
// Dateiauswahl des Browsers. typen: wie bei der File System Access API.
async function waehleDatei(accept, typen, beiDatei) {
  if (dateiHandle && typeof window.showOpenFilePicker === 'function') {
    try {
      const [handle] = await window.showOpenFilePicker({ types: typen, multiple: false, startIn: dateiHandle });
      beiDatei(await handle.getFile());
    } catch (e) {
      if (!abgebrochen(e)) zeigeFehler(T.dateiNichtLesbar);
    }
    return;
  }
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = accept;
  input.addEventListener('change', () => { if (input.files?.[0]) beiDatei(input.files[0]); });
  input.click();
}

const waehleText = (accept, typen, beiText) => waehleDatei(accept, typen, async (datei) => {
  let inhalt;
  try { inhalt = await alsText(datei); } catch { return void zeigeFehler(T.dateiNichtLesbar); }
  beiText(inhalt, datei);
});

// Export ablegen: mit bekannter Projektdatei über „Speichern unter“ in deren Ordner, sonst als
// Download. Ergebnis false = abgebrochen oder fehlgeschlagen.
async function legeAb(name, blob, typen) {
  if (!dateiHandle || typeof window.showSaveFilePicker !== 'function') {
    herunterladen(name, blob);
    return true;
  }
  let ziel;
  try {
    ziel = await window.showSaveFilePicker({ suggestedName: name, types: typen, startIn: dateiHandle });
  } catch (e) {
    if (abgebrochen(e)) return false;
    herunterladen(name, blob); // Dialog nicht erlaubt: lieber als Download als gar nicht
    return true;
  }
  try {
    const schreiber = await ziel.createWritable();
    await schreiber.write(blob);
    await schreiber.close();
  } catch (e) {
    zeigeFehler(T.exportFehler(ziel.name, e?.message ?? ''));
    return false;
  }
  zeigeHinweis(T.gespeichertIn(ziel.name));
  return true;
}

const alsText = (datei) => new Promise((ok, fehler) => {
  const leser = new FileReader();
  leser.onload = () => ok(String(leser.result));
  leser.onerror = () => fehler(leser.error);
  leser.readAsText(datei);
});

const verwerfenOk = (store) => !store.isDirty() || window.confirm(T.verwerfenFrage);

// Datei, in die „Speichern“ schreibt – gesetzt durch „Speichern unter …“ oder Öffnen über den
// Dateidialog (nur mit File System Access API); „Neu“ löst sie.
let dateiHandle = null;
// Name der Datei, in der die Anlage steht (nach Öffnen oder „Speichern unter …“); ohne
// Dateidialog nimmt „Speichern“ diesen Namen für den Download. Änderungen melden ein Ereignis,
// damit die Kopfzeile den Namen zeigt.
let dateiName = '';
const setzeDatei = (handle, name) => {
  dateiHandle = handle;
  dateiName = name;
  window.dispatchEvent(new CustomEvent('netzplan-datei', { detail: { name } }));
};
export const aktuelleDatei = () => dateiName;
export const mitDateiverweis = () => dateiHandle !== null;
const JSON_TYPEN = [{ description: T.dateiarten.anlage, accept: { 'application/json': ['.json'] } }];
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const CSV_TYPEN = [{ description: 'CSV', accept: { 'text/csv': ['.csv'] } }];
const XLSX_TYPEN = [{ description: T.dateiarten.excel, accept: { [XLSX_MIME]: ['.xlsx'] } }];
const PNG_TYPEN = [{ description: 'PNG', accept: { 'image/png': ['.png'] } }];
const BIBLIOTHEK_TYPEN = [{ description: T.dateiarten.bibliothek, accept: { 'application/json': ['.json'] } }];
const IMPORT_TYPEN = [{ description: T.dateiarten.import, accept: { [XLSX_MIME]: ['.xlsx', '.xlsm'], 'text/csv': ['.csv', '.txt'] } }];
// Startordner der Dialoge = Ordner der Projektdatei, sobald sie bekannt ist.
const imProjektordner = () => (dateiHandle ? { startIn: dateiHandle } : {});
const abgebrochen = (e) => e?.name === 'AbortError';

function alsDownload(store, name) {
  const { project } = store.get();
  herunterladen(name, new Blob([serializeProject(project)], { type: 'application/json' }));
  store.markSaved(project);
  store.verwerfeNotfallkopie();
}

async function schreibeIn(store, handle) {
  const { project } = store.get();
  const schreiber = await handle.createWritable();
  await schreiber.write(serializeProject(project));
  await schreiber.close();
  setzeDatei(handle, handle.name);
  merkeZuletzt(handle, project.meta.name);
  store.markSaved(project);
  store.verwerfeNotfallkopie();
  zeigeHinweis(T.gespeichertIn(handle.name));
}

export async function speichere(store) {
  if (!dateiHandle) return void alsDownload(store, dateiName || dateiname(store.get().project));
  try {
    await schreibeIn(store, dateiHandle);
  } catch (e) {
    if (!abgebrochen(e)) zeigeFehler(T.speichernFehler(e?.message ?? ''));
  }
}

// Name aus der Eingabe: ohne Endung bekommt er „.netport.json“, Unerlaubtes wird ersetzt.
export function dateinameAusEingabe(eingabe) {
  const name = String(eingabe).trim().replace(/[\\/:*?"<>|]+/g, '_');
  if (!name) return '';
  return /\.json$/i.test(name) ? name : `${name}.netport.json`;
}

export async function speichereUnter(store) {
  const vorschlag = dateiName || dateiname(store.get().project);
  if (typeof window.showSaveFilePicker !== 'function') {
    // Ohne Dateidialog: Name abfragen und erklären, warum es keinen Ordner-Dialog gibt.
    const ort = window.isSecureContext === false ? `${T.speichernUnterUnsicher}\n\n${T.speichernUnterOrt}` : T.speichernUnterOrt;
    const eingabe = window.prompt(`${T.speichernUnterFrage}\n\n${ort}`, vorschlag);
    if (eingabe === null) return;
    const name = dateinameAusEingabe(eingabe);
    if (!name) return void zeigeFehler(T.dateinameLeer);
    alsDownload(store, name);
    setzeDatei(null, name);
    zeigeHinweis(T.alsDownloadGespeichert(name));
    return;
  }
  try {
    await schreibeIn(store, await window.showSaveFilePicker({ suggestedName: vorschlag, types: JSON_TYPEN, ...imProjektordner() }));
  } catch (e) {
    if (!abgebrochen(e)) zeigeFehler(T.speichernFehler(e?.message ?? ''));
  }
}

export function neu(store) {
  if (!verwerfenOk(store)) return;
  setzeDatei(null, '');
  store.ersetzeProjekt(createProject());
}

function uebernehme(store, text, handle, name) {
  const r = parseProject(text);
  if (r.error) return void zeigeFehler(r.error);
  setzeDatei(handle, name);
  merkeZuletzt(handle, r.project.meta.name);
  store.ersetzeProjekt(r.project);
  if (r.warnung) zeigeHinweis(r.warnung);
}

export async function oeffne(store) {
  if (!verwerfenOk(store)) return;
  if (typeof window.showOpenFilePicker !== 'function') {
    waehleText('.json,application/json', JSON_TYPEN, (text, datei) => uebernehme(store, text, null, datei.name));
    return;
  }
  try {
    const [handle] = await window.showOpenFilePicker({ types: JSON_TYPEN, multiple: false, ...imProjektordner() });
    const datei = await handle.getFile();
    uebernehme(store, await alsText(datei), handle, handle.name);
  } catch (e) {
    if (!abgebrochen(e)) zeigeFehler(T.dateiNichtLesbar);
  }
}

// Eintrag aus „Zuletzt geöffnet“: Nach einem Neustart fragt der Browser erst um Erlaubnis.
export async function oeffneZuletzt(store, eintrag) {
  if (!verwerfenOk(store)) return;
  const { handle } = eintrag;
  try {
    const recht = { mode: 'readwrite' };
    const darf = await handle.queryPermission?.(recht) ?? 'granted';
    if (darf !== 'granted' && await handle.requestPermission(recht) !== 'granted') return void zeigeFehler(T.zuletztVerweigert(eintrag.name));
    uebernehme(store, await alsText(await handle.getFile()), handle, handle.name);
  } catch (e) {
    if (e?.name === 'NotFoundError') { await vergissZuletzt(eintrag); zeigeFehler(T.zuletztWeg(eintrag.name)); }
    else if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') zeigeFehler(T.zuletztVerweigert(eintrag.name));
    else if (!abgebrochen(e)) zeigeFehler(T.dateiNichtLesbar);
  }
}

// Nach dem Sprachwechsel (sprachwahl.js): Stand und Datei wiederherstellen. Der Verweis steht als
// neuester in der Liste; bis er geladen ist, gilt schon der Name.
export async function stelleNachNeuladenHer(store, key) {
  let stand;
  try { stand = JSON.parse(window.sessionStorage.getItem(key)); window.sessionStorage.removeItem(key); } catch { return false; }
  const project = stand && parseProject(stand.projekt).project;
  if (!project) return false;
  if (stand.ungespeichert) store.apply(() => project); else store.ersetzeProjekt(project);
  setzeDatei(null, stand.datei ?? '');
  if (stand.verweis) {
    const [e] = await ladeZuletzt();
    if (e?.name === stand.datei && !dateiHandle && dateiName === stand.datei) setzeDatei(e.handle, e.name);
  }
  return true;
}

// Bibliothek = Gerätetypen + eigene Bilder in einer Datei (seit 0.7, vorher „Pool“). Zum
// Weitergeben an Kollegen und für den anderen Rechner; Hinzuladen führt zusammen.
const leseBibliothek = (beiPool) => waehleText('.json,application/json', BIBLIOTHEK_TYPEN, (text) => {
  let pool;
  try {
    pool = parsePool(text);
  } catch (e) {
    return void zeigeFehler(e.message);
  }
  beiPool(pool);
});

export function bibliothekSpeichern(store) {
  return legeAb(T.dateinamen.bibliothek, new Blob([serializePool(store.get().pool)], { type: 'application/json' }), BIBLIOTHEK_TYPEN);
}

export function bibliothekHinzuladen(store) {
  leseBibliothek((fremd) => {
    const r = fuehreZusammen(store.get().pool, fremd);
    speicherePool(store, r.pool, T.hinzugeladen(r.typen, r.bilder, r.uebersprungen));
  });
}

export function bibliothekErsetzen(store) {
  leseBibliothek((pool) => { if (window.confirm(T.bibliothekErsetzenFrage)) speicherePool(store, pool); });
}

export function bilderAusAnlage(store) {
  const r = bilderAusProjekt(store.get().pool, store.get().project);
  if (!r.anzahl) return void zeigeHinweis(T.bilderUebernommen(0));
  speicherePool(store, r.pool, T.bilderUebernommen(r.anzahl));
}

export function standardTypen(store) {
  if (window.confirm(T.poolStandardFrage)) speicherePool(store, standardTypenBehalteBilder(store.get().pool));
}

// Gekürzte IPs nach dem Export melden, damit der Eingabefehler behoben wird.
const meldeZuLangeIps = (project) => {
  const liste = zuLangeIps(project);
  if (liste.length) zeigeFehler(T.ipGekuerzt(liste));
};

export async function exportGeraeteCsv(store) {
  const { project } = store.get();
  if (await legeAb(`${anlagenName(project)}-${T.dateinamen.geraeteliste}.csv`, csvBlob(geraeteSpalten(project), geraeteZeilen(project)), CSV_TYPEN)) meldeZuLangeIps(project);
}

// 1:1-NAT „außen → innen“, zum Einrichten der NAT-Router.
export async function exportNatCsv(store) {
  const { project } = store.get();
  const zeilen = natZeilen(project);
  if (!zeilen.length) return void zeigeHinweis(T.natListeLeer);
  await legeAb(`${anlagenName(project)}-${T.dateinamen.nat}.csv`, csvBlob(NAT_SPALTEN, zeilen), CSV_TYPEN);
}

const csvBlob = (spalten, zeilen) => new Blob([toCsv(spalten, zeilen)], { type: 'text/csv;charset=utf-8' });
const xlsxBlob = (blaetter) => new Blob([schreibeXlsx(blaetter)], { type: XLSX_MIME });

// Beide Listen als eine Excel-Arbeitsmappe (zwei Blätter) – der Import liest sie genauso wieder.
export async function exportXlsx(store) {
  const { project } = store.get();
  if (await legeAb(`${anlagenName(project)}.xlsx`, xlsxBlob(mappe(project)), XLSX_TYPEN)) meldeZuLangeIps(project);
}

export const vorlageXlsx = () => legeAb(T.dateinamen.vorlage, xlsxBlob(mappeVorlage()), XLSX_TYPEN);

export function vorlageCsv(art) {
  const [name, spalten] = art === 'geraete' ? [T.dateinamen.vorlageGeraete, GERAETE_SPALTEN] : [T.dateinamen.vorlageFreigaben, SPALTEN.slice(1)];
  return legeAb(name, csvBlob(spalten, []), CSV_TYPEN);
}

// Text einer CSV: UTF-8 (auch „CSV UTF-8“ aus Excel); ist das ungültig, Windows-1252 – so
// speichert das deutsche Excel „CSV (Trennzeichen-getrennt)“.
export function csvText(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

// Format am Inhalt erkennen, nicht an der Endung.
async function leseImport(bytes, project, pool) {
  if (istAltesExcel(bytes)) return { error: FEHLER_XLSX.ALT };
  if (!istXlsx(bytes)) return importiereCsv(project, csvText(bytes), pool);
  try {
    return importiereMappe(project, await leseXlsx(bytes), pool);
  } catch (e) {
    return { error: e.message };
  }
}

export function importiere(store) {
  waehleDatei('.xlsx,.xlsm,.csv,.txt,text/csv', IMPORT_TYPEN, (datei) => {
    const leser = new FileReader();
    leser.onload = async () => {
      const { project, pool } = store.get();
      const r = await leseImport(new Uint8Array(leser.result), project, pool);
      if (r.error) return void zeigeFehler(r.error);
      const { bericht } = r;
      if (bericht.geraeteNeu || bericht.geraeteGeaendert || bericht.verbindungenNeu || bericht.netzeNeu || bericht.netzeGeaendert) store.apply(() => r.project);
      zeigeBericht(T.dlgImport, bericht);
    };
    leser.onerror = () => zeigeFehler(T.dateiNichtLesbar);
    leser.readAsArrayBuffer(datei);
  });
}

export async function exportCsv(store) {
  const { project } = store.get();
  if (await legeAb(`${anlagenName(project)}-${T.dateinamen.freigaben}.csv`, csvBlob(freigabeSpalten(project), freigabeZeilen(project)), CSV_TYPEN)) meldeZuLangeIps(project);
}

// SVG als Bild laden, auf ein Canvas mit doppelter Auflösung malen, als PNG ablegen.
export function exportPng(store, svg) {
  const { project } = store.get();
  const { text, breite, hoehe } = bildSvg(project, svg);
  const bild = new Image();
  bild.onload = () => {
    const c = document.createElement('canvas');
    c.width = breite * 2;
    c.height = hoehe * 2;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bild, 0, 0, c.width, c.height);
    c.toBlob((blob) => (blob ? legeAb(`${anlagenName(project)}.png`, blob, PNG_TYPEN) : zeigeFehler(T.pngFehler)), 'image/png');
  };
  bild.onerror = () => zeigeFehler(T.pngFehler);
  bild.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
}

// Beim Start: Notfallkopie aus dem Browser anbieten, wenn sie etwas enthält.
export function notfallkopieAnbieten(store) {
  const kopie = store.holeNotfallkopie();
  const leer = !kopie || (!kopie.devices.length && !kopie.connections.length && !kopie.meta.name && !kopie.meta.kunde);
  if (leer) return;
  if (window.confirm(T.wiederherstellenFrage(kopie.meta.name))) {
    // Über apply, damit der Stand als ungespeichert gilt – er steht in keiner Datei.
    store.apply(() => kopie);
    store.uebernehmeNotfallkopie();
  } else {
    store.verwerfeNotfallkopie();
  }
}
