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

test('Pool-Leiste zeigt die 14 Standard-Typen', async () => {
  const s = await ladeSeite();
  assert.equal(s.$$('[data-typ]').length, 14);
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
  const liste = s.w.document.getElementById(s.$('[data-rolle="neue-verbindung"] [name="port"]').getAttribute('list'));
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

test('Typ-Dialog legt ProControl mit 5900 und 102 an', async () => {
  const s = await ladeSeite();
  s.klick(s.$('[data-aktion="typ-neu"]'));
  const dlg = s.$('.dialog');
  s.setze(dlg.querySelector('[name="name"]'), 'ProControl');
  s.klick(dlg.querySelector('[data-aktion="port-plus"]'));
  s.klick(dlg.querySelector('[data-aktion="port-plus"]'));
  const ports = dlg.querySelectorAll('[name="port"]');
  s.setze(ports[0], '5900');
  s.setze(ports[1], '102');
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  assert.equal(s.$('.dialog'), null);
  assert.ok(s.$('[data-typ="ProControl"]'));
  s.klick(s.$('[data-typ="ProControl"]'));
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
  const liste = s.w.document.getElementById(feld.getAttribute('list'));
  assert.deepEqual([...liste.options].map((o) => o.value), ['Backup', 'Fernwartung']);
  s.klick(s.$('tr[data-connection]'));
  s.$('tr[data-connection]').dispatchEvent(new s.w.MouseEvent('dblclick', { bubbles: true }));
  const dlgFeld = s.$('.dialog [name="zweck"]');
  const dlgListe = s.$('.dialog').querySelector(`#${dlgFeld.getAttribute('list')}`);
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
