// Kopieren, Einfügen, Duplizieren und Löschen der gewählten Geräte (seit 0.9). Kopiert wird über
// die Zwischenablage des Systems (copy/paste-Ereignisse, auch über http und zwischen verschiedenen
// Browsern); die Daten verlassen den Rechner nicht. Drei Formate: eigenes (application/x-netport-doku,
// zwischen Chrome und Edge), HTML-Tabelle mit den Daten im Attribut (für andere Browser – und Excel
// zeigt die Tabelle) und lesbarer Text.
import { T, esc } from './texte.js';
import { removeDevice } from '../core/model.js';
import { gewaehlteGeraete, geraeteAuswahl } from '../core/store.js';
import { kopiere, leseKopie, fuegeEin, dupliziere, alsText } from '../core/zwischenablage.js';
import { NEUERE_VERSION } from '../core/io.js';
import { zeigeHinweis, zeigeFehler } from './dialogs.js';

const TYP = 'application/x-netport-doku';
const ATTRIBUT = 'data-netport-doku';

export const waehleGeraete = (store, ids, id) => store.setAuswahl(geraeteAuswahl(ids, id));

// Strg+Klick: Gerät zur Auswahl hinzufügen oder herausnehmen.
export function umschalten(store, id) {
  const ids = gewaehlteGeraete(store.get().auswahl);
  waehleGeraete(store, ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id], id);
}

const melde = (b) => zeigeHinweis(T.eingefuegt(b));

function uebernimm(store, r) {
  if (r.error) return void zeigeFehler(r.error);
  store.apply(() => r.project);
  waehleGeraete(store, r.ids);
  melde(r.bericht);
}

// ⧉ am Eintrag: gehört er zur Mehrfachauswahl, wird die ganze Auswahl dupliziert.
export function dupliziereAuswahl(store, id) {
  const ids = gewaehlteGeraete(store.get().auswahl);
  uebernimm(store, dupliziere(store.get().project, id && !ids.includes(id) ? [id] : ids));
}

export function loescheGeraete(store, ids) {
  store.apply((p) => ids.reduce(removeDevice, p));
}

// Nur, wenn nicht gerade Text kopiert/eingefügt wird (Eingabefeld, markierter Text, Dialog).
const imText = (e) => document.querySelector('.dialog') || e.target?.closest?.('input, textarea, select, [contenteditable="true"]')
  || (e.type === 'copy' && String(window.getSelection?.() ?? ''));

function ausHtml(html) {
  if (!html?.includes(ATTRIBUT)) return '';
  return new DOMParser().parseFromString(html, 'text/html').querySelector(`[${ATTRIBUT}]`)?.getAttribute(ATTRIBUT) ?? '';
}

export function mountKopieren(store) {
  document.addEventListener('copy', (e) => {
    if (imText(e) || !e.clipboardData) return;
    const { project, auswahl } = store.get();
    const kopie = kopiere(project, gewaehlteGeraete(auswahl));
    if (!kopie) return;
    const json = JSON.stringify(kopie);
    const text = alsText(kopie);
    const zeilen = text.split('\r\n').map((z) => `<tr>${z.split('\t').map((f) => `<td>${esc(f)}</td>`).join('')}</tr>`).join('');
    e.clipboardData.setData(TYP, json);
    e.clipboardData.setData('text/html', `<table ${ATTRIBUT}="${esc(json)}">${zeilen}</table>`);
    e.clipboardData.setData('text/plain', text);
    e.preventDefault();
    zeigeHinweis(T.kopiert(kopie.devices.length));
  });
  document.addEventListener('paste', (e) => {
    if (imText(e) || !e.clipboardData) return;
    const daten = e.clipboardData.getData(TYP) || ausHtml(e.clipboardData.getData('text/html')) || e.clipboardData.getData('text/plain');
    const kopie = leseKopie(daten);
    if (kopie.error && kopie.error !== NEUERE_VERSION) return; // fremder Inhalt: nicht unsere Sache
    e.preventDefault();
    uebernimm(store, fuegeEin(store.get().project, kopie));
  });
}
