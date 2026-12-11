import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProject, addDevice, addConnection } from '../src/core/model.js';
import { SPALTEN, DRUCK_SPALTEN, freigabeZeilen, druckZeilen, toCsv } from '../src/core/exports.js';

function beispiel() {
  let p = createProject({ name: 'Testanlage' });
  const add = (felder) => { const r = addDevice(p, felder); p = r.project; return r.id; };
  const sps = add({ name: 'SPS', ip: '192.0.2.20', zone: 'Produktion', ports: [{ port: 102, protokoll: 'TCP', bezeichnung: 'S7' }, { port: 443, protokoll: 'TCP', bezeichnung: 'Webserver SPS' }] });
  const server = add({ name: 'Server', ip: '192.0.2.10', zone: 'Büro' });
  const genu = add({ name: 'Genubox', ip: '192.0.2.5', zone: 'Fernwartung' });
  p = addConnection(p, { von: server, nach: sps, port: 2001, zweck: 'Produktion' }).project;
  p = addConnection(p, { von: genu, nach: sps, port: 443, zweck: 'Fernwartung Web' }).project;
  p = addConnection(p, { von: genu, nach: sps, port: 102, zweck: 'Fernwartung' }).project;
  return p;
}

test('SPALTEN (CSV) und DRUCK_SPALTEN in festgelegter Reihenfolge', () => {
  assert.deepEqual(SPALTEN, ['Nr.', 'Quelle', 'Quell-Typ', 'Quell-IP', 'Quell-Subnetzmaske', 'Quell-Gateway', 'Quell-Zone',
    'Ziel', 'Ziel-Typ', 'Ziel-IP', 'Ziel-Subnetzmaske', 'Ziel-Gateway', 'Ziel-Zone', 'Port', 'Protokoll', 'Dienst', 'Verwendung', 'Bemerkung']);
  assert.deepEqual(DRUCK_SPALTEN, ['Nr.', 'Quelle', 'Quell-IP', 'Quell-Zone', 'Ziel', 'Ziel-IP', 'Ziel-Zone', 'Port', 'Protokoll', 'Dienst', 'Verwendung', 'Bemerkung']);
});

test('druckZeilen: eine Zeile je Verbindung, sortiert nach Quelle, Ziel, Port', () => {
  const zeilen = druckZeilen(beispiel());
  assert.deepEqual(zeilen, [
    ['1', 'Genubox', '192.0.2.5', 'Fernwartung', 'SPS', '192.0.2.20', 'Produktion', '102', 'TCP', 'S7', 'Fernwartung', ''],
    ['2', 'Genubox', '192.0.2.5', 'Fernwartung', 'SPS', '192.0.2.20', 'Produktion', '443', 'TCP', 'Webserver SPS', 'Fernwartung Web', ''],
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
