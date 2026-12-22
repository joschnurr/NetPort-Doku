import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProject, addDevice, addConnection } from '../src/core/model.js';
import { parseProject, serializeProject } from '../src/core/io.js';
import { STANDARD_POOL, setzeTyp, parsePool, serializePool, ausgangsportsFuerTyp, portVorschlaege, dienstName } from '../src/core/pool.js';
import { geraetZeilen } from '../src/core/geometry.js';
import { freigabeZeilen, SPALTEN } from '../src/core/exports.js';
import { ladeSeite } from './helfer-ui.js';

const HTTPS = { port: 443, protokoll: 'TCP', bezeichnung: 'Cloud-Update' };

test('Gerät mit Ausgangsports: Datei-Rundreise, ungültige fallen weg, Zeile „↗“ am Kasten', () => {
  const a = addDevice(createProject(), { name: 'Panel', ports: [{ port: 5900, protokoll: 'TCP', bezeichnung: 'VNC' }], ausgangsports: [HTTPS, { port: 1194, protokoll: 'UDP', bezeichnung: '' }] });
  assert.deepEqual(parseProject(serializeProject(a.project)).project, a.project);
  assert.deepEqual(geraetZeilen(a.project.devices[0]), ['Panel', '⇢ 5900', '↗ 443, 1194/UDP']);
  const roh = JSON.parse(serializeProject(a.project));
  roh.devices[0].anschluesse[0].ausgangsports.push({ port: 99999, protokoll: 'TCP' }); // seit 0.8 zählt die Anschlussliste
  const r = parseProject(JSON.stringify(roh));
  assert.equal(r.project.devices[0].ausgangsports.length, 2);
  assert.match(r.warnung, /ungültige/);
  delete roh.devices[0].anschluesse[0].ausgangsports;
  assert.deepEqual(parseProject(JSON.stringify(roh)).project.devices[0].ausgangsports, []);
});

test('Pool: Typ mit Ausgangsports prüfen und speichern', () => {
  assert.ok(setzeTyp(STANDARD_POOL, { name: 'X', ports: [], ausgangsports: [{ port: 0 }] }).error);
  const pool = setzeTyp(STANDARD_POOL, { name: 'Panel Cloud', ports: [], ausgangsports: [{ port: '443', protokoll: 'tcp' }] });
  assert.deepEqual(ausgangsportsFuerTyp(parsePool(serializePool(pool)), 'Panel Cloud'), [{ port: 443, protokoll: 'TCP', bezeichnung: 'HTTPS' }]);
  assert.deepEqual(ausgangsportsFuerTyp(STANDARD_POOL, 'Server'), []);
});

test('portVorschlaege: Eingänge des Ziels zuerst, Ausgänge der Quelle ohne Doppelte', () => {
  const quelle = { ausgangsports: [HTTPS, { port: 102, protokoll: 'TCP', bezeichnung: '' }] };
  const ziel = { ports: [{ port: 102, protokoll: 'TCP', bezeichnung: 'S7' }] };
  assert.deepEqual(portVorschlaege(quelle, ziel).map((p) => `${p.port}:${p.herkunft}`), ['102:ziel', '443:quelle']);
  assert.deepEqual(portVorschlaege(undefined, undefined), []);
});

test('Dienst: Bezeichnung am Ziel vor Ausgang der Quelle vor Standardname', () => {
  assert.equal(dienstName([], 443, 'TCP', [HTTPS]), 'Cloud-Update');
  assert.equal(dienstName([{ port: 443, protokoll: 'TCP', bezeichnung: 'Web' }], 443, 'TCP', [HTTPS]), 'Web');
  assert.equal(dienstName([], 443, 'TCP', []), 'HTTPS');
  const a = addDevice(createProject(), { name: 'Panel', ausgangsports: [HTTPS] });
  const b = addDevice(a.project, { name: 'Internet' });
  const p = addConnection(b.project, { von: a.id, nach: b.id, port: 443 }).project;
  assert.equal(freigabeZeilen(p)[0][SPALTEN.indexOf('Dienst')], 'Cloud-Update', 'Spalte Dienst');
});

test('Oberfläche: Ausgangsports im Gerätedialog und als Vorschlag beim Verbinden', async () => {
  const s = await ladeSeite();
  const alle = (sel) => [...s.w.document.querySelectorAll(sel)];
  s.klick(s.$('[data-typ="Bedienpanel"]'));
  s.klick(s.$('[data-typ="Extern/Internet"]'));
  const ids = alle('li[data-device]').map((li) => li.dataset.device);
  s.$('li[data-device]').dispatchEvent(new s.w.MouseEvent('dblclick', { bubbles: true }));
  const dlg = s.$('.dialog');
  s.klick(dlg.querySelector('[data-ports="aus"] [data-aktion="port-plus"]'));
  assert.equal(dlg.querySelectorAll('[data-ports="ein"] .portzeile').length, 1);
  s.setze(dlg.querySelector('[data-ports="aus"] .portzeile [name="port"]'), '443');
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  assert.equal(s.$('.dialog'), null);
  assert.match(s.$('li[data-device] .ports').textContent, /↗ 443\/TCP/);
  assert.ok(alle('#blatt .geraet text').some((t) => t.textContent === '↗ 443'));

  const zeile = s.$('[data-rolle="neue-verbindung"]');
  s.setze(zeile.querySelector('[name="von"]'), ids[0]);
  s.setze(zeile.querySelector('[name="nach"]'), ids[1]);
  const liste = s.w.document.getElementById(zeile.querySelector('[name="port"]').getAttribute('data-liste'));
  assert.deepEqual([...liste.options].map((o) => o.value), ['22', '443'], 'erst Eingänge des Ziels, dann Ausgang der Quelle');

  s.klick(s.$('[data-reiter="geraete"]'));
  assert.equal(s.$('#tab-geraete tr[data-device] .ports.aus').textContent, '443');
});
