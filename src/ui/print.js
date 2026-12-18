// Druckansichten (Übersicht, Freigabeliste, Dokumentation) und das eigenständige Bild-SVG,
// das auch der PNG-Export nutzt. „PDF“ = im Druckdialog „Als PDF speichern“.
import { T, esc } from './texte.js';
import { DRUCK_SPALTEN, druckZeilen, zuLangeIps } from '../core/exports.js';
import { belegteRechtecke } from '../core/anordnung.js';
import { zweckListe, zweckFarbe } from '../core/zwecke.js';
import { zeigeHinweis, zeigeFehler } from './dialogs.js';
import { standKurz } from './stand.js';

const RAND = 30;
// Eigenständige Stile: Ein als Bild geladenes SVG sieht das Stylesheet der Seite nicht.
const BILD_CSS = `
text { font-family: "Segoe UI", system-ui, sans-serif; }
.geraet rect { fill: #fff; stroke: #57606a; stroke-width: var(--rahmen-breite, 1.2); }
.geraet text { font-size: 12px; fill: #57606a; }
.geraet text.name { font-size: 13px; font-weight: 600; fill: #1d2125; }
.geraet text.anschluss { font-size: 12px; font-weight: 600; fill: #1d2125; }
.geraet text.bemerkung { font-style: italic; }
.geraet line.trenner { stroke: #57606a; stroke-width: 0.8; stroke-dasharray: 3 2; }
.geraet text tspan.port-farbig { font-weight: 600; }
.geraet .symbol { stroke: #57606a; }
.geraet circle, .vorschau, .lasso, .treffer, .griff { display: none; }
.kante .strich { stroke: var(--farbe, #57606a); stroke-width: var(--linien-breite, 1.6); fill: none; stroke-linejoin: round; }
.spitze { fill: #57606a; }
.kante .label-hg { fill: #fff; stroke: var(--farbe, #d0d7de); }
.kante .label { font-size: 11px; fill: #1d2125; }
.gruppe-rahmen rect { fill: var(--farbe, #57606a); fill-opacity: .05; stroke: var(--farbe, #8c959f); stroke-width: 1.2; stroke-dasharray: 6 4; }
.gruppe-rahmen text { font-size: 12px; font-weight: 600; fill: var(--farbe, #57606a); }
.bild-legende text { font-size: 11px; fill: #1d2125; }
.bild-legende .titel { font-weight: 600; fill: #57606a; }`;

// Legende der Zweck-Farben als Zeile(n) unter dem Bild – nur wenn es Zwecke gibt.
const LEGENDE_ZEILE = 18;
const LEGENDE_TITEL = 100; // Platz für „Verwendungen:“ vor dem ersten Eintrag
function legendeSvg(project, x0, y0, breite) {
  const eintraege = zweckListe(project).map((z) => [z, zweckFarbe(project, z) ?? '#57606a']);
  if (!eintraege.length) return { svg: '', hoehe: 0 };
  const teile = [`<text class="titel" x="${x0}" y="${y0 + 12}">${esc(T.legende)}:</text>`];
  let x = x0 + LEGENDE_TITEL; let y = y0;
  for (const [z, f] of eintraege) {
    const w = 26 + z.length * 6.4;
    if (x + w > x0 + breite && x > x0 + LEGENDE_TITEL) { x = x0 + LEGENDE_TITEL; y += LEGENDE_ZEILE; }
    teile.push(`<line x1="${x}" y1="${y + 8}" x2="${x + 16}" y2="${y + 8}" stroke="${f}" stroke-width="3"/><text x="${x + 21}" y="${y + 12}">${esc(z)}</text>`);
    x += w + 12;
  }
  return { svg: `<g class="bild-legende">${teile.join('')}</g>`, hoehe: y - y0 + LEGENDE_ZEILE + 8 };
}

// Klon des Blatts ohne Zoom/Verschiebung und Auswahl, zugeschnitten auf die Geräte.
export function bildSvg(project, svg) {
  const klon = svg.cloneNode(true);
  klon.querySelector('.welt')?.removeAttribute('transform');
  klon.querySelector('.vorschau')?.remove();
  for (const el of klon.querySelectorAll('.ausgewaehlt')) el.classList.remove('ausgewaehlt');
  // Eigene IDs für die Kopie: In der Druckansicht steht sie im selben Dokument wie das
  // (beim Drucken ausgeblendete) Blatt. Mit gleichen IDs zeigten die Pfeile auf dessen
  // Pfeilspitzen-Marker – die werden in einem ausgeblendeten Teil nicht gezeichnet.
  for (const el of klon.querySelectorAll('[id]')) el.id = `bild-${el.id}`;
  for (const el of klon.querySelectorAll('[marker-end], [marker-start]')) {
    for (const attr of ['marker-end', 'marker-start']) {
      const wert = el.getAttribute(attr);
      if (wert) el.setAttribute(attr, wert.replace(/url\(#/g, 'url(#bild-'));
    }
  }
  const r = belegteRechtecke(project);
  const x0 = r.length ? Math.min(...r.map((q) => q.x)) - RAND : 0;
  const y0 = r.length ? Math.min(...r.map((q) => q.y)) - RAND : 0;
  const breite = r.length ? Math.max(...r.map((q) => q.x + q.w)) + RAND - x0 : 200;
  const unten = r.length ? Math.max(...r.map((q) => q.y + q.h)) + RAND : y0 + 100;
  const leg = legendeSvg(project, x0 + RAND, unten, Math.max(breite - 2 * RAND, 300));
  if (leg.svg) klon.querySelector('.welt')?.insertAdjacentHTML('beforeend', leg.svg);
  const hoehe = unten - y0 + leg.hoehe;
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
  <p class="erstellt">${T.erstelltMit} ${esc(standKurz)}</p></header>`;

// Die Leerzeilen in thead/tfoot wiederholen sich auf jeder Druckseite und ersetzen dort den
// oberen/unteren Seitenrand (der ist 0, damit der Browser keine Kopf-/Fußzeile mit Titel und
// Adresse druckt).
const randZeile = `<tr class="seitenrand"><td colspan="${DRUCK_SPALTEN.length}"></td></tr>`;
const tabelle = (project) => `<h2>${T.freigaben}</h2><table class="freigabe"><thead>${randZeile}<tr>${DRUCK_SPALTEN.map((s) => `<th>${esc(s)}</th>`).join('')}</tr></thead>
  <tfoot>${randZeile}</tfoot><tbody>${druckZeilen(project).map((z) => `<tr>${z.map((f) => `<td>${esc(f)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

export function druckansicht(store, art, svg) {
  const { project } = store.get();
  document.getElementById('druck')?.remove();
  const druck = document.createElement('div');
  druck.id = 'druck';
  druck.innerHTML = kopf(project.meta) + (art === 'freigabe' ? '' : `<div class="druckbild"></div>`) + (art === 'uebersicht' ? '' : tabelle(project));
  if (art !== 'freigabe') druck.querySelector('.druckbild').append(bildSvg(project, svg).element);
  document.body.append(druck);
  document.body.classList.add('druckt');
  // Titel = Projektname: der Browser schlägt ihn als PDF-Dateinamen vor.
  const titelVorher = document.title;
  document.title = project.meta.name || T.ohneName;
  const aufraeumen = () => {
    druck.remove();
    document.body.classList.remove('druckt');
    document.title = titelVorher;
    window.removeEventListener('afterprint', aufraeumen);
  };
  window.addEventListener('afterprint', aufraeumen);
  const zuLang = art === 'uebersicht' ? [] : zuLangeIps(project);
  if (zuLang.length) zeigeFehler(T.ipGekuerzt(zuLang)); else zeigeHinweis(T.pdfHinweis);
  window.print();
}
