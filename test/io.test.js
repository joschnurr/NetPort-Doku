import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProject, addDevice, addConnection } from '../src/core/model.js';
import { serializeProject, parseProject, dateiname } from '../src/core/io.js';

function beispiel() {
  let p = createProject({ name: 'Säge Halle 2', kunde: 'Muster GmbH', bearbeiter: 'J. S.', datum: '2026-12-08' });
  const a = addDevice(p, { name: 'Server', typ: 'Server', ip: '192.0.2.10', ports: [{ port: 3389, protokoll: 'TCP', bezeichnung: 'RDP' }] });
  const b = addDevice(a.project, { name: 'SPS', typ: 'SPS', ip: '192.0.2.20', ports: [{ port: 102, protokoll: 'TCP', bezeichnung: 'S7' }] });
  p = addConnection(b.project, { von: a.id, nach: b.id, port: 2001, zweck: 'Produktion' }).project;
  return { p, a: a.id, b: b.id };
}

test('Rundreise serialize → parse ergibt dasselbe Projekt', () => {
  const { p } = beispiel();
  const r = parseProject(serializeProject(p));
  assert.deepEqual(r.project, p);
  assert.equal(r.warnung, undefined);
});

test('kaputtes JSON → Fehler', () => {
  assert.match(parseProject('{kaputt').error, /keine gültige/);
});

test('AutoRules-Datei als Projekt → Hinweis auf Gerätepool', () => {
  assert.match(parseProject('﻿[{"Name":"SPS","Pattern":"s7","Ports":[102]}]').error, /Gerätepool/);
  assert.match(parseProject('{"formatVersion":1,"typen":[]}').error, /Gerätepool/);
});

test('neuere formatVersion → Fehler', () => {
  assert.match(parseProject('{"formatVersion":2,"devices":[],"connections":[]}').error, /neueren Version/);
});

test('fehlende Pflichtfelder → Fehler', () => {
  assert.match(parseProject('{"formatVersion":1}').error, /keine gültige/);
  assert.match(parseProject('{"formatVersion":1,"devices":[{"name":"x"}],"connections":[]}').error, /keine gültige/);
});

test('Verbindung auf fehlendes Gerät wird verworfen und gemeldet', () => {
  const { p } = beispiel();
  const daten = JSON.parse(serializeProject(p));
  daten.connections.push({ id: 'c-x', von: 'd-weg', nach: p.devices[0].id, port: 102, protokoll: 'TCP', zweck: '', bemerkung: '' });
  const r = parseProject(JSON.stringify(daten));
  assert.equal(r.project.connections.length, 1);
  assert.match(r.warnung, /1 Verbindung/);
});

test('Ports werden normalisiert, ungültige verworfen', () => {
  const { p } = beispiel();
  const daten = JSON.parse(serializeProject(p));
  daten.connections[0].port = '2001';
  daten.devices[1].anschluesse[0].ports.push({ port: 'abc', protokoll: 'TCP', bezeichnung: '' }); // seit 0.8 zählt die Anschlussliste
  const r = parseProject(JSON.stringify(daten));
  assert.equal(r.project.connections[0].port, 2001);
  assert.equal(r.project.devices[1].ports.length, 1);
  assert.match(r.warnung, /Port/);
});

test('dateiname ersetzt verbotene Zeichen', () => {
  assert.equal(dateiname(createProject({ name: 'Säge: Halle 2' })), 'Säge_ Halle 2.netport.json');
  assert.equal(dateiname(createProject({ name: '' })), 'Anlage.netport.json');
  assert.equal(dateiname(createProject({ name: 'a/b\\c*?"<>|' })), 'a_b_c______.netport.json');
});
