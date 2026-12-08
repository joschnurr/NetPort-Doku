// Dateien: Projekt öffnen/speichern, Pool laden/speichern, CSV, PNG. Alles lokal –
// Speichern ist ein Download, Öffnen ein Dateiauswahl-Feld, kein Netzwerk.
import { T } from './texte.js';
import { createProject } from '../core/model.js';
import { serializeProject, parseProject, dateiname } from '../core/io.js';
import { parsePool, serializePool, STANDARD_POOL } from '../core/pool.js';
import { SPALTEN, freigabeZeilen, toCsv } from '../core/exports.js';
import { zeigeFehler, zeigeHinweis } from './dialogs.js';
import { bildSvg } from './print.js';

const anlagenName = (project) => dateiname(project).replace(/\.netzplan\.json$/, '');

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
    leser.onload = () => beiText(String(leser.result));
    leser.onerror = () => zeigeFehler(T.dateiNichtLesbar);
    leser.readAsText(datei);
  });
  input.click();
}

const verwerfenOk = (store) => !store.isDirty() || window.confirm(T.verwerfenFrage);

export function speichere(store) {
  const { project } = store.get();
  herunterladen(dateiname(project), new Blob([serializeProject(project)], { type: 'application/json' }));
  store.markSaved();
  store.verwerfeNotfallkopie();
}

export function neu(store) {
  if (verwerfenOk(store)) store.ersetzeProjekt(createProject());
}

export function oeffne(store) {
  if (!verwerfenOk(store)) return;
  waehleDatei('.json,application/json', (text) => {
    const r = parseProject(text);
    if (r.error) return void zeigeFehler(r.error);
    store.ersetzeProjekt(r.project);
    if (r.warnung) zeigeHinweis(r.warnung);
  });
}

export function poolLaden(store) {
  waehleDatei('.json,application/json', (text) => {
    try {
      store.setPool(parsePool(text));
    } catch (e) {
      zeigeFehler(e.message);
    }
  });
}

export function poolSpeichern(store) {
  herunterladen('Geraetepool.netzplan-pool.json', new Blob([serializePool(store.get().pool)], { type: 'application/json' }));
}

export function poolStandard(store) {
  if (window.confirm(T.poolStandardFrage)) store.setPool(STANDARD_POOL);
}

export function exportCsv(store) {
  const { project } = store.get();
  herunterladen(`${anlagenName(project)}-Freigaben.csv`, new Blob([toCsv(SPALTEN, freigabeZeilen(project))], { type: 'text/csv;charset=utf-8' }));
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
