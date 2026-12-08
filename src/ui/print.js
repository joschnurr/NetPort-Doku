// Druckansichten (Übersicht, Freigabeliste, Dokumentation) und das eigenständige Bild-SVG,
// das auch der PNG-Export nutzt. „PDF“ = im Druckdialog „Als PDF speichern“.
import { T, esc } from './texte.js';
import { SPALTEN, freigabeZeilen } from '../core/exports.js';
import { geraetRechteck } from '../core/geometry.js';
import { zeigeHinweis } from './dialogs.js';

const RAND = 30;
// Eigenständige Stile: Ein als Bild geladenes SVG sieht das Stylesheet der Seite nicht.
const BILD_CSS = `
text { font-family: "Segoe UI", system-ui, sans-serif; }
.geraet rect { fill: #fff; stroke: #57606a; stroke-width: 1.2; }
.geraet text { font-size: 12px; fill: #57606a; }
.geraet text.name { font-size: 13px; font-weight: 600; fill: #1d2125; }
.geraet circle, .vorschau, .treffer { display: none; }
.kante .strich { stroke: #57606a; stroke-width: 1.6; fill: none; }
.kante .label-hg { fill: #fff; stroke: #d0d7de; }
.kante .label { font-size: 11px; fill: #1d2125; }`;

// Klon des Blatts ohne Zoom/Verschiebung und Auswahl, zugeschnitten auf die Geräte.
export function bildSvg(project, svg) {
  const klon = svg.cloneNode(true);
  klon.querySelector('.welt')?.removeAttribute('transform');
  klon.querySelector('.vorschau')?.remove();
  for (const el of klon.querySelectorAll('.ausgewaehlt')) el.classList.remove('ausgewaehlt');
  const r = project.devices.map(geraetRechteck);
  const x0 = r.length ? Math.min(...r.map((q) => q.x)) - RAND : 0;
  const y0 = r.length ? Math.min(...r.map((q) => q.y)) - RAND : 0;
  const breite = r.length ? Math.max(...r.map((q) => q.x + q.w)) + RAND - x0 : 200;
  const hoehe = r.length ? Math.max(...r.map((q) => q.y + q.h)) + RAND - y0 : 100;
  klon.setAttribute('viewBox', `${x0} ${y0} ${breite} ${hoehe}`);
  klon.setAttribute('width', breite);
  klon.setAttribute('height', hoehe);
  klon.removeAttribute('class');
  klon.removeAttribute('tabindex');
  const stil = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  stil.textContent = BILD_CSS;
  klon.prepend(stil);
  return { element: klon, text: new XMLSerializer().serializeToString(klon), breite, hoehe };
}

const kopf = (meta) => `<header class="druckkopf"><h1>${esc(meta.name || T.ohneName)}</h1>
  <p>${[[T.kunde, meta.kunde], [T.bearbeiter, meta.bearbeiter], [T.datum, meta.datum]].filter(([, v]) => v).map(([l, v]) => `${l}: ${esc(v)}`).join(' · ')}</p>
  <p class="erstellt">${T.erstelltMit}</p></header>`;

const tabelle = (project) => `<h2>${T.freigaben}</h2><table class="freigabe"><thead><tr>${SPALTEN.map((s) => `<th>${esc(s)}</th>`).join('')}</tr></thead>
  <tbody>${freigabeZeilen(project).map((z) => `<tr>${z.map((f) => `<td>${esc(f)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

export function druckansicht(store, art, svg) {
  const { project } = store.get();
  document.getElementById('druck')?.remove();
  const druck = document.createElement('div');
  druck.id = 'druck';
  druck.innerHTML = kopf(project.meta) + (art === 'freigabe' ? '' : `<div class="druckbild"></div>`) + (art === 'uebersicht' ? '' : tabelle(project));
  if (art !== 'freigabe') druck.querySelector('.druckbild').append(bildSvg(project, svg).element);
  document.body.append(druck);
  document.body.classList.add('druckt');
  const aufraeumen = () => { druck.remove(); document.body.classList.remove('druckt'); window.removeEventListener('afterprint', aufraeumen); };
  window.addEventListener('afterprint', aufraeumen);
  zeigeHinweis(T.pdfHinweis);
  window.print();
}
