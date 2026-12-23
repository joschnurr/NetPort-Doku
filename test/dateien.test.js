import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ladeSeite } from './helfer-ui.js';
import { STANDARD_POOL } from '../src/core/pool.js';

// Browser-Schnittstellen, die jsdom nicht hat oder die einen Dialog öffnen würden, abfangen.
function attrappen({ antwort = true, notfall } = {}) {
  const log = { downloads: [], eingaben: [], fragen: [], drucke: 0, gelesen: 0, prompts: [], antworten: [] };
  const vorher = (w) => {
    const blobs = new Map();
    w.URL.createObjectURL = (b) => { const u = `blob:test/${blobs.size}`; blobs.set(u, b); return u; };
    w.URL.revokeObjectURL = () => {};
    w.HTMLAnchorElement.prototype.click = function () { log.downloads.push({ name: this.download, blob: blobs.get(this.href) }); };
    w.HTMLInputElement.prototype.click = function () { log.eingaben.push(this); };
    w.confirm = (frage) => { log.fragen.push(frage); return typeof antwort === 'function' ? antwort(frage) : antwort; };
    w.print = () => { log.drucke += 1; };
    w.prompt = (frage, vorschlag) => { log.prompts.push([frage, vorschlag]); return log.antworten.length ? log.antworten.shift() : vorschlag; };
    // Mitzählen, wann die Seite eine Datei fertig gelesen hat (loadend kommt nach onload).
    const lesen = w.FileReader.prototype.readAsText;
    w.FileReader.prototype.readAsText = function (...args) {
      this.addEventListener('loadend', () => { log.gelesen += 1; });
      return lesen.apply(this, args);
    };
    if (notfall) w.localStorage.setItem('netzplan.notfall', notfall);
  };
  return { log, vorher };
}

const lies = (w, blob) => new Promise((r) => { const f = new w.FileReader(); f.onload = () => r(f.result); f.readAsText(blob); });
const warte = (ms = 30) => new Promise((r) => setTimeout(r, ms));

// Wartet, bis die Seite die Datei gelesen und verarbeitet hat – keine feste Zeit, die unter
// Last zu knapp wird.
async function waehleDatei(s, log, text, name = 'x.json') {
  const input = log.eingaben.at(-1);
  const vorher = log.gelesen;
  Object.defineProperty(input, 'files', { value: [new s.w.File([text], name)], configurable: true });
  input.dispatchEvent(new s.w.Event('change', { bubbles: true }));
  for (let i = 0; i < 500 && log.gelesen === vorher; i += 1) await warte(10);
  await warte(0);
}

function menue(s, knopf, eintrag) {
  s.klick(s.$(`.kopf [data-aktion="${knopf}"]`));
  s.klick(s.$(`.menue [data-menue="${eintrag}"]`));
}

async function beispiel(opts) {
  const a = attrappen(opts);
  const s = await ladeSeite({ vorher: a.vorher });
  s.setze(s.$('[data-meta="name"]'), 'Säge/Halle 2');
  s.klick(s.$('[data-typ="Server"]'));
  s.klick(s.$('[data-typ="SPS"]'));
  const id = (n) => s.$$('li[data-device]').find((li) => li.querySelector('.name').textContent === n).dataset.device;
  const zeile = s.$('[data-rolle="neue-verbindung"]');
  s.setze(zeile.querySelector('[name="von"]'), id('Server'));
  s.setze(zeile.querySelector('[name="nach"]'), id('SPS'));
  s.setze(zeile.querySelector('[name="port"]'), '102');
  s.setze(zeile.querySelector('[name="zweck"]'), 'Wartung; Fern');
  s.klick(zeile.querySelector('[data-aktion="verbindung-hinzufuegen"]'));
  return { s, log: a.log };
}

const verlassenGewarnt = (s) => {
  const e = new s.w.Event('beforeunload', { cancelable: true });
  s.w.dispatchEvent(e);
  return e.defaultPrevented;
};

test('Speichern lädt <Anlage>.netport.json herunter und gilt dann als gespeichert', async () => {
  const { s, log } = await beispiel();
  assert.equal(verlassenGewarnt(s), true);
  s.klick(s.$('.kopf [data-aktion="speichern"]'));
  assert.equal(log.downloads[0].name, 'Säge_Halle 2.netport.json');
  const daten = JSON.parse(await lies(s.w, log.downloads[0].blob));
  assert.equal(daten.devices.length, 2);
  assert.equal(verlassenGewarnt(s), false);
});

test('Speichern → Neu → Öffnen ergibt denselben Stand', async () => {
  const { s, log } = await beispiel();
  s.klick(s.$('.kopf [data-aktion="speichern"]'));
  const text = await lies(s.w, log.downloads[0].blob);
  s.klick(s.$('.kopf [data-aktion="neu"]'));
  assert.equal(s.$$('li[data-device]').length, 0);
  s.klick(s.$('.kopf [data-aktion="oeffnen"]'));
  await waehleDatei(s, log, text);
  assert.equal(s.$$('li[data-device]').length, 2);
  assert.equal(s.$$('tr[data-connection]').length, 1);
  assert.equal(s.$('[data-meta="name"]').value, 'Säge/Halle 2');
  assert.equal(verlassenGewarnt(s), false);
});

test('Neu/Öffnen mit ungespeicherten Änderungen fragt nach; „Abbrechen“ lässt alles stehen', async () => {
  const { s, log } = await beispiel({ antwort: false });
  s.klick(s.$('.kopf [data-aktion="neu"]'));
  s.klick(s.$('.kopf [data-aktion="oeffnen"]'));
  assert.equal(log.fragen.length, 2);
  assert.equal(log.eingaben.length, 0);
  assert.equal(s.$$('li[data-device]').length, 2);
});

test('AutoRules-Datei als Projekt öffnen → Meldung „Gerätepool“, Stand unverändert', async () => {
  const { s, log } = await beispiel();
  s.klick(s.$('.kopf [data-aktion="speichern"]'));
  s.klick(s.$('.kopf [data-aktion="oeffnen"]'));
  await waehleDatei(s, log, '[{"Name":"Testpanel","Ports":[102,5900]}]');
  assert.match(s.$('#meldung').textContent, /Gerätepool/);
  assert.equal(s.$$('li[data-device]').length, 2);
});

test('AutoRules als Bibliothek laden (ersetzen) → Typen erscheinen; Bibliothek speichern lädt herunter', async () => {
  const a = attrappen();
  const s = await ladeSeite({ vorher: a.vorher });
  menue(s, 'bibliothek', 'ersetzen');
  await waehleDatei(s, a.log, '﻿[{"Name":"Testpanel","Ports":[102,5900]}]');
  assert.deepEqual(s.$$('[data-typ]').map((b) => b.dataset.typ), ['Testpanel']);
  menue(s, 'bibliothek', 'speichern');
  assert.match(a.log.downloads[0].name, /\.json$/);
  assert.match(await lies(s.w, a.log.downloads[0].blob), /Testpanel/);
});

test('Projektdatei als Bibliothek laden → Meldung, Bibliothek unverändert', async () => {
  const a = attrappen();
  const s = await ladeSeite({ vorher: a.vorher });
  menue(s, 'bibliothek', 'ersetzen');
  await waehleDatei(s, a.log, '{"formatVersion":1,"meta":{},"devices":[],"connections":[]}');
  assert.match(s.$('#meldung').textContent, /Gerätepool/);
  assert.equal(s.$$('[data-typ]').length, STANDARD_POOL.typen.length);
});

test('CSV-Regel-Freigabeliste: Dateiname, BOM, Semikolon im Zweck gequotet', async () => {
  const { s, log } = await beispiel();
  menue(s, 'export', 'csv');
  assert.equal(log.downloads[0].name, 'Säge_Halle 2-Regel-Freigaben.csv');
  const text = await lies(s.w, log.downloads[0].blob);
  assert.ok(text.includes('Nr.;Quelle;'));
  assert.ok(text.includes('Nr.;Quelle;Quell-Typ;Quell-Hostname;Quell-Anschluss;Quell-IP;Quell-DHCP;Quell-Subnetzmaske;Quell-Gateway;Quell-Zone;Ziel;'));
  assert.ok(text.includes('1;Server;Server;;X1;;;;;;SPS;SPS;;X1;;;;;;102;TCP;S7;"Wartung; Fern";'), text);
});

test('Druckansicht Übersicht: Kopfzeile + Bild ohne Auswahlmarkierung, dann print()', async () => {
  const { s, log } = await beispiel();
  menue(s, 'export', 'uebersicht');
  const druck = s.$('#druck');
  assert.match(druck.querySelector('.druckkopf').textContent, /Säge\/Halle 2.*Erstellt mit NetPort Doku/s);
  const svg = druck.querySelector('svg');
  assert.ok(svg.getAttribute('viewBox'));
  assert.match(svg.textContent, /Server.*SPS/s);
  assert.equal(svg.querySelectorAll('.ausgewaehlt').length, 0);
  assert.equal(druck.querySelector('table'), null);
  assert.equal(log.drucke, 1);
});

test('Darstellung kräftig: Blatt, Pfeilspitzen und Druckbild übernehmen die Strichstärken, Strg+Z nimmt sie zurück', async () => {
  const { s } = await beispiel();
  const blatt = s.$('#blatt svg');
  const breiten = (el) => [el.style.getPropertyValue('--rahmen-breite'), el.style.getPropertyValue('--linien-breite')];
  assert.deepEqual(breiten(blatt), ['1.2', '1.6']);

  s.klick(s.$('.kopf [data-aktion="anordnen"]'));
  s.klick(s.$('.menue [data-menue="darstellung"]'));
  const dlg = s.$('.dialog');
  s.setze(dlg.querySelector('[name="rahmen"]'), 'kraeftig');
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  // Die Linienstärke steht seit 0.10 im Dialog „Verbindungslinien“.
  s.klick(s.$('.kopf [data-aktion="anordnen"]'));
  s.klick(s.$('.menue [data-menue="linien"]'));
  const linien = s.$('.dialog');
  s.setze(linien.querySelector('[name="linie"]'), 'kraeftig');
  s.klick(linien.querySelector('[data-aktion="ok"]'));
  assert.deepEqual(breiten(blatt), ['2.2', '2.6']);
  // Spitze 12.8·√(2.6/1.6) ≈ 16.3 px, in Einheiten der Linienstärke 2.6
  const marker = blatt.querySelector('marker');
  assert.ok(Math.abs(Number(marker.getAttribute('markerWidth')) - 16.3 / 2.6) < 0.05, marker.getAttribute('markerWidth'));

  menue(s, 'export', 'uebersicht');
  const bild = s.$('#druck svg');
  assert.deepEqual(breiten(bild), ['2.2', '2.6']);
  assert.match(bild.querySelector('style').textContent, /var\(--rahmen-breite[\s\S]*var\(--linien-breite/);

  s.taste('z', { ctrlKey: true }); // Linienstärke (Dialog Verbindungslinien)
  assert.deepEqual(breiten(blatt), ['2.2', '1.6']);
  s.taste('z', { ctrlKey: true }); // Rahmen (Dialog Darstellung)
  assert.deepEqual(breiten(blatt), ['1.2', '1.6']);
});

test('Druckansicht Freigabe nur Tabelle, Doku beides', async () => {
  const { s } = await beispiel();
  menue(s, 'export', 'freigabe');
  assert.equal(s.$('#druck svg'), null);
  assert.equal(s.$$('#druck tbody tr').length, 1);
  menue(s, 'export', 'doku');
  assert.equal(s.$$('#druck').length, 1);
  assert.ok(s.$('#druck svg'));
  assert.equal(s.$$('#druck tbody tr').length, 1);
});

const NOTFALL = JSON.stringify({
  formatVersion: 1, meta: { name: 'Alt', kunde: '', bearbeiter: '', datum: '2026-12-01' },
  devices: [{ id: 'd-1', name: 'Altgerät', typ: '', ip: '', zone: '', bemerkung: '', x: 40, y: 40, ports: [] }], connections: [],
});

test('Notfallkopie beim Start: Ja stellt wieder her (ungespeichert)', async () => {
  const a = attrappen({ notfall: NOTFALL, antwort: true });
  const s = await ladeSeite({ vorher: a.vorher });
  assert.match(a.log.fragen[0], /wiederherstellen/);
  assert.equal(s.$('li[data-device] .name').textContent, 'Altgerät');
  assert.equal(verlassenGewarnt(s), true);
});

test('Notfallkopie beim Start: Nein verwirft sie', async () => {
  const a = attrappen({ notfall: NOTFALL, antwort: false });
  const s = await ladeSeite({ vorher: a.vorher });
  assert.equal(s.$$('li[data-device]').length, 0);
  assert.equal(s.w.localStorage.getItem('netzplan.notfall'), null);
});

test('Speicher voll: Hinweis, dass es keine Notfallkopie gibt', async () => {
  const s = await ladeSeite({ vorher: (w) => { w.Storage.prototype.setItem = () => { throw new Error('QuotaExceeded'); }; } });
  s.klick(s.$('[data-typ="Server"]'));
  assert.match(s.$('#meldung').textContent, /Notfallkopie/);
});

test('Ohne Notfallkopie keine Frage beim Start', async () => {
  const a = attrappen();
  await ladeSeite({ vorher: a.vorher });
  assert.equal(a.log.fragen.length, 0);
});

test('Druckansicht: Grafik hat eigene IDs, jeder Pfeil findet seine Pfeilspitze in der Kopie', async () => {
  const { s } = await beispiel();
  menue(s, 'export', 'doku');
  const druck = s.$('#druck svg');
  const strich = druck.querySelector('.kante .strich');
  const ziel = strich.getAttribute('marker-end').match(/url\(#(.+)\)/)[1];
  assert.match(ziel, /^bild-/);
  assert.ok(druck.querySelector(`[id="${ziel}"]`), 'Marker liegt in der Druckkopie');
  const ids = s.$$('[id]').map((el) => el.id);
  assert.equal(new Set(ids).size, ids.length, 'keine doppelten IDs im Dokument');
});

test('Texte: Regel-Freigaben statt Firewall-Freigaben', async () => {
  const { s } = await beispiel();
  menue(s, 'export', 'freigabe');
  assert.equal(s.$('#druck h2').textContent, 'Regel-Freigaben');
  s.klick(s.$('.kopf [data-aktion="export"]'));
  assert.match(s.$('.menue [data-menue="csv"]').textContent, /Regel-Freigabeliste/);
  assert.ok(!s.w.document.body.innerHTML.includes('Firewall-Freigaben'));
});

test('Speichern unter ohne Dateidialog (Firefox): fragt nach dem Namen, Abbrechen speichert nichts', async () => {
  const { s, log } = await beispiel();
  log.antworten.push(null);
  s.klick(s.$('.kopf [data-aktion="speichernUnter"]'));
  assert.equal(log.downloads.length, 0);
  assert.equal(log.prompts[0][1], 'Säge_Halle 2.netport.json');
  log.antworten.push('Kunde A: Halle 3');
  s.klick(s.$('.kopf [data-aktion="speichernUnter"]'));
  assert.equal(log.downloads[0].name, 'Kunde A_ Halle 3.netport.json');
  assert.match(await lies(s.w, log.downloads[0].blob), /"formatVersion": 1/);
  assert.equal(verlassenGewarnt(s), false, 'gilt als gespeichert');
  log.antworten.push('eigen.json');
  s.klick(s.$('.kopf [data-aktion="speichernUnter"]'));
  assert.equal(log.downloads[1].name, 'eigen.json');
});

// Attrappe der File System Access API (Chrome/Edge): Dateien als Text im Speicher.
function dateisystem(w, inhalt = {}) {
  const dateien = { ...inhalt };
  const handle = (name) => ({
    name,
    async createWritable() { let puffer = ''; return { async write(t) { puffer += t; }, async close() { dateien[name] = puffer; } }; },
    async getFile() { return new w.File([dateien[name] ?? ''], name); },
  });
  const log = { speichernDialoge: [], oeffnenDialoge: 0 };
  w.showSaveFilePicker = async (opts) => { log.speichernDialoge.push(opts); return handle('gewaehlt.netport.json'); };
  w.showOpenFilePicker = async () => { log.oeffnenDialoge += 1; return [handle('vorhanden.netport.json')]; };
  return { dateien, log };
}

test('Speichern unter mit Dateidialog: schreibt in die gewählte Datei, danach speichert Speichern dorthin', async () => {
  const { s, log } = await beispiel();
  const fs = dateisystem(s.w);
  s.klick(s.$('.kopf [data-aktion="speichernUnter"]'));
  await warte(20);
  assert.equal(fs.log.speichernDialoge[0].suggestedName, 'Säge_Halle 2.netport.json');
  assert.match(fs.dateien['gewaehlt.netport.json'], /"name": "Säge\/Halle 2"/);
  assert.match(s.$('#meldung').textContent, /gewaehlt\.netport\.json/);
  assert.equal(verlassenGewarnt(s), false);
  s.setze(s.$('[data-meta="kunde"]'), 'Neukunde');
  assert.equal(verlassenGewarnt(s), true);
  s.klick(s.$('.kopf [data-aktion="speichern"]'));
  await warte(20);
  assert.equal(log.downloads.length, 0, 'kein Download mehr');
  assert.equal(fs.log.speichernDialoge.length, 1, 'kein zweiter Dialog');
  assert.match(fs.dateien['gewaehlt.netport.json'], /"kunde": "Neukunde"/);
  assert.equal(verlassenGewarnt(s), false);
});

// Auf ein Ergebnis warten statt auf eine feste Zeit (langsame Rechner); höchstens 2 s.
const bis = async (fertig) => { for (let i = 0; i < 200 && !fertig(); i += 1) await warte(10); };

test('Öffnen über den Dateidialog: Speichern schreibt zurück in dieselbe Datei; Neu löst die Verbindung', async () => {
  const a = attrappen();
  const s = await ladeSeite({ vorher: a.vorher });
  const projekt = { formatVersion: 1, meta: { name: 'Vorhanden' }, devices: [], connections: [] };
  const fs = dateisystem(s.w, { 'vorhanden.netport.json': JSON.stringify(projekt) });
  s.klick(s.$('.kopf [data-aktion="oeffnen"]'));
  await bis(() => s.$('[data-meta="name"]').value === 'Vorhanden');
  assert.equal(fs.log.oeffnenDialoge, 1);
  assert.equal(s.$('[data-meta="name"]').value, 'Vorhanden');
  s.setze(s.$('[data-meta="kunde"]'), 'K');
  s.klick(s.$('.kopf [data-aktion="speichern"]'));
  await bis(() => /"kunde": "K"/.test(fs.dateien['vorhanden.netport.json']));
  assert.match(fs.dateien['vorhanden.netport.json'], /"kunde": "K"/);
  s.klick(s.$('.kopf [data-aktion="neu"]'));
  s.klick(s.$('.kopf [data-aktion="speichern"]'));
  await bis(() => a.log.downloads.length > 0);
  assert.equal(a.log.downloads.length, 1, 'nach Neu wieder als Download');
});

test('Strg+S speichert, Strg+Umschalt+S fragt nach dem Namen – auch aus einem Eingabefeld', async () => {
  const { s, log } = await beispiel();
  const feld = s.$('[data-meta="kunde"]');
  feld.focus();
  feld.value = 'Getippt';
  feld.dispatchEvent(new s.w.KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true }));
  assert.equal(log.downloads.length, 1);
  assert.match(await lies(s.w, log.downloads[0].blob), /"kunde": "Getippt"/);
  s.taste('S', { ctrlKey: true, shiftKey: true });
  assert.equal(log.prompts.length, 1);
});

test('Speichern unter (ohne Dateidialog) merkt den Namen: Speichern nimmt ihn, Kopfzeile zeigt ihn', async () => {
  const { s, log } = await beispiel();
  assert.match(s.$('.kopf .stand .datei').textContent, /noch nicht gespeichert/);
  log.antworten.push('Kunde A');
  s.klick(s.$('.kopf [data-aktion="speichernUnter"]'));
  assert.match(log.prompts[0][0], /Speicherort/, 'erklärt, wohin gespeichert wird');
  assert.equal(s.$('.kopf .stand .datei').textContent, 'Kunde A.netport.json');
  s.setze(s.$('[data-meta="kunde"]'), 'Neu');
  s.klick(s.$('.kopf [data-aktion="speichern"]'));
  assert.equal(log.downloads.at(-1).name, 'Kunde A.netport.json');
  s.klick(s.$('.kopf [data-aktion="speichernUnter"]'));
  assert.equal(log.prompts[1][1], 'Kunde A.netport.json', 'Vorschlag = zuletzt gewählter Name');
  s.klick(s.$('.kopf [data-aktion="neu"]'));
  s.klick(s.$('.kopf [data-aktion="speichern"]'));
  assert.equal(log.downloads.at(-1).name, 'Anlage.netport.json');
  assert.match(s.$('.kopf .stand .datei').textContent, /noch nicht gespeichert/);
});

test('Öffnen ohne Dateidialog: Speichern verwendet den Namen der geöffneten Datei', async () => {
  const a = attrappen();
  const s = await ladeSeite({ vorher: a.vorher });
  s.klick(s.$('.kopf [data-aktion="oeffnen"]'));
  await waehleDatei(s, a.log, '{"formatVersion":1,"meta":{"name":"X"},"devices":[],"connections":[]}', 'Kunde B.netport.json');
  assert.equal(s.$('.kopf .stand .datei').textContent, 'Kunde B.netport.json');
  s.klick(s.$('.kopf [data-aktion="speichern"]'));
  assert.equal(a.log.downloads[0].name, 'Kunde B.netport.json');
});

test('Druck: Titel = Projektname (PDF-Name), Seitenrand-Zeilen in der Tabelle, Stand im Druckkopf', async () => {
  const a = attrappen();
  let titelBeimDruck = '';
  const s = await ladeSeite({ vorher: (w) => { a.vorher(w); w.print = () => { titelBeimDruck = w.document.title; }; } });
  s.setze(s.$('[data-meta="name"]'), 'Säge Halle 2');
  menue(s, 'export', 'doku');
  assert.equal(titelBeimDruck, 'Säge Halle 2');
  assert.equal(s.$$('#druck thead tr.seitenrand').length, 1);
  assert.equal(s.$$('#druck tfoot tr.seitenrand').length, 1);
  assert.match(s.$('#druck .erstellt').textContent, /Erstellt mit NetPort Doku v\d+\.\d+(\.\d+)?$/);
  s.w.dispatchEvent(new s.w.Event('afterprint'));
  assert.equal(s.w.document.title, 'NetPort Doku');
});

test('Kopfzeile zeigt die Version kurz (v0.5), Details im Tooltip', async () => {
  const s = await ladeSeite();
  const v = s.$('.kopf .stand .version');
  assert.match(v.textContent, /^v\d+\.\d+(\.[1-9]\d*)?$/);
  assert.match(v.title, /^NetPort Doku \d+\.\d+\.\d+( – Stand [0-9a-f]{4,}\+?)?/);
  assert.equal(s.w.document.title, 'NetPort Doku');
});

test('Ausgabe: Geräteliste als CSV mit allen Geräten', async () => {
  const { s, log } = await beispiel();
  s.klick(s.$('[data-typ="Webcam"]'));
  menue(s, 'export', 'geraete-csv');
  assert.equal(log.downloads[0].name, 'Säge_Halle 2-Geraeteliste.csv');
  const text = await lies(s.w, log.downloads[0].blob);
  assert.ok(text.includes('Name;Typ;Hostname;Anschluss;IP;DHCP;Subnetzmaske;Gateway;Zone;Eingangsports;Ausgangsports;Bemerkung'));
  assert.ok(text.includes('Webcam;Webcam;'), 'auch ohne Verbindung');
});

test('Import-Menü: Vorlagen als leere CSV mit Spaltenköpfen, Hinweis zu Excel', async () => {
  const { s, log } = await beispiel();
  s.klick(s.$('.kopf [data-aktion="import"]'));
  assert.match(s.$('.menue .menue-hinweis').textContent, /an den Spaltenköpfen erkannt/);
  s.klick(s.$('.menue [data-menue="vorlage-freigabe"]'));
  menue(s, 'import', 'vorlage-geraete');
  assert.deepEqual(log.downloads.map((d) => d.name), ['Vorlage-Regel-Freigaben.csv', 'Vorlage-Geraeteliste.csv']);
  assert.equal((await lies(s.w, log.downloads[0].blob)).replace(/^\ufeff/, ''), 'Quelle;Quell-Typ;Quell-Hostname;Quell-Anschluss;Quell-IP;Quell-DHCP;Quell-Subnetzmaske;Quell-Gateway;Quell-Zone;Ziel;Ziel-Typ;Ziel-Hostname;Ziel-Anschluss;Ziel-IP;Ziel-DHCP;Ziel-Subnetzmaske;Ziel-Gateway;Ziel-Zone;Port;Protokoll;Dienst;Verwendung;Bemerkung\r\n');
});

// Datei als Bytes wählen (für den Zeichensatz-Test).
async function waehleBytes(s, log, bytes, name) {
  const input = log.eingaben.at(-1);
  const vorher = log.gelesen;
  Object.defineProperty(input, 'files', { value: [new s.w.File([bytes], name)], configurable: true });
  input.dispatchEvent(new s.w.Event('change', { bubbles: true }));
  for (let i = 0; i < 500 && !s.$('.dialog') && !s.$('#meldung').textContent && log.gelesen === vorher; i += 1) await warte(10);
  await warte(20);
}

test('Import aus Excel-CSV (Windows-1252, Semikolon): Geräte und Verbindungen, Bericht mit Fehlerzeile, Strg+Z', async () => {
  const a = attrappen();
  const s = await ladeSeite({ vorher: a.vorher });
  const text = 'Quelle;Ziel;Ziel-IP;Port;Zweck;Bemerkung\r\nBüro-PC;Säge 1;192.168.10.5;5900;Wartung;nur Öffnungszeit\r\nBüro-PC;Säge 1;;abc;;\r\n';
  const bytes = Uint8Array.from([...text].map((z) => z.charCodeAt(0))); // ä, ö, ü als Windows-1252 (Latin-1)
  menue(s, 'import', 'datei');
  await waehleBytes(s, a.log, bytes, 'Freigaben.csv');
  const bericht = s.$('.dialog .import-bericht').textContent;
  assert.match(bericht, /Regel-Freigabeliste importiert/);
  assert.match(bericht, /2 neue Geräte.*1 neue Verbindungen/s);
  assert.match(bericht, /Zeile 3:.*Ungültiger Port/s);
  s.klick(s.$('.dialog [data-aktion="ok"]'));
  assert.deepEqual(s.$$('li[data-device] .name').map((el) => el.textContent).sort(), ['Büro-PC', 'Säge 1']);
  assert.equal(s.$$('tr[data-connection]').length, 1);
  s.taste('z', { ctrlKey: true });
  assert.equal(s.$$('li[data-device]').length, 0, 'ein Schritt Rückgängig nimmt den ganzen Import zurück');
});

test('Import: unbekannte Spalten → Fehlermeldung, nichts geändert', async () => {
  const a = attrappen();
  const s = await ladeSeite({ vorher: a.vorher });
  menue(s, 'import', 'datei');
  await waehleBytes(s, a.log, new TextEncoder().encode('Spalte A;Spalte B\n1;2\n'), 'x.csv');
  assert.match(s.$('#meldung').textContent, /Spalten nicht erkannt/);
  assert.equal(s.$('.dialog'), null);
});

const BILD_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>';
const BILD_URL = `data:image/svg+xml;base64,${Buffer.from(BILD_SVG).toString('base64')}`;

test('Bibliothek: Menü mit Speichern, Hinzuladen, Ersetzen, Bildern und Standard', async () => {
  const s = await ladeSeite();
  s.klick(s.$('.kopf [data-aktion="bibliothek"]'));
  assert.equal(s.$('.kopf [data-aktion="bibliothek"]').textContent, 'Bibliothek');
  assert.deepEqual(s.$$('.menue [data-menue]').map((b) => b.dataset.menue),
    ['speichern', 'hinzuladen', 'ersetzen', 'bilder-anlage', 'bilder-verwalten', 'standard']);
});

test('Bibliothek hinzuladen: Datei eines Kollegen wird zusammengeführt und gemeldet', async () => {
  const a = attrappen();
  const s = await ladeSeite({ vorher: a.vorher });
  const kollege = JSON.stringify({ formatVersion: 1, typen: [{ name: 'Fremdtyp', symbol: 'nas', ports: [{ port: 445 }] }], bilder: [{ name: 'Logo', bild: BILD_URL }] });
  menue(s, 'bibliothek', 'hinzuladen');
  await waehleDatei(s, a.log, kollege);
  assert.match(s.$('#meldung').textContent, /1 Gerätetyp.*1 Bild/);
  assert.ok(s.$('[data-typ="Fremdtyp"]'));
  assert.equal(s.$$('[data-typ]').length, STANDARD_POOL.typen.length + 1, 'die bisherigen Typen bleiben');
  menue(s, 'bibliothek', 'speichern');
  const d = a.log.downloads.at(-1);
  assert.equal(d.name, 'Bibliothek.netport-bibliothek.json');
  assert.deepEqual(JSON.parse(await lies(s.w, d.blob)).bilder, [{ name: 'Logo', bild: BILD_URL }]);
});

test('Hochgeladenes Bild steht in der Symbolauswahl jedes weiteren Geräts', async () => {
  const s = await ladeSeite();
  s.klick(s.$('[data-typ="Server"]'));
  s.klick(s.$('[data-typ="SPS"]'));
  const dialogVon = (i) => { s.$$('li[data-device]')[i].dispatchEvent(new s.w.MouseEvent('dblclick', { bubbles: true })); return s.$('.dialog'); };
  let dlg = dialogVon(0);
  const input = dlg.querySelector('.bild-laden input');
  Object.defineProperty(input, 'files', { value: [new s.w.File([BILD_SVG], 'firmenlogo.svg', { type: 'image/svg+xml' })], configurable: true });
  input.dispatchEvent(new s.w.Event('change', { bubbles: true }));
  for (let i = 0; i < 100 && !dlg.querySelector('[name="symbol"][value^="data:"]'); i += 1) await warte(10);
  s.klick(dlg.querySelector('[data-aktion="abbrechen"]'));
  dlg = dialogVon(1);
  const option = dlg.querySelector(`[name="symbol"][value="${BILD_URL}"]`);
  assert.ok(option, 'Bild aus der Bibliothek angeboten');
  assert.equal(option.closest('label').title, 'firmenlogo');
});

test('Bilder aus dieser Anlage übernehmen und verwalten (umbenennen, löschen)', async () => {
  const a = attrappen();
  const s = await ladeSeite({ vorher: a.vorher });
  const anlage = { formatVersion: 1, meta: { name: 'Tor' }, connections: [],
    devices: [{ id: 'd-1', name: 'Kamera Tor', typ: '', ip: '', zone: '', bemerkung: '', x: 40, y: 40, ports: [], symbol: BILD_URL }] };
  s.klick(s.$('.kopf [data-aktion="oeffnen"]'));
  await waehleDatei(s, a.log, JSON.stringify(anlage));
  menue(s, 'bibliothek', 'bilder-anlage');
  assert.match(s.$('#meldung').textContent, /1 Bild/);
  menue(s, 'bibliothek', 'bilder-verwalten');
  let dlg = s.$('.dialog');
  assert.equal(dlg.querySelectorAll('[data-bild]').length, 1);
  s.setze(dlg.querySelector('[data-bild] [name="bildname"]'), 'Torkamera');
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  menue(s, 'bibliothek', 'bilder-verwalten');
  dlg = s.$('.dialog');
  assert.equal(dlg.querySelector('[data-bild] [name="bildname"]').value, 'Torkamera');
  s.klick(dlg.querySelector('[data-bild] [data-aktion="bild-weg"]'));
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  menue(s, 'bibliothek', 'bilder-verwalten');
  assert.equal(s.$('.dialog [data-bild]'), null);
  assert.match(s.$('#blatt .geraet image.symbol-bild').getAttribute('href'), /^data:image\/svg/, 'Gerät behält sein Bild');
});

test('Voller Browserspeicher: Meldung, die Bibliothek bleibt im Fenster', async () => {
  const a = attrappen();
  const s = await ladeSeite({ vorher: (w) => { a.vorher(w); w.Storage.prototype.setItem = function () { throw new Error('QuotaExceededError'); }; } });
  menue(s, 'bibliothek', 'hinzuladen');
  await waehleDatei(s, a.log, JSON.stringify({ formatVersion: 1, typen: [{ name: 'Fremdtyp', ports: [] }] }));
  assert.match(s.$('#meldung').textContent, /Browserspeicher/);
  assert.ok(s.$('[data-typ="Fremdtyp"]'));
});

test('Menü heißt „Export“ und enthält CSV, PNG und die Druckansichten', async () => {
  const s = await ladeSeite();
  const knopf = s.$('.kopf [data-aktion="export"]');
  assert.equal(knopf.textContent, 'Export');
  s.klick(knopf);
  assert.deepEqual(s.$$('.menue [data-menue]').map((b) => b.dataset.menue), ['xlsx', 'csv', 'geraete-csv', 'png', 'uebersicht', 'freigabe', 'doku']);
  assert.equal(s.$('.kopf [data-aktion="ausgabe"]'), null);
});

// ---- Anschlüsse (0.8) ----
export const ANLAGE_ANSCHLUESSE = {
  formatVersion: 1, meta: { name: 'Zelle' },
  devices: [
    { id: 'd-ipc', name: 'IPC', x: 40, y: 40, symbol: '', anschluesse: [
      { id: 'a-x1', name: 'X1', ip: '192.168.241.70', maske: 24, ports: [{ port: 3389, protokoll: 'TCP', bezeichnung: 'RDP' }] },
      { id: 'a-x2', name: 'X2', ip: '192.168.125.2', maske: 24, ports: [{ port: 502, protokoll: 'TCP', bezeichnung: 'Modbus' }] },
    ] },
    { id: 'd-robo', name: 'Roboter', x: 500, y: 30, ip: '192.168.125.1', maske: 24 }, // auf Höhe von X1
  ],
  connections: [{ id: 'c-1', von: 'd-robo', nach: 'd-ipc', nachAnschluss: 'a-x2', port: 502, protokoll: 'TCP' }],
};

async function mitAnschlussAnlage() {
  const a = attrappen();
  const s = await ladeSeite({ vorher: a.vorher });
  s.klick(s.$('.kopf [data-aktion="oeffnen"]'));
  await waehleDatei(s, a.log, JSON.stringify(ANLAGE_ANSCHLUESSE));
  return { s, log: a.log };
}

test('Blatt: Kasten zeigt die Anschlüsse, der Pfeil setzt im Streifen von X2 an', async () => {
  const { s } = await mitAnschlussAnlage();
  const ipc = s.$('#blatt g[data-device="d-ipc"]');
  const x2 = [...ipc.querySelectorAll('text.anschluss')].find((t) => t.textContent === 'X2 192.168.125.2/24');
  assert.ok(x2, 'Kopfzeile X2');
  assert.ok([...ipc.querySelectorAll('text.anschluss')].some((t) => t.textContent === 'X1 192.168.241.70/24'));
  const yEnde = Number(s.$('#blatt [data-gruppe] .strich').getAttribute('d').split(',').at(-1));
  const grundlinie = Number(x2.getAttribute('y'));
  // X2-Streifen: von 12 px über der Grundlinie der X2-Zeile bis zum Ende ihrer zwei Zeilen.
  assert.ok(yEnde >= grundlinie - 12 && yEnde <= grundlinie + 20, `Pfeilende y=${yEnde}, X2-Zeile bei ${grundlinie}`);
});

// Zug mit Pointer-Events (jsdom: Bildschirm = Welt, Zoom 1).
function zug(s, start, [x1, y1], [x2, y2]) {
  const ev = (el, typ, x, y) => el.dispatchEvent(new s.w.PointerEvent(typ, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId: 1, pointerType: 'mouse' }));
  ev(start, 'pointerdown', x1, y1);
  ev(s.w.document, 'pointermove', (x1 + x2) / 2, (y1 + y2) / 2);
  ev(s.w.document, 'pointermove', x2, y2);
  ev(s.w.document, 'pointerup', x2, y2);
}
const portHaken = (dlg) => [...dlg.querySelectorAll('input[type="checkbox"]')].map((h) => Number(h.value));

test('Verbinden auf den X2-Streifen: Ziel-Anschluss X2 vorgewählt, Port-Haken folgen der Auswahl', async () => {
  const { s } = await mitAnschlussAnlage();
  const kreis = s.$('#blatt g[data-device="d-robo"] [data-anschluss]');
  const x2 = [...s.$$('#blatt g[data-device="d-ipc"] text.anschluss')].find((t) => t.textContent.startsWith('X2'));
  zug(s, kreis, [Number(kreis.getAttribute('cx')), Number(kreis.getAttribute('cy'))], [60, Number(x2.getAttribute('y')) - 4]); // IPC, Höhe X2
  const dlg = s.$('.dialog');
  assert.ok(dlg, 'Verbinden-Dialog offen');
  const auswahl = dlg.querySelector('[name="nachAnschluss"]');
  assert.equal(auswahl.selectedOptions[0].textContent.startsWith('X2'), true, auswahl.selectedOptions[0].textContent);
  assert.equal(dlg.querySelector('[name="vonAnschluss"]'), null, 'Roboter hat nur einen Anschluss');
  assert.deepEqual(portHaken(dlg), [502]);
  s.setze(auswahl, 'a-x1');
  assert.deepEqual(portHaken(dlg), [3389], 'X1 bietet RDP');
  s.klick(dlg.querySelector('input[type="checkbox"][value="3389"]'));
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  assert.equal(s.$$('#blatt [data-gruppe]').length, 2, 'neuer Pfeil zu X1 neben dem zu X2');
});

test('Verbindungsdialog und Tabelle: Anschluss wählbar, Spalten nur bei Geräten mit mehreren Anschlüssen', async () => {
  const { s } = await mitAnschlussAnlage();
  const zeile = s.$('tr[data-connection="c-1"]');
  const zielA = zeile.querySelector('[name="nachAnschluss"]');
  assert.ok(zielA, 'Tabellenspalte Ziel-Anschluss');
  assert.equal(zielA.value, 'a-x2');
  assert.equal(zeile.querySelector('.dienst').textContent, 'Modbus', 'Dienst vom Ziel-Anschluss');
  s.setze(zielA, 'a-x1');
  assert.equal(s.$('tr[data-connection="c-1"] [name="nachAnschluss"]').value, 'a-x1');

  s.$('#blatt [data-gruppe] .treffer').dispatchEvent(new s.w.MouseEvent('dblclick', { bubbles: true }));
  const dlg = s.$('.dialog');
  assert.equal(dlg.querySelector('[name="nachAnschluss"]').value, 'a-x1');
  s.setze(dlg.querySelector('[name="nachAnschluss"]'), 'a-x2');
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  assert.equal(s.$('tr[data-connection="c-1"] [name="nachAnschluss"]').value, 'a-x2');

  const leer = await ladeSeite();
  leer.klick(leer.$('[data-typ="Server"]'));
  leer.klick(leer.$('[data-typ="SPS"]'));
  assert.equal(leer.$('.verbindungen th[data-sort="nachAnschluss"]'), null, 'ohne Mehrfach-Anschluss keine Spalte');
});

test('Pfeil-Ziel ziehen: Griff am ausgewählten Pfeil, Ziehen auf ein anderes Gerät hängt um, Strg+Z zurück', async () => {
  const { s } = await mitAnschlussAnlage();
  s.klick(s.$('[data-typ="Server"]'));
  const server = s.$$('li[data-device]').find((li) => li.querySelector('.name').textContent === 'Server').dataset.device;
  assert.equal(s.$('#blatt [data-griff]'), null, 'ohne Auswahl kein Griff');
  s.klick(s.$('#blatt [data-gruppe] .treffer'));
  const griff = s.$('#blatt [data-griff]');
  assert.ok(griff, 'Griff an der Pfeilspitze');
  const mitte = (id) => {
    const r = s.$(`#blatt g[data-device="${id}"] rect`);
    return [Number(r.getAttribute('x')) + 20, Number(r.getAttribute('y')) + 10];
  };
  const ziel = () => s.$('tr[data-connection="c-1"] [name="nach"]').value;
  zug(s, griff, [Number(griff.getAttribute('cx')), Number(griff.getAttribute('cy'))], mitte(server));
  assert.equal(ziel(), server, 'Verbindung hängt am Server');
  s.taste('z', { ctrlKey: true });
  assert.equal(ziel(), 'd-ipc', 'Strg+Z: wieder am IPC');

  s.klick(s.$('#blatt [data-gruppe] .treffer'));
  const g2 = s.$('#blatt [data-griff]');
  zug(s, g2, [Number(g2.getAttribute('cx')), Number(g2.getAttribute('cy'))], mitte('d-robo'));
  assert.equal(ziel(), 'd-ipc', 'auf die Quelle: unverändert');
  assert.match(s.$('#meldung').textContent, /Quelle/);
});

test('Excel-Mappe: exportieren und in eine leere Anlage importieren; Vorlage; .xls wird abgelehnt', async () => {
  const { s, log } = await beispiel();
  menue(s, 'export', 'xlsx');
  assert.equal(log.downloads[0].name, 'Säge_Halle 2.xlsx');
  const bytes = await new Promise((r) => { const f = new s.w.FileReader(); f.onload = () => r(new Uint8Array(f.result)); f.readAsArrayBuffer(log.downloads[0].blob); });
  menue(s, 'import', 'vorlage-xlsx');
  assert.equal(log.downloads[1].name, 'Vorlage-NetPort-Doku.xlsx');
  const a = attrappen();
  const z = await ladeSeite({ vorher: a.vorher });
  menue(z, 'import', 'datei');
  await waehleBytes(z, a.log, bytes, 'a.xlsx');
  assert.match(z.$('.dialog .import-bericht').textContent, /Geräteliste und Regel-Freigabeliste importiert.*2 neue Geräte, 0 geänderte Geräte, 1 neue Verbindungen/s);
  z.klick(z.$('.dialog [data-aktion="ok"]'));
  assert.equal(z.$('tr[data-connection] [name="zweck"]').value, 'Wartung; Fern');
  z.taste('z', { ctrlKey: true });
  assert.equal(z.$$('li[data-device]').length, 0, 'ein Rückgängig-Schritt');
  menue(z, 'import', 'datei');
  await waehleBytes(z, a.log, Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 0, 0]), 'alt.xls');
  assert.match(z.$('#meldung').textContent, /Altes Excel-Format/);
});

test('Darstellung: Häkchen zeigt die Bemerkung auf Blatt und im Druckbild, Strg+Z nimmt sie zurück', async () => {
  const { s } = await beispiel();
  s.setze(s.$('#tab-geraete input[name="bemerkung"]'), 'Tausch geplant');
  const zeilen = (wurzel) => s.$$(`${wurzel} .geraet text.bemerkung`).map((t) => t.textContent);
  assert.deepEqual(zeilen('#blatt'), []);
  menue(s, 'anordnen', 'darstellung');
  s.$('.dialog [name="bemerkung"]').checked = true;
  s.klick(s.$('.dialog [data-aktion="ok"]'));
  assert.deepEqual(zeilen('#blatt'), ['Tausch geplant']);
  menue(s, 'export', 'uebersicht');
  assert.deepEqual(zeilen('#druck'), ['Tausch geplant']);
  s.taste('z', { ctrlKey: true });
  assert.deepEqual(zeilen('#blatt'), []);
});

test('Export und Import: Dialog im Ordner der Projektdatei, sobald sie bekannt ist; sonst Download', async () => {
  const { s, log } = await beispiel();
  const fs = dateisystem(s.w);
  menue(s, 'export', 'csv');
  await warte(20);
  assert.equal(log.downloads.length, 1, 'unbekannt: Download');
  assert.equal(fs.log.speichernDialoge.length, 0);
  menue(s, 'import', 'datei');
  assert.equal(log.eingaben.length, 1, 'unbekannt: normale Dateiauswahl');

  s.klick(s.$('.kopf [data-aktion="speichernUnter"]'));
  await warte(20);
  const geschrieben = [];
  let fehler = null;
  s.w.showSaveFilePicker = async (o) => {
    if (fehler?.name === 'AbortError') throw fehler;
    fs.log.speichernDialoge.push(o);
    return { name: o.suggestedName, async createWritable() { if (fehler) throw fehler; return { async write(b) { geschrieben.push(b); }, async close() {} }; } };
  };
  for (const [k, e] of [['export', 'csv'], ['export', 'geraete-csv'], ['export', 'xlsx'], ['import', 'vorlage-xlsx'], ['import', 'vorlage-geraete'], ['bibliothek', 'speichern']]) {
    menue(s, k, e);
    await warte(20);
  }
  const dialoge = fs.log.speichernDialoge.slice(1);
  assert.equal(dialoge.length, 6);
  assert.ok(dialoge.every((o) => o.startIn?.name === 'gewaehlt.netport.json'));
  assert.equal(geschrieben.length, 6);
  assert.match(await lies(s.w, geschrieben[0]), /Wartung; Fern/);
  assert.equal(log.downloads.length, 1, 'kein weiterer Download');

  fehler = Object.assign(new Error('x'), { name: 'AbortError' });
  menue(s, 'export', 'csv');
  await warte(20);
  assert.equal(log.downloads.length, 1, 'Abbrechen legt nichts ab');
  fehler = new Error('gesperrt');
  menue(s, 'export', 'xlsx');
  await warte(20);
  assert.match(s.$('#meldung').textContent, /Excel.*geöffnet.*gesperrt/);

  let opts;
  s.w.showOpenFilePicker = async (o) => { opts = o; return [{ getFile: async () => new s.w.File(['Name;Typ\nNeu1;SPS\n'], 'l.csv') }]; };
  menue(s, 'import', 'datei');
  await warte(150);
  assert.equal(opts.startIn.name, 'gewaehlt.netport.json');
  assert.equal(log.eingaben.length, 1);
  assert.ok(s.$$('li[data-device] .name').some((n) => n.textContent === 'Neu1'));
});
