// Dateien: Projekt öffnen/speichern, Pool laden/speichern, CSV, PNG. Alles lokal, kein Netzwerk.
// Speichern: Chrome/Edge können über den Dateidialog des Systems eine Datei wählen und später
// wieder in dieselbe Datei schreiben (File System Access API). Ohne diese Schnittstelle
// (Firefox) ist Speichern ein Download; „Speichern unter …“ fragt dann nach dem Dateinamen.
import { T } from './texte.js';
import { createProject } from '../core/model.js';
import { serializeProject, parseProject, dateiname } from '../core/io.js';
import { parsePool, serializePool, fuehreZusammen, bilderAusProjekt, standardTypenBehalteBilder } from '../core/pool.js';
import { SPALTEN, freigabeZeilen, GERAETE_SPALTEN, geraeteZeilen, toCsv, zuLangeIps, mappe, mappeVorlage } from '../core/exports.js';
import { importiereCsv, importiereMappe } from '../core/csvimport.js';
import { schreibeXlsx, leseXlsx, istXlsx, istAltesExcel, FEHLER_XLSX } from '../core/xlsx.js';
import { zeigeFehler, zeigeHinweis, zeigeBericht, speicherePool } from './dialogs.js';
import { bildSvg } from './print.js';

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

function waehleDatei(accept, beiText) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = accept;
  input.addEventListener('change', () => {
    const datei = input.files?.[0];
    if (!datei) return;
    const leser = new FileReader();
    leser.onload = () => beiText(String(leser.result), datei);
    leser.onerror = () => zeigeFehler(T.dateiNichtLesbar);
    leser.readAsText(datei);
  });
  input.click();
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
const JSON_TYPEN = [{ description: 'NetPort-Doku-Anlage', accept: { 'application/json': ['.json'] } }];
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
    await schreibeIn(store, await window.showSaveFilePicker({ suggestedName: vorschlag, types: JSON_TYPEN }));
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
  store.ersetzeProjekt(r.project);
  if (r.warnung) zeigeHinweis(r.warnung);
}

export async function oeffne(store) {
  if (!verwerfenOk(store)) return;
  if (typeof window.showOpenFilePicker !== 'function') {
    waehleDatei('.json,application/json', (text, datei) => uebernehme(store, text, null, datei.name));
    return;
  }
  try {
    const [handle] = await window.showOpenFilePicker({ types: JSON_TYPEN, multiple: false });
    const datei = await handle.getFile();
    uebernehme(store, await alsText(datei), handle, handle.name);
  } catch (e) {
    if (!abgebrochen(e)) zeigeFehler(T.dateiNichtLesbar);
  }
}

// Bibliothek = Gerätetypen + eigene Bilder in einer Datei (seit 0.7, vorher „Pool“). Zum
// Weitergeben an Kollegen und für den anderen Rechner; Hinzuladen führt zusammen.
const leseBibliothek = (beiPool) => waehleDatei('.json,application/json', (text) => {
  let pool;
  try {
    pool = parsePool(text);
  } catch (e) {
    return void zeigeFehler(e.message);
  }
  beiPool(pool);
});

export function bibliothekSpeichern(store) {
  herunterladen('Bibliothek.netport-bibliothek.json', new Blob([serializePool(store.get().pool)], { type: 'application/json' }));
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

export function exportGeraeteCsv(store) {
  const { project } = store.get();
  herunterladen(`${anlagenName(project)}-Geraeteliste.csv`, new Blob([toCsv(GERAETE_SPALTEN, geraeteZeilen(project))], { type: 'text/csv;charset=utf-8' }));
  meldeZuLangeIps(project);
}

const xlsxBlob = (blaetter) => new Blob([schreibeXlsx(blaetter)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

// Beide Listen als eine Excel-Arbeitsmappe (zwei Blätter) – der Import liest sie genauso wieder.
export function exportXlsx(store) {
  const { project } = store.get();
  herunterladen(`${anlagenName(project)}.xlsx`, xlsxBlob(mappe(project)));
  meldeZuLangeIps(project);
}

export const vorlageXlsx = () => herunterladen('Vorlage-NetPort-Doku.xlsx', xlsxBlob(mappeVorlage()));

export function vorlageCsv(art) {
  const [name, spalten] = art === 'geraete' ? ['Vorlage-Geraeteliste.csv', GERAETE_SPALTEN] : ['Vorlage-Regel-Freigaben.csv', SPALTEN.slice(1)];
  herunterladen(name, new Blob([toCsv(spalten, [])], { type: 'text/csv;charset=utf-8' }));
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
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.xlsx,.xlsm,.csv,.txt,text/csv';
  input.addEventListener('change', () => {
    const datei = input.files?.[0];
    if (!datei) return;
    const leser = new FileReader();
    leser.onload = async () => {
      const { project, pool } = store.get();
      const r = await leseImport(new Uint8Array(leser.result), project, pool);
      if (r.error) return void zeigeFehler(r.error);
      const { bericht } = r;
      if (bericht.geraeteNeu || bericht.geraeteGeaendert || bericht.verbindungenNeu) store.apply(() => r.project);
      zeigeBericht(T.dlgImport, bericht);
    };
    leser.onerror = () => zeigeFehler(T.dateiNichtLesbar);
    leser.readAsArrayBuffer(datei);
  });
  input.click();
}

export function exportCsv(store) {
  const { project } = store.get();
  herunterladen(`${anlagenName(project)}-Regel-Freigaben.csv`, new Blob([toCsv(SPALTEN, freigabeZeilen(project))], { type: 'text/csv;charset=utf-8' }));
  meldeZuLangeIps(project);
}

// SVG als Bild laden, auf ein Canvas mit doppelter Auflösung malen, als PNG herunterladen.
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
    c.toBlob((blob) => (blob ? herunterladen(`${anlagenName(project)}.png`, blob) : zeigeFehler(T.pngFehler)), 'image/png');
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
  } else {
    store.verwerfeNotfallkopie();
  }
}
