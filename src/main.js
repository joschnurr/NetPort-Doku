// Einstieg: Gerüst aufbauen, Store anlegen, Ansichten einhängen, Tastatur.
import { T, esc } from './ui/texte.js';
import { createStore } from './core/store.js';
import { removeDevice, removeConnection } from './core/model.js';
import { mountPoolPanel } from './ui/pool-panel.js';
import { mountTable } from './ui/table.js';
import { mountCanvas } from './ui/canvas.js';

const META = [['name', T.anlage], ['kunde', T.kunde], ['bearbeiter', T.bearbeiter], ['datum', T.datum]];
const KNOEPFE = [['neu', T.neu], ['oeffnen', T.oeffnen], ['speichern', T.speichern], ['pool', T.pool], ['ausgabe', T.ausgabe]];

document.getElementById('app').innerHTML = `
  <header class="kopf">
    <div class="meta">${META.map(([k, l]) => `<label>${l}<input data-meta="${k}"${k === 'datum' ? ' type="date"' : ''}></label>`).join('')}</div>
    <div class="aktionen">${KNOEPFE.map(([k, l]) => `<button data-aktion="${k}">${esc(l)}</button>`).join('')}
      <button data-aktion="undo" title="${T.rueckgaengig}">↶</button><button data-aktion="redo" title="${T.wiederholen}">↷</button></div>
  </header>
  <aside id="pool"></aside>
  <main id="blatt"></main>
  <section id="tabelle"></section>
  <div id="meldung" role="status" aria-live="polite"></div>`;

const store = createStore();
mountPoolPanel(document.getElementById('pool'), store);
mountTable(document.getElementById('tabelle'), store);
const blatt = mountCanvas(document.getElementById('blatt'), store);

const kopf = document.querySelector('.kopf');
const zeigeKopf = () => {
  const { meta } = store.get().project;
  for (const f of kopf.querySelectorAll('[data-meta]')) {
    if (f !== document.activeElement && f.value !== (meta[f.dataset.meta] ?? '')) f.value = meta[f.dataset.meta] ?? '';
  }
  kopf.querySelector('[data-aktion="undo"]').disabled = !store.canUndo();
  kopf.querySelector('[data-aktion="redo"]').disabled = !store.canRedo();
};
kopf.addEventListener('change', (e) => {
  const k = e.target.dataset.meta;
  if (!k) return;
  const wert = e.target.value.trim();
  store.apply((p) => (p.meta[k] === wert ? p : { ...p, meta: { ...p.meta, [k]: wert } }));
});
kopf.addEventListener('click', (e) => {
  const a = e.target.closest('[data-aktion]')?.dataset.aktion;
  if (a === 'undo') store.undo();
  else if (a === 'redo') store.redo();
});
store.subscribe(zeigeKopf);
zeigeKopf();

const loescheAuswahl = () => {
  const a = store.get().auswahl;
  if (!a) return;
  store.apply((p) => (a.art === 'device' ? removeDevice(p, a.id) : removeConnection(p, a.id)));
};

document.addEventListener('keydown', (e) => {
  if (document.querySelector('.dialog')) return;
  const imFeld = e.target.closest?.('input, select, textarea, [contenteditable="true"]');
  const strg = e.ctrlKey || e.metaKey;
  const taste = e.key.toLowerCase();
  if (strg && !imFeld && taste === 'z' && !e.shiftKey) { e.preventDefault(); store.undo(); }
  else if (strg && !imFeld && (taste === 'y' || (taste === 'z' && e.shiftKey))) { e.preventDefault(); store.redo(); }
  else if (e.key === 'Delete' && !imFeld) { e.preventDefault(); loescheAuswahl(); }
});

export { store, blatt };
