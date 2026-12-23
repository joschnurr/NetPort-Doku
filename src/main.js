// Einstieg: Gerüst aufbauen, Store anlegen, Ansichten einhängen, Tastatur.
import { T, esc } from './ui/texte.js';
import { createStore } from './core/store.js';
import { removeConnection } from './core/model.js';
import { mountPoolPanel } from './ui/pool-panel.js';
import { mountTable } from './ui/table.js';
import { mountGeraeteTabelle } from './ui/geraete-tabelle.js';
import { mountCanvas } from './ui/canvas.js';
import { speichere, speichereUnter, aktuelleDatei, importiere, exportGeraeteCsv, exportNatCsv, vorlageCsv, exportXlsx, vorlageXlsx, oeffne, neu, bibliothekSpeichern, bibliothekHinzuladen, bibliothekErsetzen, bilderAusAnlage, standardTypen, exportCsv, exportPng, notfallkopieAnbieten, oeffneZuletzt, stelleNachNeuladenHer } from './ui/files.js';
import { kannZuletzt, ladeZuletzt, leereZuletzt } from './ui/zuletzt.js';
import { NAMEN as SPRACHNAMEN, KEY_NEULADEN, sprachWahl, spracheKurz, setzeSprache, wechseltSprache } from './ui/sprachwahl.js';
import { SPRACHE, SPRACH_WAHL } from './core/sprache.js';
import { pruefeAnlage } from './core/pruefung.js';
import { druckansicht } from './ui/print.js';
import { mountThema } from './ui/thema.js';
import { mountVorschlaege } from './ui/vorschlaege.js';
import { mountLeiste } from './ui/leiste.js';
import { ANORDNUNGEN, GRUPPIERUNGEN, anordnungsWahl, waehleAnordnung } from './core/anordnung.js';
import { zeigeHinweis, zeigeFehler, zeigePruefung, bearbeiteGruppen, bearbeiteLinien, bearbeiteDarstellung, verwalteBilder } from './ui/dialogs.js';
import { STAND, standKurz } from './ui/stand.js';
import { gewaehlteGeraete } from './core/store.js';
import { mountKopieren, dupliziereAuswahl, loescheGeraete, waehleGeraete } from './ui/kopieren.js';
import { zeigeHilfe } from './ui/hilfe.js';
import { mountNetzeTabelle } from './ui/netze-tabelle.js';
import { netzeVon } from './core/netze.js';

const META = [['name', T.anlage], ['kunde', T.kunde], ['bearbeiter', T.bearbeiter], ['datum', T.datum]];
const REITER = [['verbindungen', T.verbindungen], ['geraete', T.geraete], ['netze', T.netze]];
const KNOEPFE = [['neu', T.neu], ['oeffnen', T.oeffnen], ['zuletzt', '▾'], ['speichern', T.speichern], ['speichernUnter', T.speichernUnter], ['import', T.import], ['bibliothek', T.bibliothek], ['anordnen', T.anordnen], ['pruefen', T.pruefen], ['export', T.export]];

document.documentElement.lang = SPRACHE;
document.getElementById('app').innerHTML = `
  <header class="kopf">
    <div class="meta">${META.map(([k, l]) => `<label>${l}<input data-meta="${k}"${k === 'datum' ? ' type="date"' : ''}></label>`).join('')}</div>
    <div class="aktionen">${KNOEPFE.map(([k, l]) => `<button data-aktion="${k}"${k === 'zuletzt' ? ` title="${T.zuletzt}" aria-label="${T.zuletzt}"` : ''}>${esc(l)}</button>`).join('')}
      <button data-aktion="undo" title="${T.rueckgaengig}">↶</button><button data-aktion="redo" title="${T.wiederholen}">↷</button>
      <button data-aktion="thema" title="${T.thema}"></button><button data-aktion="sprache" title="${T.sprache}">${spracheKurz}</button><button data-aktion="hilfe" title="${T.hilfeTitel}">?</button>
      <span class="stand"><span class="datei" title="${T.datei}"></span><span class="version" title="${esc(T.standTitel(STAND))}">${esc(standKurz)}</span></span></div>
  </header>
  <div class="leiste">
    <button class="leiste-streifen" title="${T.leisteZeigen}"><span>${T.geraetepool}</span></button>
    <div class="leiste-inhalt"><button data-aktion="leiste" class="leiste-knopf"></button><aside id="pool"></aside></div>
  </div>
  <main id="blatt"></main>
  <section id="tabelle">
    <div class="reiter" role="tablist">${REITER.map(([k, l], i) => `<button role="tab" data-reiter="${k}" aria-selected="${i === 0}">${l}</button>`).join('')}</div>
    <div id="tab-verbindungen" role="tabpanel"></div><div id="tab-geraete" role="tabpanel" hidden></div><div id="tab-netze" role="tabpanel" hidden></div>
  </section>
  <div id="meldung" role="status" aria-live="polite"></div>`;

const thema = mountThema();
const store = createStore({ beiKopieFehler: () => zeigeFehler(T.keineNotfallkopie) });
window.addEventListener('storage', (e) => store.speicherGeaendert(e.key));
mountVorschlaege();
mountPoolPanel(document.getElementById('pool'), store);
mountTable(document.getElementById('tab-verbindungen'), store);
mountGeraeteTabelle(document.getElementById('tab-geraete'), store);
mountNetzeTabelle(document.getElementById('tab-netze'), store);
// Reiter unter dem Blatt: Verbindungen | Geräte | Netze.
function zeigeReiter(k) {
  for (const b of document.querySelectorAll('#tabelle [data-reiter]')) b.setAttribute('aria-selected', String(b.dataset.reiter === k));
  for (const [r] of REITER) document.getElementById(`tab-${r}`).hidden = r !== k;
}
document.querySelector('#tabelle .reiter').addEventListener('click', (e) => {
  const k = e.target.closest('[data-reiter]')?.dataset.reiter;
  if (k) zeigeReiter(k);
});
const blatt = mountCanvas(document.getElementById('blatt'), store);
// Linke Leiste anpinnen/ausblenden – mehr Platz fürs Blatt.
mountLeiste(document.getElementById('app'), document.querySelector('.leiste'));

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
// Kleines Aufklappmenü unter einem Knopf; schließt bei Auswahl oder Klick daneben.
function zeigeMenue(knopf, eintraege) {
  document.querySelector('.menue')?.remove();
  const m = document.createElement('div');
  m.className = 'menue';
  m.innerHTML = eintraege.map(([k, l, , aktiv]) => (k === '-' ? '<hr>' : `<button data-menue="${k}"${aktiv ? ' class="aktiv"' : ''}>${aktiv ? '✓ ' : ''}${esc(l)}</button>`)).join('');
  const r = knopf.getBoundingClientRect();
  Object.assign(m.style, { left: `${r.left}px`, top: `${r.bottom + 2}px` });
  const zu = (e) => { if (!m.contains(e.target) && e.target !== knopf) { m.remove(); document.removeEventListener('mousedown', zu); } };
  m.addEventListener('click', (e) => {
    const k = e.target.closest('[data-menue]')?.dataset.menue;
    if (!k) return;
    m.remove();
    document.removeEventListener('mousedown', zu);
    eintraege.find((x) => x[0] === k)[2]();
  });
  document.addEventListener('mousedown', zu);
  document.body.append(m);
}

const svg = () => blatt.svgElement();
// Anordnen = ein Rückgängig-Schritt; danach die Ansicht auf alle Geräte einpassen.
// aenderung: {art} oder {gruppe} – die übrige Wahl kommt aus dem Projekt.
const ordne = (aenderung) => {
  if (!store.get().project.devices.length) return void zeigeHinweis(T.keineGeraeteAnordnen);
  store.apply((p) => waehleAnordnung(p, aenderung));
  blatt.einpassen();
  zeigeHinweis(T.angeordnet);
};
const AKTIONEN = {
  undo: () => store.undo(),
  redo: () => store.redo(),
  neu: () => neu(store),
  oeffnen: () => oeffne(store),
  zuletzt: async (k) => {
    const liste = await ladeZuletzt();
    zeigeMenue(k, [...liste.map((e, i) => [`datei-${i}`, e.anlage && !e.name.startsWith(e.anlage) ? `${e.name} – ${e.anlage}` : e.name, () => oeffneZuletzt(store, e)]),
      ...(liste.length ? [['-'], ['leeren', T.zuletztLeeren, () => leereZuletzt()]] : [])]);
    if (!liste.length) document.querySelector('.menue')?.insertAdjacentHTML('beforeend', `<p class="menue-hinweis">${esc(kannZuletzt() ? T.zuletztLeer : T.zuletztNicht)}</p>`);
  },
  pruefen: () => zeigePruefung(pruefeAnlage(store.get().project), (b) => (b.netz ? zeigeReiter('netze') : blatt.springeZu(b))),
  sprache: (k) => zeigeMenue(k, SPRACH_WAHL.map((w) => [w, SPRACHNAMEN[w], () => setzeSprache(store, w), sprachWahl() === w])),
  speichern: () => speichere(store),
  speichernUnter: () => speichereUnter(store),
  bibliothek: (k) => zeigeMenue(k, [['speichern', T.bibliothekSpeichern, () => bibliothekSpeichern(store)],
    ['hinzuladen', T.bibliothekHinzuladen, () => bibliothekHinzuladen(store)], ['ersetzen', T.bibliothekErsetzen, () => bibliothekErsetzen(store)], ['-'],
    ['bilder-anlage', T.bilderAusAnlage, () => bilderAusAnlage(store)], ['bilder-verwalten', T.bilderVerwalten, () => verwalteBilder(store)], ['-'],
    ['standard', T.standardTypen, () => standardTypen(store)]]),
  import: (k) => {
    zeigeMenue(k, [['datei', T.importDatei, () => importiere(store)], ['-'], ['vorlage-xlsx', T.vorlageXlsx, () => vorlageXlsx()],
      ['vorlage-freigabe', T.vorlageFreigabe, () => vorlageCsv('freigabe')], ['vorlage-geraete', T.vorlageGeraete, () => vorlageCsv('geraete')]]);
    document.querySelector('.menue')?.insertAdjacentHTML('beforeend', `<p class="menue-hinweis">${esc(T.importHinweis)}</p>`);
  },
  export: (k) => zeigeMenue(k, [['xlsx', T.xlsx, () => exportXlsx(store)], ['csv', T.csv, () => exportCsv(store)], ['geraete-csv', T.geraeteCsv, () => exportGeraeteCsv(store)],
    ...(netzeVon(store.get().project).some((n) => n.lokal) ? [['nat-csv', T.natCsv, () => exportNatCsv(store)]] : []), ['png', T.png, () => exportPng(store, svg())],
    ['uebersicht', T.druckUebersicht, () => druckansicht(store, 'uebersicht', svg())], ['freigabe', T.druckFreigabe, () => druckansicht(store, 'freigabe', svg())],
    ['doku', T.druckDoku, () => druckansicht(store, 'doku', svg())]]),
  // Kurz: Anordnungen, Gruppierungen, dann die Einstellungen in Dialogen.
  anordnen: (k) => {
    const wahl = anordnungsWahl(store.get().project);
    zeigeMenue(k, [...ANORDNUNGEN.map(([art, l]) => [art, l, () => ordne({ art })]), ['-'],
      ...GRUPPIERUNGEN.map(([g, l]) => [`gruppe-${g}`, l, () => ordne({ gruppe: g }), wahl.gruppe === g]),
      ['gruppen', T.gruppenEinstellen, () => bearbeiteGruppen(store, () => { blatt.einpassen(); zeigeHinweis(T.angeordnet); })], ['-'],
      ['linien', T.verbindungslinien, () => bearbeiteLinien(store, blatt)],
      ['darstellung', T.darstellung, () => bearbeiteDarstellung(store)],
      ['einpassen', T.einpassen, () => blatt.einpassen()]]);
  },
  hilfe: () => zeigeHilfe(),
  thema: (k) => zeigeMenue(k, THEMA_MENUE.map(([w, l]) => [w, l, () => thema.setze(w), thema.wahl() === w])),
};
kopf.addEventListener('click', (e) => {
  const knopf = e.target.closest('[data-aktion]');
  AKTIONEN[knopf?.dataset.aktion]?.(knopf);
});
store.subscribe(zeigeKopf);
zeigeKopf();
// Aktuelle Datei klein neben der Version („noch nicht gespeichert“ nach Neu).
const zeigeDatei = () => {
  const name = aktuelleDatei();
  const el = kopf.querySelector('.stand .datei');
  el.textContent = name || T.keineDatei;
  el.classList.toggle('leer', !name);
};
window.addEventListener('netzplan-datei', zeigeDatei);
zeigeDatei();

const THEMA_MENUE = [['system', T.themaSystem, '◐'], ['hell', T.themaHell, '☀'], ['dunkel', T.themaDunkel, '☾']];
const zeigeThema = () => { kopf.querySelector('[data-aktion="thema"]').textContent = THEMA_MENUE.find(([w]) => w === thema.wahl())[2]; };
thema.subscribe(zeigeThema);
zeigeThema();

const loescheAuswahl = () => {
  const a = store.get().auswahl;
  if (!a) return;
  if (a.art === 'device') loescheGeraete(store, gewaehlteGeraete(a));
  else store.apply((p) => removeConnection(p, a.id));
};

document.addEventListener('keydown', (e) => {
  // F1 = Handbuch (sonst öffnete der Browser seine eigene Hilfe).
  if (e.key === 'F1') { e.preventDefault(); if (!document.querySelector('.dialog')) zeigeHilfe(); return; }
  if (document.querySelector('.dialog')) return;
  const imFeld = e.target.closest?.('input, select, textarea, [contenteditable="true"]');
  const strg = e.ctrlKey || e.metaKey;
  const taste = e.key.toLowerCase();
  // Strg+S speichert, Strg+Umschalt+S „Speichern unter …“ – auch aus einem Eingabefeld:
  // die laufende Eingabe zuerst übernehmen (change), sonst fehlte sie in der Datei.
  if (strg && taste === 's') {
    e.preventDefault();
    if (imFeld) { e.target.dispatchEvent(new Event('change', { bubbles: true })); e.target.blur(); }
    if (e.shiftKey) speichereUnter(store); else speichere(store);
    return;
  }
  if (strg && !imFeld && taste === 'z' && !e.shiftKey) { e.preventDefault(); store.undo(); }
  else if (strg && !imFeld && (taste === 'y' || (taste === 'z' && e.shiftKey))) { e.preventDefault(); store.redo(); }
  else if (e.key === 'Delete' && !imFeld) { e.preventDefault(); loescheAuswahl(); }
  // Strg+A wählt alle Geräte, Strg+D dupliziert die Auswahl (mit Verbindungen). Strg+C/Strg+V
  // laufen über die copy/paste-Ereignisse (ui/kopieren.js).
  else if (strg && !imFeld && taste === 'a') { e.preventDefault(); waehleGeraete(store, store.get().project.devices.map((d) => d.id)); }
  else if (strg && !imFeld && taste === 'd') { e.preventDefault(); if (gewaehlteGeraete(store.get().auswahl).length) dupliziereAuswahl(store); }
});

window.addEventListener('beforeunload', (e) => {
  if (!store.isDirty() || wechseltSprache()) return;
  e.preventDefault();
  e.returnValue = '';
});

mountKopieren(store);
// Nach einem Sprachwechsel ist der Stand schon da; sonst eine Notfallkopie anbieten.
if (window.sessionStorage?.getItem(KEY_NEULADEN)) stelleNachNeuladenHer(store, KEY_NEULADEN);
else notfallkopieAnbieten(store);

export { store, blatt };
