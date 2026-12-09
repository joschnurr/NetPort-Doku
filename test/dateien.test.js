import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ladeSeite } from './helfer-ui.js';

// Browser-Schnittstellen, die jsdom nicht hat oder die einen Dialog öffnen würden, abfangen.
function attrappen({ antwort = true, notfall } = {}) {
  const log = { downloads: [], eingaben: [], fragen: [], drucke: 0, gelesen: 0 };
  const vorher = (w) => {
    const blobs = new Map();
    w.URL.createObjectURL = (b) => { const u = `blob:test/${blobs.size}`; blobs.set(u, b); return u; };
    w.URL.revokeObjectURL = () => {};
    w.HTMLAnchorElement.prototype.click = function () { log.downloads.push({ name: this.download, blob: blobs.get(this.href) }); };
    w.HTMLInputElement.prototype.click = function () { log.eingaben.push(this); };
    w.confirm = (frage) => { log.fragen.push(frage); return typeof antwort === 'function' ? antwort(frage) : antwort; };
    w.print = () => { log.drucke += 1; };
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

test('Speichern lädt <Anlage>.netzplan.json herunter und gilt dann als gespeichert', async () => {
  const { s, log } = await beispiel();
  assert.equal(verlassenGewarnt(s), true);
  s.klick(s.$('.kopf [data-aktion="speichern"]'));
  assert.equal(log.downloads[0].name, 'Säge_Halle 2.netzplan.json');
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

test('AutoRules als Pool laden → Typen erscheinen; Pool speichern lädt herunter', async () => {
  const a = attrappen();
  const s = await ladeSeite({ vorher: a.vorher });
  menue(s, 'pool', 'laden');
  await waehleDatei(s, a.log, '﻿[{"Name":"Testpanel","Ports":[102,5900]}]');
  assert.deepEqual(s.$$('[data-typ]').map((b) => b.dataset.typ), ['Testpanel']);
  menue(s, 'pool', 'speichern');
  assert.match(a.log.downloads[0].name, /\.json$/);
  assert.match(await lies(s.w, a.log.downloads[0].blob), /Testpanel/);
});

test('Projektdatei als Pool laden → Meldung, Pool unverändert', async () => {
  const a = attrappen();
  const s = await ladeSeite({ vorher: a.vorher });
  menue(s, 'pool', 'laden');
  await waehleDatei(s, a.log, '{"formatVersion":1,"meta":{},"devices":[],"connections":[]}');
  assert.match(s.$('#meldung').textContent, /Gerätepool/);
  assert.equal(s.$$('[data-typ]').length, 18);
});

test('CSV-Freigabeliste: Dateiname, BOM, Semikolon im Zweck gequotet', async () => {
  const { s, log } = await beispiel();
  menue(s, 'ausgabe', 'csv');
  assert.equal(log.downloads[0].name, 'Säge_Halle 2-Freigaben.csv');
  const text = await lies(s.w, log.downloads[0].blob);
  assert.ok(text.includes('Nr.;Quelle;'));
  assert.ok(text.includes('1;Server;;;SPS;;;102;TCP;S7;"Wartung; Fern";'));
});

test('Druckansicht Übersicht: Kopfzeile + Bild ohne Auswahlmarkierung, dann print()', async () => {
  const { s, log } = await beispiel();
  menue(s, 'ausgabe', 'uebersicht');
  const druck = s.$('#druck');
  assert.match(druck.querySelector('.druckkopf').textContent, /Säge\/Halle 2.*Erstellt mit Netzplan/s);
  const svg = druck.querySelector('svg');
  assert.ok(svg.getAttribute('viewBox'));
  assert.match(svg.textContent, /Server.*SPS/s);
  assert.equal(svg.querySelectorAll('.ausgewaehlt').length, 0);
  assert.equal(druck.querySelector('table'), null);
  assert.equal(log.drucke, 1);
});

test('Druckansicht Freigabe nur Tabelle, Doku beides', async () => {
  const { s } = await beispiel();
  menue(s, 'ausgabe', 'freigabe');
  assert.equal(s.$('#druck svg'), null);
  assert.equal(s.$$('#druck tbody tr').length, 1);
  menue(s, 'ausgabe', 'doku');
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

test('Ohne Notfallkopie keine Frage beim Start', async () => {
  const a = attrappen();
  await ladeSeite({ vorher: a.vorher });
  assert.equal(a.log.fragen.length, 0);
});
