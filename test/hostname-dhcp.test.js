import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProject, addDevice, addConnection, updateDevice } from '../src/core/model.js';
import { ipMitPraefix, normalisiereHostname } from '../src/core/netz.js';
import { serializeProject, parseProject } from '../src/core/io.js';
import { geraetZeilen } from '../src/core/geometry.js';
import { SPALTEN, GERAETE_SPALTEN, freigabeZeilen, geraeteZeilen, druckZeilen, toCsv, mappe } from '../src/core/exports.js';
import { importiereCsv, importiereMappe } from '../src/core/csvimport.js';
import { schreibeXlsx, leseXlsx } from '../src/core/xlsx.js';
import { STANDARD_POOL } from '../src/core/pool.js';
import { kopiere, leseKopie, fuegeEin } from '../src/core/zwischenablage.js';
import { ladeSeite } from './helfer-ui.js';

function anlage() {
  const a = addDevice(createProject(), { name: 'Büro-PC', hostname: 'pc01.firma.local', dhcp: true });
  const b = addDevice(a.project, { name: 'Server', hostname: 'srv01', ip: '192.0.2.5', maske: 24, dhcp: true });
  return addConnection(b.project, { von: a.id, nach: b.id, port: 443, zweck: 'Web' }).project;
}

test('Hostname: erlaubt und verboten', () => {
  for (const ok of ['', 'srv01', 'srv01.firma.local', 'a', 'PLC_1', '1und1']) assert.deepEqual(normalisiereHostname(` ${ok} `), { hostname: ok });
  for (const nein of ['mein server', '-srv', 'srv-', 'a..b', 'säge', 'x'.repeat(64), `${'abc.'.repeat(70)}d`]) assert.ok(normalisiereHostname(nein).error, nein);
});

test('Anzeige der IP mit DHCP', () => {
  assert.equal(ipMitPraefix({ ip: '', maske: null, dhcp: true }), 'DHCP');
  assert.equal(ipMitPraefix({ ip: '192.0.2.5', maske: 24, dhcp: true }), '192.0.2.5/24 (DHCP)');
  assert.equal(ipMitPraefix({ ip: 'dhcp ?', maske: null, dhcp: true }), 'DHCP');
  assert.equal(ipMitPraefix({ ip: '192.0.2.5', maske: 24, dhcp: false }), '192.0.2.5/24');
  assert.deepEqual(geraetZeilen(anlage().devices[0]), ['Büro-PC', 'pc01.firma.local', 'DHCP']);
});

test('Datei: Hostname und DHCP bleiben; ältere Dateien ohne die Felder gelten als feste IP', () => {
  const p = anlage();
  assert.deepEqual(parseProject(serializeProject(p)).project, p);
  const alt = JSON.parse(serializeProject(p));
  for (const d of alt.devices) { delete d.hostname; delete d.dhcp; for (const a of d.anschluesse) delete a.dhcp; }
  const r = parseProject(JSON.stringify(alt));
  assert.equal(r.warnung, undefined);
  assert.deepEqual(r.project.devices.map((d) => [d.hostname, d.dhcp, d.anschluesse[0].dhcp]), [['', false, false], ['', false, false]]);
});

test('CSV und Excel: hin und zurück; Druck zeigt Hostname neben der IP', async () => {
  const p = anlage();
  assert.deepEqual(druckZeilen(p)[0].slice(1, 7), ['Büro-PC', 'DHCP · pc01.firma.local', '', 'Server', '192.0.2.5/24 (DHCP) · srv01', '']);
  const felder = (x) => x.devices.map((d) => [d.name, d.hostname, d.ip, d.dhcp]).sort();
  const wieder = [importiereCsv(createProject(), toCsv(SPALTEN, freigabeZeilen(p)), STANDARD_POOL), importiereCsv(createProject(), toCsv(GERAETE_SPALTEN, geraeteZeilen(p)), STANDARD_POOL),
    importiereMappe(createProject(), await leseXlsx(schreibeXlsx(mappe(p))), STANDARD_POOL)];
  for (const r of wieder) { assert.deepEqual(r.bericht.fehler, []); assert.deepEqual(felder(r.project), felder(p)); }
});

test('Import: DHCP-Schreibweisen, „DHCP“ in der IP-Spalte, leer lässt Vorhandenes stehen, ungültiger Hostname gemeldet', () => {
  const lies = (p, zeilen) => importiereCsv(p, `Name;IP;DHCP;Hostname\n${zeilen}\n`, STANDARD_POOL);
  let r = lies(createProject(), 'A;;ja;a1\nB;;x;\nC;dhcp;;\nD;192.0.2.1;nein;\nE;;;mein server');
  assert.deepEqual(r.project.devices.map((d) => [d.name, d.ip, d.dhcp]), [['A', '', true], ['B', '', true], ['C', '', true], ['D', '192.0.2.1', false]]);
  assert.deepEqual(r.bericht.fehler.map((f) => f.zeile), [6]);
  r = lies(r.project, 'A;;;\nB;;no;');
  assert.deepEqual(r.project.devices.slice(0, 2).map((d) => [d.hostname, d.dhcp]), [['a1', true], ['', false]]);
});

test('Nur Spalte „Hostname“: Sie ist der Gerätename, auch mit Umlaut', () => {
  const r = importiereCsv(createProject(), 'Hostname;IP\nBüro PC;192.0.2.1\n', STANDARD_POOL);
  assert.deepEqual(r.bericht.fehler, []); assert.deepEqual(r.project.devices.map((d) => [d.name, d.hostname]), [['Büro PC', '']]);
});

test('Einfügen: vergebener Hostname bleibt leer und wird gezählt', () => {
  const p = anlage(); const kopie = () => leseKopie(JSON.stringify(kopiere(p, [p.devices[1].id])));
  const r = fuegeEin(p, kopie());
  assert.equal(r.project.devices.at(-1).hostname, ''); assert.equal(r.bericht.hostnamenGeleert, 1);
  assert.equal(fuegeEin(createProject(), kopie()).project.devices[0].hostname, 'srv01');
});

test('updateDevice: DHCP am ersten Anschluss, Spiegel stimmt', () => {
  const p = anlage(); const q = updateDevice(p, p.devices[0].id, { dhcp: false });
  assert.deepEqual([q.devices[0].dhcp, q.devices[0].anschluesse[0].dhcp], [false, false]);
});

test('Oberfläche: Tabelle und Gerätedialog', async () => {
  const s = await ladeSeite();
  s.klick(s.$('[data-typ="Server"]'));
  const f = (n) => s.$(`.geraete-tabelle tbody [name="${n}"]`);
  s.setze(f('hostname'), 'srv 01'); assert.equal(f('hostname').value, ''); assert.match(s.$('#meldung').textContent, /Hostname/);
  s.setze(f('hostname'), 'srv01');
  f('dhcp').checked = true; f('dhcp').dispatchEvent(new s.w.Event('change', { bubbles: true }));
  assert.match(s.$('#blatt').textContent, /srv01.*DHCP/s);
  s.klick(s.$('.geraete-tabelle [data-aktion="bearbeiten"]'));
  assert.equal(s.$('.dialog [name="hostname"]').value, 'srv01'); assert.equal(s.$('.dialog [name="dhcp"]').checked, true);
  s.$('.dialog [name="dhcp"]').checked = false; s.setze(s.$('.dialog [name="hostname"]'), 'a b');
  s.klick(s.$('.dialog [data-aktion="ok"]')); assert.match(s.$('.dialog .fehler').textContent, /Hostname/);
  s.setze(s.$('.dialog [name="hostname"]'), 'srv02'); s.klick(s.$('.dialog [data-aktion="ok"]'));
  assert.equal(f('hostname').value, 'srv02'); assert.equal(f('dhcp').checked, false);
});
