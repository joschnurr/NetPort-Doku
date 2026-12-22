import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ladeSeite } from './helfer-ui.js';

async function mitZweiGeraeten() {
  const s = await ladeSeite();
  s.klick(s.$('[data-typ="Server"]'));
  s.klick(s.$('[data-typ="SPS"]'));
  return s;
}

function neueVerbindung(s, { von, nach, port, protokoll = 'TCP', zweck = '' }) {
  const zeile = s.$('[data-rolle="neue-verbindung"]');
  s.setze(zeile.querySelector('[name="von"]'), von);
  s.setze(zeile.querySelector('[name="nach"]'), nach);
  s.setze(zeile.querySelector('[name="port"]'), port);
  s.setze(zeile.querySelector('[name="protokoll"]'), protokoll);
  s.setze(zeile.querySelector('[name="zweck"]'), zweck);
  s.klick(zeile.querySelector('[data-aktion="verbindung-hinzufuegen"]'));
}

const geraetId = (s, name) => s.$$('li[data-device]').find((li) => li.querySelector('.name').textContent === name).dataset.device;

test('Pool-Leiste zeigt die 9 Standard-Typen', async () => {
  const s = await ladeSeite();
  assert.equal(s.$$('[data-typ]').length, 9);
});

test('Klick auf Pool-Typ legt Gerät mit dessen Ports an, zweites bekommt eine Nummer', async () => {
  const s = await ladeSeite();
  s.klick(s.$('[data-typ="Server"]'));
  s.klick(s.$('[data-typ="Server"]'));
  const namen = s.$$('li[data-device]').map((li) => li.querySelector('.name').textContent);
  assert.deepEqual(namen, ['Server', 'Server 2']);
});

test('Neue Verbindung über die Tabelle, Port-Vorschläge vom Ziel', async () => {
  const s = await mitZweiGeraeten();
  const zeile = s.$('[data-rolle="neue-verbindung"]');
  s.setze(zeile.querySelector('[name="nach"]'), geraetId(s, 'SPS'));
  const liste = s.w.document.getElementById(s.$('[data-rolle="neue-verbindung"] [name="port"]').getAttribute('data-liste'));
  assert.ok([...liste.options].map((o) => o.value).includes('102'));
  neueVerbindung(s, { von: geraetId(s, 'Server'), nach: geraetId(s, 'SPS'), port: '2001', zweck: 'Produktion' });
  const zeilen = s.$$('tr[data-connection]');
  assert.equal(zeilen.length, 1);
  assert.equal(zeilen[0].querySelector('[name="port"]').value, '2001');
});

test('Duplikat und Port 70000 zeigen eine Meldung und legen nichts an', async () => {
  const s = await mitZweiGeraeten();
  const v = { von: geraetId(s, 'Server'), nach: geraetId(s, 'SPS'), port: '102' };
  neueVerbindung(s, v);
  neueVerbindung(s, v);
  assert.match(s.$('#meldung').textContent, /gibt es schon/);
  neueVerbindung(s, { ...v, port: '70000' });
  assert.match(s.$('#meldung').textContent, /Ungültiger Port/);
  assert.equal(s.$$('tr[data-connection]').length, 1);
});

test('Port in der Tabelle ändern, ungültiger Wert wird zurückgesetzt', async () => {
  const s = await mitZweiGeraeten();
  neueVerbindung(s, { von: geraetId(s, 'Server'), nach: geraetId(s, 'SPS'), port: '102' });
  s.setze(s.$('tr[data-connection] [name="port"]'), '443');
  assert.equal(s.$('tr[data-connection] [name="port"]').value, '443');
  s.setze(s.$('tr[data-connection] [name="port"]'), 'abc');
  assert.equal(s.$('tr[data-connection] [name="port"]').value, '443');
  assert.match(s.$('#meldung').textContent, /Ungültiger Port/);
});

test('Strg+Z und Strg+Y', async () => {
  const s = await mitZweiGeraeten();
  s.taste('z', { ctrlKey: true });
  assert.equal(s.$$('li[data-device]').length, 1);
  s.taste('y', { ctrlKey: true });
  assert.equal(s.$$('li[data-device]').length, 2);
});

test('Entf löscht das ausgewählte Gerät samt Verbindungen', async () => {
  const s = await mitZweiGeraeten();
  neueVerbindung(s, { von: geraetId(s, 'Server'), nach: geraetId(s, 'SPS'), port: '102' });
  s.klick(s.$(`li[data-device="${geraetId(s, 'SPS')}"] .name`));
  s.taste('Delete');
  assert.equal(s.$$('li[data-device]').length, 1);
  assert.equal(s.$$('tr[data-connection]').length, 0);
});

test('Entf in einem Eingabefeld löscht nichts', async () => {
  const s = await mitZweiGeraeten();
  s.klick(s.$('li[data-device] .name'));
  const feld = s.$('[data-meta="name"]');
  feld.focus();
  feld.dispatchEvent(new s.w.KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
  assert.equal(s.$$('li[data-device]').length, 2);
});

test('Sortieren nach Port per Klick auf den Spaltenkopf', async () => {
  const s = await mitZweiGeraeten();
  for (const port of ['443', '102', '2001']) neueVerbindung(s, { von: geraetId(s, 'Server'), nach: geraetId(s, 'SPS'), port });
  s.klick(s.$('th[data-sort="port"]'));
  assert.deepEqual(s.$$('tr[data-connection] [name="port"]').map((i) => i.value), ['102', '443', '2001']);
  s.klick(s.$('th[data-sort="port"]'));
  assert.deepEqual(s.$$('tr[data-connection] [name="port"]').map((i) => i.value), ['2001', '443', '102']);
});

test('Sortierte Spalte ändern und weitertabben: Zeile bleibt stehen, Fokus geht nicht verloren', async () => {
  const s = await mitZweiGeraeten();
  for (const port of ['443', '102', '2001']) neueVerbindung(s, { von: geraetId(s, 'Server'), nach: geraetId(s, 'SPS'), port });
  s.klick(s.$('th[data-sort="port"]'));
  const ports = () => s.$$('tr[data-connection] [name="port"]').map((i) => i.value);
  const feld = s.$('tr[data-connection] [name="port"]');
  feld.focus();
  s.setze(feld, '9000'); // gehört jetzt ans Ende
  const zweck = feld.closest('tr').querySelector('[name="zweck"]');
  zweck.focus(); // Tab ins nächste Feld derselben Zeile
  assert.equal(feld.isConnected, true, 'Zeile wurde nicht neu gebaut');
  assert.equal(s.w.document.activeElement, zweck);
  assert.deepEqual(ports(), ['9000', '443', '2001'], 'Reihenfolge bleibt beim Bearbeiten stehen');
  zweck.blur(); // Fokus verlässt die Tabelle: jetzt neu sortieren
  assert.deepEqual(ports(), ['443', '2001', '9000']);
});

test('Typ-Dialog legt Testpanel mit 5900 und 102 an', async () => {
  const s = await ladeSeite();
  s.klick(s.$('[data-aktion="typ-neu"]'));
  const dlg = s.$('.dialog');
  s.setze(dlg.querySelector('[name="name"]'), 'Testpanel');
  s.klick(dlg.querySelector('[data-aktion="port-plus"]'));
  s.klick(dlg.querySelector('[data-aktion="port-plus"]'));
  const ports = dlg.querySelectorAll('[name="port"]');
  s.setze(ports[0], '5900');
  s.setze(ports[1], '102');
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  assert.equal(s.$('.dialog'), null);
  assert.ok(s.$('[data-typ="Testpanel"]'));
  s.klick(s.$('[data-typ="Testpanel"]'));
  assert.match(s.$('li[data-device] .ports').textContent, /5900.*102/);
});

test('Typ-Dialog mit ungültigem Port bleibt offen und meldet den Fehler', async () => {
  const s = await ladeSeite();
  s.klick(s.$('[data-aktion="typ-neu"]'));
  const dlg = s.$('.dialog');
  s.setze(dlg.querySelector('[name="name"]'), 'Kaputt');
  s.klick(dlg.querySelector('[data-aktion="port-plus"]'));
  s.setze(dlg.querySelector('[name="port"]'), '0');
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  assert.ok(s.$('.dialog'));
  assert.match(s.$('.dialog .fehler').textContent, /Ungültiger Port/);
});

test('Gerätedialog ändert Name, IP und ergänzt einen Port', async () => {
  const s = await mitZweiGeraeten();
  s.klick(s.$(`li[data-device="${geraetId(s, 'SPS')}"] [data-aktion="bearbeiten"]`));
  const dlg = s.$('.dialog');
  s.setze(dlg.querySelector('[name="name"]'), 'SPS Säge');
  s.setze(dlg.querySelector('[name="ip"]'), '192.0.2.20');
  s.klick(dlg.querySelector('[data-aktion="port-plus"]'));
  const ports = dlg.querySelectorAll('[name="port"]');
  s.setze(ports[ports.length - 1], '443');
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  const li = s.$(`li[data-device="${geraetId(s, 'SPS Säge')}"]`);
  assert.match(li.textContent, /192\.0\.2\.20/);
  assert.match(li.querySelector('.ports').textContent, /102.*443/);
});

test('Kopfdaten der Anlage sind rückgängig machbar', async () => {
  const s = await ladeSeite();
  s.setze(s.$('[data-meta="name"]'), 'Säge Halle 2');
  assert.equal(s.$('[data-meta="name"]').value, 'Säge Halle 2');
  s.taste('z', { ctrlKey: true });
  assert.equal(s.$('[data-meta="name"]').value, '');
});

test('läuft auch unter file://', async () => {
  const s = await ladeSeite({ url: 'file:///C:/Temp/netzplan.html' });
  s.klick(s.$('[data-typ="Server"]'));
  assert.equal(s.$$('li[data-device]').length, 1);
});

test('Zweck: bereits verwendete Zwecke werden in Tabelle und Dialog vorgeschlagen', async () => {
  const s = await mitZweiGeraeten();
  neueVerbindung(s, { von: geraetId(s, 'Server'), nach: geraetId(s, 'SPS'), port: '2001', zweck: 'Fernwartung' });
  neueVerbindung(s, { von: geraetId(s, 'SPS'), nach: geraetId(s, 'Server'), port: '3389', zweck: 'Backup' });
  const feld = s.$('[data-rolle="neue-verbindung"] [name="zweck"]');
  const liste = s.w.document.getElementById(feld.getAttribute('data-liste'));
  assert.deepEqual([...liste.options].map((o) => o.value), ['Backup', 'Fernwartung']);
  s.klick(s.$('tr[data-connection]'));
  s.$('tr[data-connection]').dispatchEvent(new s.w.MouseEvent('dblclick', { bubbles: true }));
  const dlgFeld = s.$('.dialog [name="zweck"]');
  const dlgListe = s.$('.dialog').querySelector(`#${dlgFeld.getAttribute('data-liste')}`);
  assert.deepEqual([...dlgListe.options].map((o) => o.value), ['Backup', 'Fernwartung']);
});

test('Zweck-Farbe: Pfeil gefärbt, Legende zeigt Zweck, Farbfeld ändert die Farbe (rückgängig möglich)', async () => {
  const s = await mitZweiGeraeten();
  assert.equal(s.$('.legende').hidden, true);
  neueVerbindung(s, { von: geraetId(s, 'Server'), nach: geraetId(s, 'SPS'), port: '2001', zweck: 'Fernwartung' });
  const kante = s.$('#blatt .kante');
  const farbe = kante.style.getPropertyValue('--farbe');
  assert.match(farbe, /^#[0-9a-f]{6}$/);
  assert.equal(s.w.document.getElementById(kante.querySelector('.strich').getAttribute('marker-end').slice(5, -1)).querySelector('path').getAttribute('fill'), farbe);
  assert.equal(s.$('.legende').hidden, false);
  const wahl = s.$('.legende input[type="color"]');
  assert.equal(wahl.dataset.zweck, 'Fernwartung');
  s.setze(wahl, '#00ff00');
  assert.equal(s.$('#blatt .kante').style.getPropertyValue('--farbe'), '#00ff00');
  s.taste('z', { ctrlKey: true });
  assert.equal(s.$('#blatt .kante').style.getPropertyValue('--farbe'), farbe);
});

test('Gemischte Zwecke an einem Pfeil: Linie neutral, Ports einzeln gefärbt', async () => {
  const s = await mitZweiGeraeten();
  neueVerbindung(s, { von: geraetId(s, 'Server'), nach: geraetId(s, 'SPS'), port: '102', zweck: 'Visu' });
  neueVerbindung(s, { von: geraetId(s, 'Server'), nach: geraetId(s, 'SPS'), port: '443', zweck: 'Update' });
  const kante = s.$('#blatt .kante');
  assert.equal(kante.style.getPropertyValue('--farbe'), '');
  const fuellung = [...kante.querySelectorAll('.teil')].map((t) => t.getAttribute('fill'));
  assert.equal(new Set(fuellung).size, 2);
});

test('Hell/Dunkel: Menü setzt das Thema und merkt es sich', async () => {
  const s = await ladeSeite();
  assert.equal(s.w.document.documentElement.dataset.thema, 'hell');
  s.klick(s.$('[data-aktion="thema"]'));
  s.klick(s.$('[data-menue="dunkel"]'));
  assert.equal(s.w.document.documentElement.dataset.thema, 'dunkel');
  assert.equal(s.w.localStorage.getItem('netzplan.thema'), 'dunkel');
  const s2 = await ladeSeite({ vorher: (w) => w.localStorage.setItem('netzplan.thema', 'dunkel') });
  assert.equal(s2.w.document.documentElement.dataset.thema, 'dunkel');
});

test('Hell/Dunkel „wie das System“ folgt prefers-color-scheme', async () => {
  const s = await ladeSeite({
    vorher: (w) => { w.matchMedia = () => ({ matches: true, addEventListener() {} }); },
  });
  assert.equal(s.w.document.documentElement.dataset.thema, 'dunkel');
});

const geraeteNamen = (s) => s.$$('li[data-device] .name').map((n) => n.textContent);

test('Liste links: Duplizieren und Löschen am Eintrag, Strg+Z holt das Gerät zurück', async () => {
  const s = await mitZweiGeraeten();
  s.klick(s.$(`li[data-device="${geraetId(s, 'SPS')}"] [data-aktion="duplizieren"]`));
  assert.deepEqual(geraeteNamen(s), ['Server', 'SPS', 'SPS 2']);
  assert.equal(s.$('li.ausgewaehlt .name').textContent, 'SPS 2');
  s.klick(s.$(`li[data-device="${geraetId(s, 'Server')}"] [data-aktion="loeschen"]`));
  assert.deepEqual(geraeteNamen(s), ['SPS', 'SPS 2']);
  s.taste('z', { ctrlKey: true });
  assert.deepEqual(geraeteNamen(s), ['Server', 'SPS', 'SPS 2']);
});

test('Liste links: Doppelklick auf den Namen benennt direkt um (Enter übernimmt, Esc bricht ab)', async () => {
  const s = await mitZweiGeraeten();
  const dbl = (el) => el.dispatchEvent(new s.w.MouseEvent('dblclick', { bubbles: true }));
  dbl(s.$(`li[data-device="${geraetId(s, 'SPS')}"] .name`));
  assert.equal(s.$('.dialog'), null);
  const feld = s.$('#pool input.umbenennen');
  feld.value = 'SPS Halle 1';
  feld.dispatchEvent(new s.w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.deepEqual(geraeteNamen(s), ['Server', 'SPS Halle 1']);
  assert.ok(s.$$('#blatt .geraet text.name').map((t) => t.textContent).includes('SPS Halle 1'));
  dbl(s.$(`li[data-device="${geraetId(s, 'Server')}"] .name`));
  const f2 = s.$('#pool input.umbenennen');
  f2.value = 'egal';
  f2.dispatchEvent(new s.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.deepEqual(geraeteNamen(s), ['Server', 'SPS Halle 1']);
});

test('Pool: Typ duplizieren; Typen und Geräte zeigen ihr Symbol', async () => {
  const s = await ladeSeite();
  s.klick(s.$('[data-aktion="typ-duplizieren"][data-name="Router"]'));
  assert.ok(s.$('[data-typ="Router (Kopie)"]'));
  assert.ok(s.$('[data-typ="Router"] svg.icon .symbol'));
  s.klick(s.$('[data-typ="Router"]'));
  assert.ok(s.$('li[data-device] svg.icon .symbol'));
  assert.ok(s.$('#blatt .geraet .symbol'));
  assert.notEqual(s.$('#blatt .geraet text.name').getAttribute('x'), String(Number(s.$('#blatt .geraet rect').getAttribute('x')) + 10));
});

test('Gerätedialog: Symbol wählen und „Als Gerätetyp speichern“', async () => {
  const s = await mitZweiGeraeten();
  s.$(`li[data-device="${geraetId(s, 'SPS')}"]`).dispatchEvent(new s.w.MouseEvent('dblclick', { bubbles: true }));
  const dlg = s.$('.dialog');
  assert.equal(dlg.querySelector('[name="symbol"]:checked').value, 'sps');
  dlg.querySelector('[name="symbol"][value="kamera"]').checked = true;
  s.setze(dlg.querySelector('[name="typ"]'), 'Neuer Typ');
  s.klick(dlg.querySelector('[data-aktion="als-typ"]'));
  assert.ok(s.$('[data-typ="Neuer Typ"]'));
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  assert.equal(s.$('.dialog'), null);
  assert.ok(s.$('#blatt .geraet .symbol path[d^="m16 10"]'));
  s.klick(s.$('[data-typ="Neuer Typ"]'));
  assert.equal(s.$$('#blatt .geraet .symbol path[d^="m16 10"]').length, 2);
});

test('Gerätedialog: eigenes Bild hochladen wird als Symbol übernommen', async () => {
  const s = await ladeSeite({ vorher: (w) => { w.HTMLCanvasElement.prototype.getContext = () => null; } });
  s.klick(s.$('[data-typ="Server"]'));
  s.$('li[data-device]').dispatchEvent(new s.w.MouseEvent('dblclick', { bubbles: true }));
  const dlg = s.$('.dialog');
  const input = dlg.querySelector('.bild-laden input');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>';
  Object.defineProperty(input, 'files', { value: [new s.w.File([svg], 'logo.svg', { type: 'image/svg+xml' })], configurable: true });
  input.dispatchEvent(new s.w.Event('change', { bubbles: true }));
  for (let i = 0; i < 100 && !dlg.querySelector('[name="symbol"][value^="data:"]'); i += 1) await new Promise((r) => setTimeout(r, 10));
  assert.match(dlg.querySelector('[name="symbol"]:checked').value, /^data:image\/svg\+xml;base64,/);
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  assert.match(s.$('#blatt .geraet image.symbol-bild').getAttribute('href'), /^data:image\/svg\+xml;base64,/);
});

test('Gerätetabelle: Reiter, Werte in Zellen ändern, sortieren, hinzufügen, löschen', async () => {
  const s = await mitZweiGeraeten();
  s.klick(s.$('[data-reiter="geraete"]'));
  assert.equal(s.$('#tab-geraete').hidden, false);
  assert.equal(s.$('#tab-verbindungen').hidden, true);
  const zeile = (name) => s.$$('#tab-geraete tr[data-device]').find((tr) => tr.querySelector('[name="name"]').value === name);
  s.setze(zeile('SPS').querySelector('[name="ip"]'), ' 10.0.0.7 ');
  assert.equal(s.$(`li[data-device="${geraetId(s, 'SPS')}"] .ip`).textContent, '10.0.0.7');
  s.setze(zeile('Server').querySelector('[name="name"]'), '');
  assert.ok(geraeteNamen(s).includes('Server'));
  s.klick(s.$('#tab-geraete th[data-sort="name"]'));
  s.klick(s.$('#tab-geraete th[data-sort="name"]'));
  assert.deepEqual(s.$$('#tab-geraete tbody [name="name"]').map((f) => f.value), ['SPS', 'Server']);
  s.setze(s.$('#tab-geraete [name="neuer-typ"]'), 'Webcam');
  s.klick(s.$('#tab-geraete [data-aktion="geraet-hinzufuegen"]'));
  assert.equal(s.$$('#tab-geraete tr[data-device]').length, 3);
  s.klick(zeile('Webcam').querySelector('[data-aktion="loeschen"]'));
  assert.equal(s.$$('#tab-geraete tr[data-device]').length, 2);
  // Zone: schon verwendete Zonen stehen als Vorschlag bereit – in der Tabelle und im Dialog.
  const zoneFeld = zeile('SPS').querySelector('[name="zone"]');
  zoneFeld.focus();
  s.setze(zoneFeld, 'Produktion');
  assert.equal(s.w.document.activeElement, zoneFeld, 'Fokus bleibt im Zonenfeld');
  assert.equal(zeile('Server').querySelector('[name="zone"]').getAttribute('data-liste'), 'geraete-zonen');
  assert.deepEqual(s.$$('#geraete-zonen option').map((o) => o.value), ['Produktion']);
  s.klick(zeile('Server').querySelector('[data-aktion="bearbeiten"]'));
  assert.deepEqual(s.$$('.dialog #dlg-zonen option').map((o) => o.value), ['Produktion']);
  assert.equal(s.$('.dialog [name="zone"]').getAttribute('data-liste'), 'dlg-zonen');
  s.klick(s.$('.dialog [data-aktion="abbrechen"]'));
  s.klick(s.$('[data-reiter="verbindungen"]'));
  assert.equal(s.$('#tab-verbindungen').hidden, false);
});

test('Gerätedialog: Maske wird umgerechnet und geprüft, Gateway-Warnung, Box und Liste zeigen /Präfix', async () => {
  const s = await mitZweiGeraeten();
  s.klick(s.$(`li[data-device="${geraetId(s, 'SPS')}"] [data-aktion="bearbeiten"]`));
  const dlg = s.$('.dialog');
  s.setze(dlg.querySelector('[name="ip"]'), '192.168.1.10');
  s.setze(dlg.querySelector('[name="maske"]'), '/24');
  assert.match(dlg.querySelector('.netzinfo').textContent, /= 255\.255\.255\.0 \/24 · Netz 192\.168\.1\.0\/24/);
  s.setze(dlg.querySelector('[name="gateway"]'), '192.168.2.1');
  assert.match(dlg.querySelector('.netzinfo').textContent, /nicht in diesem Netz/);
  s.setze(dlg.querySelector('[name="maske"]'), '255.0.255.0');
  assert.match(dlg.querySelector('.netzinfo').textContent, /zusammenhängen/);
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  assert.match(s.$('.dialog .fehler').textContent, /zusammenhängen/, 'Dialog bleibt offen');
  s.setze(dlg.querySelector('[name="maske"]'), '255.255.255.0');
  s.setze(dlg.querySelector('[name="gateway"]'), '192.168.1.1');
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  assert.equal(s.$('.dialog'), null);
  const li = s.$(`li[data-device="${geraetId(s, 'SPS')}"]`);
  assert.equal(li.querySelector('.ip').textContent, '192.168.1.10/24');
  const texte = s.$$(`#blatt .geraet[data-device="${geraetId(s, 'SPS')}"] text`).map((t) => t.textContent);
  assert.ok(texte.includes('192.168.1.10/24') && texte.includes('GW 192.168.1.1'), texte.join('|'));
  s.klick(li.querySelector('[data-aktion="bearbeiten"]'));
  assert.equal(s.$('.dialog [name="maske"]').value, '255.255.255.0 /24');
});

test('Gerätetabelle: Maske und Gateway direkt eingeben, Umrechnung im Feld, Fehler setzt zurück', async () => {
  const s = await mitZweiGeraeten();
  s.klick(s.$('[data-reiter="geraete"]'));
  const zeile = s.$$('#tab-geraete tr[data-device]').find((tr) => tr.querySelector('[name="name"]').value === 'SPS');
  const maske = zeile.querySelector('[name="maske"]');
  maske.focus();
  s.setze(maske, '16');
  assert.equal(maske.value, '255.255.0.0 /16', 'auch im fokussierten Feld vereinheitlicht');
  s.setze(maske, '255.255.0.255');
  assert.match(s.$('#meldung').textContent, /zusammenhängen/);
  assert.equal(maske.value, '255.255.0.0 /16', 'zurück auf den gespeicherten Wert');
  const gw = zeile.querySelector('[name="gateway"]');
  s.setze(gw, '10.0.0.1');
  assert.equal(gw.value, '10.0.0.1');
  s.setze(gw, '10.0.0');
  assert.match(s.$('#meldung').textContent, /Gateway/);
  assert.equal(gw.value, '10.0.0.1');
  assert.equal(s.$$('#tab-geraete thead th').length, s.$$('#tab-geraete tbody tr:first-child td').length);
});

test('Tooltip: Maus über einem Port am Pfeil zeigt die Bemerkung der Verbindung', async () => {
  const s = await mitZweiGeraeten();
  neueVerbindung(s, { von: geraetId(s, 'Server'), nach: geraetId(s, 'SPS'), port: '102', zweck: 'Wartung' });
  s.setze(s.$('tr[data-connection] [name="bemerkung"]'), 'nur während der Inbetriebnahme');
  const teil = s.$('#blatt .teil[data-connection]');
  teil.dispatchEvent(new s.w.PointerEvent('pointerover', { bubbles: true, clientX: 100, clientY: 80, pointerType: 'mouse' }));
  const tipp = s.$('#blatt .tipp');
  assert.equal(tipp.hidden, false);
  assert.match(tipp.textContent, /102\/TCP · S7/);
  assert.match(tipp.textContent, /Server → SPS/);
  assert.match(tipp.textContent, /Verwendung: Wartung/);
  assert.match(tipp.textContent, /Bemerkung: nur während der Inbetriebnahme/);
  assert.equal(tipp.style.left, '114px');
  teil.dispatchEvent(new s.w.PointerEvent('pointerout', { bubbles: true, pointerType: 'mouse' }));
  assert.equal(tipp.hidden, true);
  teil.dispatchEvent(new s.w.PointerEvent('pointerover', { bubbles: true, pointerType: 'touch' }));
  assert.equal(tipp.hidden, true, 'Finger: kein Tooltip');
});

// ---- Anschlüsse (0.8) ----
const oeffneGeraet = (s, name) => {
  s.$$('li[data-device]').find((li) => li.querySelector('.name').textContent === name).dispatchEvent(new s.w.MouseEvent('dblclick', { bubbles: true }));
  return s.$('.dialog');
};
const blockVon = (dlg, name) => [...dlg.querySelectorAll('fieldset.anschluss')].find((f) => f.querySelector('[name="anschlussname"]').value === name);
const kastenTexte = (s, name) => [...s.$$('#blatt g[data-device]').find((g) => g.querySelector('.name').textContent === name).querySelectorAll('text')].map((t) => t.textContent);

test('Gerätedialog: ein Anschluss sieht aus wie bisher, „+ Anschluss“ legt X2 mit eigener IP und Ports an', async () => {
  const s = await mitZweiGeraeten();
  let dlg = oeffneGeraet(s, 'Server');
  assert.equal(dlg.querySelectorAll('fieldset.anschluss').length, 1);
  assert.equal(blockVon(dlg, 'X1').querySelector('[name="ip"]').value, '');
  s.setze(blockVon(dlg, 'X1').querySelector('[name="ip"]'), '192.168.241.70');
  s.klick(dlg.querySelector('[data-aktion="anschluss-plus"]'));
  const x2 = blockVon(dlg, 'X2');
  assert.ok(x2, 'X2 angelegt');
  s.setze(x2.querySelector('[name="ip"]'), '192.168.125.2');
  s.setze(x2.querySelector('[name="maske"]'), '24');
  assert.match(x2.querySelector('.netzinfo').textContent, /192\.168\.125\.0/, 'Netzinfo je Anschluss');
  s.klick(x2.querySelector('[data-ports="ein"] [data-aktion="port-plus"]'));
  s.setze(x2.querySelector('[data-ports="ein"] .portzeile:last-child [name="port"]'), '502');
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  assert.equal(s.$('.dialog'), null, dlg.querySelector('.fehler').textContent);
  const texte = kastenTexte(s, 'Server');
  assert.ok(texte.includes('X1 192.168.241.70'), texte.join(' | '));
  assert.ok(texte.includes('X2 192.168.125.2/24'));
  assert.ok(texte.includes('⇢ 502'));
  dlg = oeffneGeraet(s, 'Server');
  assert.equal(dlg.querySelectorAll('fieldset.anschluss').length, 2, 'beim erneuten Öffnen beide da');
});

test('Gerätedialog: doppelte Anschlussnamen und ungültige Maske je Anschluss werden gemeldet', async () => {
  const s = await mitZweiGeraeten();
  const dlg = oeffneGeraet(s, 'Server');
  s.klick(dlg.querySelector('[data-aktion="anschluss-plus"]'));
  s.setze(blockVon(dlg, 'X2').querySelector('[name="maske"]'), '255.0.255.0');
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  assert.match(dlg.querySelector('.fehler').textContent, /X2/);
  s.setze(dlg.querySelectorAll('fieldset.anschluss')[1].querySelector('[name="maske"]'), '');
  s.setze(dlg.querySelectorAll('fieldset.anschluss')[1].querySelector('[name="anschlussname"]'), 'X1');
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  assert.match(dlg.querySelector('.fehler').textContent, /X1/);
  assert.ok(s.$('.dialog'), 'Dialog bleibt offen');
});

test('Anschluss mit Verbindung entfernen: Hinweis, nach OK hängt die Verbindung am verbleibenden Anschluss', async () => {
  const s = await mitZweiGeraeten();
  let dlg = oeffneGeraet(s, 'SPS');
  s.klick(dlg.querySelector('[data-aktion="anschluss-plus"]'));
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  neueVerbindung(s, { von: geraetId(s, 'Server'), nach: geraetId(s, 'SPS'), port: '102' });
  dlg = oeffneGeraet(s, 'SPS');
  assert.equal(blockVon(dlg, 'X1').querySelector('[data-aktion="anschluss-weg"]').hidden, false);
  s.klick(blockVon(dlg, 'X1').querySelector('[data-aktion="anschluss-weg"]')); // X1 trägt die Verbindung
  assert.match(dlg.querySelector('.fehler').textContent, /Verbindung/);
  assert.equal(blockVon(dlg, 'X2').querySelector('[data-aktion="anschluss-weg"]').hidden, true, 'letzter Anschluss nicht löschbar');
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  assert.equal(s.$('.dialog'), null);
  assert.equal(s.$$('tr[data-connection]').length, 1, 'Verbindung bleibt');
});

test('Typ-Dialog: Typ mit zwei Anschlüssen (ohne Netzfelder), neues Gerät bekommt beide', async () => {
  const s = await ladeSeite();
  s.klick(s.$('[data-aktion="typ-neu"]'));
  const dlg = s.$('.dialog');
  assert.equal(dlg.querySelector('[name="ip"]'), null, 'Typ ohne IP-Felder');
  s.setze(dlg.querySelector('[name="name"]'), 'Roboterzelle IPC');
  s.klick(dlg.querySelector('[data-aktion="anschluss-plus"]'));
  s.klick(blockVon(dlg, 'X2').querySelector('[data-ports="ein"] [data-aktion="port-plus"]'));
  s.setze(blockVon(dlg, 'X2').querySelector('[data-ports="ein"] .portzeile:last-child [name="port"]'), '502');
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  assert.equal(s.$('.dialog'), null, dlg.querySelector('.fehler').textContent);
  s.klick(s.$('[data-typ="Roboterzelle IPC"]'));
  const texte = kastenTexte(s, 'Roboterzelle IPC');
  assert.ok(texte.includes('X1') && texte.includes('X2') && texte.includes('⇢ 502'), texte.join(' | '));
});

test('Gerätetabelle: Netzzellen eines Geräts mit mehreren Anschlüssen sind gesperrt mit Hinweis', async () => {
  const s = await mitZweiGeraeten();
  const dlg = oeffneGeraet(s, 'Server');
  s.klick(dlg.querySelector('[data-aktion="anschluss-plus"]'));
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  s.klick(s.$('[data-reiter="geraete"]'));
  const zeile = s.$(`.geraete-tabelle tr[data-device="${geraetId(s, 'Server')}"]`);
  for (const k of ['ip', 'maske', 'gateway', 'zone']) assert.equal(zeile.querySelector(`[name="${k}"]`).readOnly, true, k);
  assert.match(zeile.querySelector('[name="ip"]').title, /2 Anschlüsse/);
  const sps = s.$(`.geraete-tabelle tr[data-device="${geraetId(s, 'SPS')}"]`);
  assert.equal(sps.querySelector('[name="ip"]').readOnly, false, 'ein Anschluss: editierbar wie bisher');
});

// ---- Andocken je Anschluss, Trennlinien, Port-Farben (0.8.1) ----
test('Mehrere Anschlüsse: Trennlinien, Ziehkreis je Anschluss, Pfeil dockt rechts am Anschluss an, Port in Verwendungsfarbe', async () => {
  const s = await mitZweiGeraeten();
  const dlg = oeffneGeraet(s, 'Server');
  s.klick(dlg.querySelector('[data-aktion="anschluss-plus"]'));
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  const server = s.$$('#blatt g[data-device]').find((g) => g.querySelector('.name').textContent === 'Server');
  assert.equal(server.querySelectorAll('line.trenner').length, 2, 'vor X1 und vor X2');
  const kreise = [...server.querySelectorAll('circle[data-anschluss]')];
  assert.equal(kreise.length, 2, 'ein Ziehkreis je Anschluss');
  const x2 = kreise[1];
  const [cx, cy] = [Number(x2.getAttribute('cx')), Number(x2.getAttribute('cy'))];
  const sps = s.$$('#blatt g[data-device]').find((g) => g.querySelector('.name').textContent === 'SPS').querySelector('rect');
  const ziel = { x: Number(sps.getAttribute('x')) + 30, y: Number(sps.getAttribute('y')) + 15 };
  for (const [typ, x, y, el] of [['pointerdown', cx, cy, x2], ['pointermove', ziel.x, ziel.y, s.w.document], ['pointerup', ziel.x, ziel.y, s.w.document]]) {
    el.dispatchEvent(new s.w.PointerEvent(typ, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId: 1, pointerType: 'mouse' }));
  }
  const vdlg = s.$('.dialog');
  assert.equal(vdlg.querySelector('[name="vonAnschluss"]').value, x2.dataset.anschluss, 'X2 vorgewählt');
  s.klick(vdlg.querySelector('input[type="checkbox"][value="102"]'));
  s.setze(vdlg.querySelector('[name="zweck"]'), 'Produktion');
  s.klick(vdlg.querySelector('[data-aktion="ok"]'));
  const start = s.$('#blatt .kante .strich').getAttribute('points').trim().split(/\s+/)[0].split(',').map(Number);
  assert.deepEqual(start, [cx, cy], 'Pfeil beginnt rechts am Streifen von X2');
  const farbig = s.$$('#blatt g[data-device] tspan.port-farbig');
  assert.equal(farbig.length, 1);
  assert.equal(farbig[0].textContent, '102');
  assert.equal(farbig[0].getAttribute('fill'), s.$('#blatt .kante').style.getPropertyValue('--farbe'));
});

// ---- Leiste anpinnen / ausblenden (0.8.2) ----
test('Leiste: ausblenden gibt dem Blatt Platz, Streifen klappt sie auf, anpinnen holt sie zurück, Wahl gemerkt', async () => {
  const s = await ladeSeite();
  const app = s.$('#app'); const leiste = s.$('.leiste'); const knopf = s.$('[data-aktion="leiste"]');
  assert.equal(app.classList.contains('leiste-zu'), false, 'Standard: angepinnt');
  s.klick(knopf);
  assert.equal(app.classList.contains('leiste-zu'), true);
  assert.equal(s.w.localStorage.getItem('netzplan.leiste'), 'aus');
  s.klick(s.$('.leiste-streifen'));
  assert.equal(leiste.classList.contains('offen'), true, 'Streifen klappt auf');
  s.klick(s.$('[data-typ="Server"]'));
  assert.equal(s.$$('#blatt g[data-device]').length, 1, 'Typ anklicken legt Gerät an');
  s.$('#blatt svg').dispatchEvent(new s.w.PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', pointerId: 5 }));
  assert.equal(leiste.classList.contains('offen'), false, 'Tippen aufs Blatt klappt zu');
  const s2 = await ladeSeite({ vorher: (w) => w.localStorage.setItem('netzplan.leiste', 'aus') });
  assert.equal(s2.$('#app').classList.contains('leiste-zu'), true, 'nach Neuladen weiter ausgeblendet');
  s2.klick(s2.$('[data-aktion="leiste"]'));
  assert.equal(s2.$('#app').classList.contains('leiste-zu'), false, 'anpinnen');
  assert.equal(s2.w.localStorage.getItem('netzplan.leiste'), 'an');
});

test('IP-Feld ist begrenzt; überlanger Text wird in der Box gekürzt und als Tooltip gezeigt', async () => {
  const s = await mitZweiGeraeten();
  s.klick(s.$(`li[data-device="${geraetId(s, 'SPS')}"] [data-aktion="bearbeiten"]`));
  const dlg = s.$('.dialog');
  assert.equal(dlg.querySelector('[name="ip"]').getAttribute('maxlength'), '45');
  const lang = `192.1${' 5900/TCP Verbindungen Geräte'.repeat(40)}68.1.X`;
  s.setze(dlg.querySelector('[name="ip"]'), lang); // wie aus einer älteren Datei geladen
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  const g = s.$(`g.geraet[data-device="${geraetId(s, 'SPS')}"]`);
  const gekuerzt = [...g.querySelectorAll('text')].filter((t) => t.querySelector('title'));
  assert.equal(gekuerzt.length, 3);
  assert.ok(gekuerzt[2].textContent.endsWith('…'));
  assert.equal(gekuerzt[0].querySelector('title').textContent, lang);
  assert.equal(s.$('.geraete-tabelle [name="ip"]').getAttribute('maxlength'), '45');
});

test('Gerätetabelle: Ports je Anschluss in eigener Zeile, Anschlüsse ohne Ports entfallen', async () => {
  const s = await mitZweiGeraeten();
  const id = geraetId(s, 'SPS');
  s.klick(s.$(`li[data-device="${id}"] [data-aktion="bearbeiten"]`));
  const dlg = s.$('.dialog');
  for (const port of ['502', null]) {
    s.klick(dlg.querySelector('[data-aktion="anschluss-plus"]'));
    if (!port) continue;
    const block = [...dlg.querySelectorAll('fieldset.anschluss')].at(-1);
    s.klick(block.querySelector('[data-ports="ein"] [data-aktion="port-plus"]'));
    s.setze(block.querySelector('[data-ports="ein"] [name="port"]'), port);
  }
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  assert.equal(s.$('.dialog'), null);
  assert.match(s.$(`.geraete-tabelle tr[data-device="${id}"] .ports`).textContent, /^X1: [^\n]*102[^\n]*\nX2: 502$/);
});
