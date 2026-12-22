import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProject, addDevice, addConnection } from '../src/core/model.js';
import { SPALTEN, DRUCK_SPALTEN, GERAETE_SPALTEN, freigabeZeilen, druckZeilen, geraeteZeilen, toCsv } from '../src/core/exports.js';

function beispiel() {
  let p = createProject({ name: 'Testanlage' });
  const add = (felder) => { const r = addDevice(p, felder); p = r.project; return r.id; };
  const sps = add({ name: 'SPS', ip: '192.0.2.20', zone: 'Produktion', ports: [{ port: 102, protokoll: 'TCP', bezeichnung: 'S7' }, { port: 443, protokoll: 'TCP', bezeichnung: 'Webserver SPS' }] });
  const server = add({ name: 'Server', ip: '192.0.2.10', zone: 'Büro' });
  const genu = add({ name: 'Fernwartungsbox', ip: '192.0.2.5', zone: 'Fernwartung' });
  p = addConnection(p, { von: server, nach: sps, port: 2001, zweck: 'Produktion' }).project;
  p = addConnection(p, { von: genu, nach: sps, port: 443, zweck: 'Fernwartung Web' }).project;
  p = addConnection(p, { von: genu, nach: sps, port: 102, zweck: 'Fernwartung' }).project;
  return p;
}

test('SPALTEN (CSV) und DRUCK_SPALTEN in festgelegter Reihenfolge', () => {
  assert.deepEqual(SPALTEN, ['Nr.', 'Quelle', 'Quell-Typ', 'Quell-Hostname', 'Quell-Anschluss', 'Quell-IP', 'Quell-DHCP', 'Quell-Subnetzmaske', 'Quell-Gateway', 'Quell-Zone',
    'Ziel', 'Ziel-Typ', 'Ziel-Hostname', 'Ziel-Anschluss', 'Ziel-IP', 'Ziel-DHCP', 'Ziel-Subnetzmaske', 'Ziel-Gateway', 'Ziel-Zone', 'Port', 'Protokoll', 'Dienst', 'Verwendung', 'Bemerkung']);
  assert.deepEqual(DRUCK_SPALTEN, ['Nr.', 'Quelle', 'Quell-IP', 'Quell-Zone', 'Ziel', 'Ziel-IP', 'Ziel-Zone', 'Port', 'Protokoll', 'Dienst', 'Verwendung', 'Bemerkung']);
});

test('druckZeilen: eine Zeile je Verbindung, sortiert nach Quelle, Ziel, Port', () => {
  const zeilen = druckZeilen(beispiel());
  assert.deepEqual(zeilen, [
    ['1', 'Fernwartungsbox', '192.0.2.5', 'Fernwartung', 'SPS', '192.0.2.20', 'Produktion', '102', 'TCP', 'S7', 'Fernwartung', ''],
    ['2', 'Fernwartungsbox', '192.0.2.5', 'Fernwartung', 'SPS', '192.0.2.20', 'Produktion', '443', 'TCP', 'Webserver SPS', 'Fernwartung Web', ''],
    ['3', 'Server', '192.0.2.10', 'Büro', 'SPS', '192.0.2.20', 'Produktion', '2001', 'TCP', '', 'Produktion', ''],
  ]);
});

test('Dienst fällt auf PORT_NAMEN zurück, wenn das Ziel den Port nicht kennt', () => {
  let p = createProject();
  const a = addDevice(p, { name: 'A' }); const b = addDevice(a.project, { name: 'B' });
  p = addConnection(b.project, { von: a.id, nach: b.id, port: 3389 }).project;
  assert.equal(freigabeZeilen(p)[0][SPALTEN.indexOf('Dienst')], 'RDP');
});

test('toCsv beginnt mit BOM, trennt mit Semikolon, Zeilenende CRLF', () => {
  const csv = toCsv(['a', 'b'], [['1', 'Ü']]);
  assert.equal(csv, '﻿a;b\r\n1;Ü\r\n');
});

test('toCsv quotet Semikolon, Anführungszeichen und Zeilenumbruch', () => {
  const csv = toCsv(['Name', 'Zweck'], [['Säge "Nord"; Halle', 'Zeile1\nZeile2']]);
  assert.equal(csv, '﻿Name;Zweck\r\n"Säge ""Nord""; Halle";"Zeile1\nZeile2"\r\n');
});

// IPC mit X1 = LAN, X2 = Roboter-Netz; Roboter spricht X2 an (erfundene Werte).
function mitAnschluessen() {
  let p = createProject();
  const ipc = addDevice(p, { name: 'IPC', typ: 'IPC', anschluesse: [
    { name: 'X1', ip: '192.168.241.70', maske: 24, zone: 'LAN', ports: [{ port: 3389, protokoll: 'TCP', bezeichnung: 'RDP' }] },
    { name: 'X2', ip: '192.168.125.2', maske: 24, zone: 'Roboter', ports: [{ port: 502, protokoll: 'TCP', bezeichnung: 'Modbus' }] },
  ] });
  p = ipc.project;
  const robo = addDevice(p, { name: 'Roboter', ip: '192.168.125.1', maske: 24, zone: 'Roboter' });
  p = robo.project;
  const x2 = p.devices.find((d) => d.id === ipc.id).anschluesse[1].id;
  p = addConnection(p, { von: robo.id, nach: ipc.id, nachAnschluss: x2, port: 502 }).project;
  return p;
}

test('Freigabeliste nimmt IP, Maske, Zone und Dienst vom Anschluss', () => {
  const z = freigabeZeilen(mitAnschluessen())[0];
  const w = (k) => z[SPALTEN.indexOf(k)];
  assert.deepEqual([w('Quell-Anschluss'), w('Quell-IP'), w('Ziel'), w('Ziel-Anschluss'), w('Ziel-IP'), w('Ziel-Subnetzmaske'), w('Ziel-Zone'), w('Dienst')],
    ['X1', '192.168.125.1', 'IPC', 'X2', '192.168.125.2', '255.255.255.0', 'Roboter', 'Modbus']);
});

test('Druck: IP-Zelle mit Anschluss nur bei Geräten mit mehreren Anschlüssen', () => {
  const z = druckZeilen(mitAnschluessen())[0];
  assert.equal(z[DRUCK_SPALTEN.indexOf('Quell-IP')], '192.168.125.1/24');
  assert.equal(z[DRUCK_SPALTEN.indexOf('Ziel-IP')], 'X2 192.168.125.2/24');
  assert.equal(z[DRUCK_SPALTEN.indexOf('Ziel-Zone')], 'Roboter');
});

test('Geräteliste: Spalte Anschluss, eine Zeile je Anschluss', () => {
  assert.deepEqual(GERAETE_SPALTEN.slice(0, 6), ['Name', 'Typ', 'Hostname', 'Anschluss', 'IP', 'DHCP']);
  const zeilen = geraeteZeilen(mitAnschluessen()).map((z) => [z[0], z[3], z[4]]);
  assert.deepEqual(zeilen, [['IPC', 'X1', '192.168.241.70'], ['IPC', 'X2', '192.168.125.2'], ['Roboter', 'X1', '192.168.125.1']]);
});

test('Überlange IP wird in CSV und Druck gekürzt und gemeldet', async () => {
  const { zuLangeIps } = await import('../src/core/exports.js');
  const lang = `192.1${' 5900/TCP Verbindungen'.repeat(40)}68.1.X`;
  let p = createProject();
  const a = addDevice(p, { name: 'SPS', ip: '192.0.2.1', maske: 24 });
  const b = addDevice(a.project, { name: 'Profinet', ip: lang, maske: 24 });
  p = addConnection(b.project, { von: a.id, nach: b.id, port: 102 }).project;
  const werte = [freigabeZeilen(p)[0][SPALTEN.indexOf('Ziel-IP')], druckZeilen(p)[0][DRUCK_SPALTEN.indexOf('Ziel-IP')],
    geraeteZeilen(p)[0][GERAETE_SPALTEN.indexOf('IP')]];
  for (const w of werte) { assert.equal(w.length, 45); assert.ok(w.startsWith('192.1 5900') && w.endsWith('…')); }
  assert.equal(freigabeZeilen(p)[0][SPALTEN.indexOf('Quell-IP')], '192.0.2.1');
  assert.deepEqual(zuLangeIps(p), ['Profinet (X1)']);
});

test('Bild für PNG/Druck bringt Stile für Trennlinien und farbige Ports mit', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../src/ui/print.js', import.meta.url), 'utf8').match(/BILD_CSS = `([^`]*)`/)[1];
  assert.match(css, /line\.trenner \{ stroke: #/);
  assert.match(css, /tspan\.port-farbig \{ font-weight/);
});
