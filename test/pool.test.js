import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PORT_NAMEN, STANDARD_POOL, importAutoRules, parsePool, serializePool, portsFuerTyp, setzeTyp, entferneTyp,
} from '../src/core/pool.js';

// Erfundene Mini-Datei im Aufbau der PortCheck-AutoRules (mit BOM, wie PowerShell sie schreibt).
const AUTORULES = '﻿' + JSON.stringify([
  { Name: 'Testpanel', Pattern: 'TP;Panel', Ports: [102, 5900] },
  { Name: 'OPC-Gerät', Pattern: 'opc', Ports: [4840] },
]);

test('STANDARD_POOL hat 9 allgemeine Typen ohne Hersteller- oder Kundennamen', () => {
  assert.deepEqual(STANDARD_POOL.typen.map((t) => t.name), [
    'Server', 'SPS', 'SPS mit Webserver', 'Router', 'Bedienpanel', 'Webcam', 'Datenbank', 'PC / Bediener', 'Extern/Internet',
  ]);
  assert.deepEqual(portsFuerTyp(STANDARD_POOL, 'Extern/Internet').map((p) => p.port), [22]);
  assert.ok(STANDARD_POOL.typen.every((t) => !t.ausgangsports.length));
});

test('Server hat 3389/TCP RDP und 445 SMB', () => {
  assert.deepEqual(portsFuerTyp(STANDARD_POOL, 'Server')[0], { port: 3389, protokoll: 'TCP', bezeichnung: 'RDP' });
  assert.deepEqual(portsFuerTyp(STANDARD_POOL, 'Server').map((p) => p.port), [3389, 445]);
  assert.equal(PORT_NAMEN[5900], 'VNC');
  assert.deepEqual(portsFuerTyp(STANDARD_POOL, 'SPS mit Webserver').map((p) => p.bezeichnung), ['S7', 'HTTPS']);
});

test('portsFuerTyp liefert eine Kopie und [] für Unbekanntes', () => {
  const ports = portsFuerTyp(STANDARD_POOL, 'SPS');
  ports[0].port = 1;
  assert.equal(portsFuerTyp(STANDARD_POOL, 'SPS')[0].port, 102);
  assert.deepEqual(portsFuerTyp(STANDARD_POOL, 'gibtsnicht'), []);
});

test('importAutoRules liest PortCheck-Datei mit BOM', () => {
  const pool = importAutoRules(AUTORULES);
  assert.equal(pool.formatVersion, 1);
  assert.deepEqual(pool.typen, [
    { name: 'Testpanel', symbol: 'panel', ports: [{ port: 102, protokoll: 'TCP', bezeichnung: 'S7' }, { port: 5900, protokoll: 'TCP', bezeichnung: 'VNC' }], ausgangsports: [] },
    { name: 'OPC-Gerät', symbol: 'sonstiges', ports: [{ port: 4840, protokoll: 'TCP', bezeichnung: '' }], ausgangsports: [] },
  ]);
});

test('importAutoRules wirft bei falschem Aufbau', () => {
  assert.throws(() => importAutoRules('{"a":1}'), /AutoRules/);
  assert.throws(() => importAutoRules('[{"Name":"X","Ports":"102"}]'), /AutoRules/);
  assert.throws(() => importAutoRules('kein json'), /JSON/);
});

test('parsePool erkennt beide Formate', () => {
  assert.equal(parsePool(AUTORULES).typen[0].name, 'Testpanel');
  assert.deepEqual(parsePool(serializePool(STANDARD_POOL)), STANDARD_POOL);
});

test('parsePool wirft bei Projektdatei', () => {
  assert.throws(() => parsePool('{"devices":[]}'), /Gerätepool/);
});

test('setzeTyp legt Testpanel mit 5900 VNC und 102 S7 an', () => {
  const pool = setzeTyp(STANDARD_POOL, { name: 'Testpanel', ports: [{ port: '5900', bezeichnung: 'VNC' }, { port: 102, protokoll: 'tcp', bezeichnung: 'S7' }] });
  assert.equal(pool.typen.length, 10);
  assert.deepEqual(portsFuerTyp(pool, 'Testpanel'), [
    { port: 5900, protokoll: 'TCP', bezeichnung: 'VNC' }, { port: 102, protokoll: 'TCP', bezeichnung: 'S7' },
  ]);
  assert.equal(STANDARD_POOL.typen.length, 9);
});

test('setzeTyp ändert und benennt um', () => {
  const pool = setzeTyp(STANDARD_POOL, { name: 'Windows-Server', ports: [{ port: 3389 }, { port: 22 }] }, 'Server');
  assert.deepEqual(portsFuerTyp(pool, 'Server'), []);
  assert.deepEqual(portsFuerTyp(pool, 'Windows-Server').map((p) => p.port), [3389, 22]);
  assert.equal(pool.typen.length, 9);
});

test('setzeTyp lehnt doppelten Namen, leeren Namen und Port 0 ab', () => {
  assert.ok(setzeTyp(STANDARD_POOL, { name: 'Server', ports: [] }).error);
  assert.ok(setzeTyp(STANDARD_POOL, { name: '  ', ports: [] }).error);
  assert.ok(setzeTyp(STANDARD_POOL, { name: 'Neu', ports: [{ port: 0 }] }).error);
  assert.ok(setzeTyp(STANDARD_POOL, { name: 'Neu', ports: [{ port: 102, protokoll: 'ICMP' }] }).error);
});

test('entferneTyp', () => {
  const pool = entferneTyp(STANDARD_POOL, 'Webcam');
  assert.equal(pool.typen.length, 8);
  assert.ok(!pool.typen.some((t) => t.name === 'Webcam'));
});

test('normalisierePorts: Text-Ports, Kleinbuchstaben, leere Bezeichnung → Standardname', async () => {
  const { normalisierePorts } = await import('../src/core/pool.js');
  assert.deepEqual(normalisierePorts([{ port: '443', protokoll: 'tcp', bezeichnung: '' }, { port: 4840, protokoll: 'TCP' }]),
    { ports: [{ port: 443, protokoll: 'TCP', bezeichnung: 'HTTPS' }, { port: 4840, protokoll: 'TCP', bezeichnung: '' }] });
  assert.match(normalisierePorts([{ port: '0' }]).error, /Ungültiger Port „0“/);
  assert.match(normalisierePorts([{ port: 22, protokoll: 'ICMP' }]).error, /Ungültiges Protokoll/);
});

test('dienstName: Bezeichnung am Zielport, sonst bekannter Name, sonst leer', async () => {
  const { dienstName } = await import('../src/core/pool.js');
  const ports = [{ port: 2001, protokoll: 'TCP', bezeichnung: 'Produktion' }];
  assert.equal(dienstName(ports, 2001, 'TCP'), 'Produktion');
  assert.equal(dienstName(ports, 2001, 'UDP'), '');
  assert.equal(dienstName(ports, 443, 'TCP'), 'HTTPS');
});
