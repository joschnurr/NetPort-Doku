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

test('STANDARD_POOL hat 14 Typen', () => {
  assert.equal(STANDARD_POOL.typen.length, 14);
  assert.deepEqual(STANDARD_POOL.typen.map((t) => t.name), [
    'EasyControl', 'Genubox', 'Grossenbacher', 'pnoz', 'Pro / Exp Control', 'Server', 'SPS', 'SPS-Tia',
    'TechnoControl', 'Terminal', 'WallIE', 'Webcam', 'Router', 'Extern/Internet',
  ]);
  assert.deepEqual(portsFuerTyp(STANDARD_POOL, 'Extern/Internet'), []);
});

test('Server hat 3389/TCP RDP', () => {
  assert.deepEqual(portsFuerTyp(STANDARD_POOL, 'Server'), [{ port: 3389, protokoll: 'TCP', bezeichnung: 'RDP' }]);
  assert.equal(PORT_NAMEN[5900], 'VNC');
  assert.deepEqual(portsFuerTyp(STANDARD_POOL, 'TechnoControl').map((p) => p.bezeichnung), ['S7', 'pcAnywhere', 'VNC']);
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
    { name: 'Testpanel', ports: [{ port: 102, protokoll: 'TCP', bezeichnung: 'S7' }, { port: 5900, protokoll: 'TCP', bezeichnung: 'VNC' }] },
    { name: 'OPC-Gerät', ports: [{ port: 4840, protokoll: 'TCP', bezeichnung: '' }] },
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

test('setzeTyp legt ProControl mit 5900 VNC und 102 S7 an', () => {
  const pool = setzeTyp(STANDARD_POOL, { name: 'ProControl', ports: [{ port: '5900', bezeichnung: 'VNC' }, { port: 102, protokoll: 'tcp', bezeichnung: 'S7' }] });
  assert.equal(pool.typen.length, 15);
  assert.deepEqual(portsFuerTyp(pool, 'ProControl'), [
    { port: 5900, protokoll: 'TCP', bezeichnung: 'VNC' }, { port: 102, protokoll: 'TCP', bezeichnung: 'S7' },
  ]);
  assert.equal(STANDARD_POOL.typen.length, 14);
});

test('setzeTyp ändert und benennt um', () => {
  const pool = setzeTyp(STANDARD_POOL, { name: 'Windows-Server', ports: [{ port: 3389 }, { port: 22 }] }, 'Server');
  assert.deepEqual(portsFuerTyp(pool, 'Server'), []);
  assert.deepEqual(portsFuerTyp(pool, 'Windows-Server').map((p) => p.port), [3389, 22]);
  assert.equal(pool.typen.length, 14);
});

test('setzeTyp lehnt doppelten Namen, leeren Namen und Port 0 ab', () => {
  assert.ok(setzeTyp(STANDARD_POOL, { name: 'Server', ports: [] }).error);
  assert.ok(setzeTyp(STANDARD_POOL, { name: '  ', ports: [] }).error);
  assert.ok(setzeTyp(STANDARD_POOL, { name: 'Neu', ports: [{ port: 0 }] }).error);
  assert.ok(setzeTyp(STANDARD_POOL, { name: 'Neu', ports: [{ port: 102, protokoll: 'ICMP' }] }).error);
});

test('entferneTyp', () => {
  const pool = entferneTyp(STANDARD_POOL, 'Webcam');
  assert.equal(pool.typen.length, 13);
  assert.ok(!pool.typen.some((t) => t.name === 'Webcam'));
});
