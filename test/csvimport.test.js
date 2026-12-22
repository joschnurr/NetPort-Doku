import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leseCsv, importiereCsv, portsAusText, FEHLER_IMPORT } from '../src/core/csvimport.js';
import { SPALTEN, GERAETE_SPALTEN, freigabeZeilen, geraeteZeilen, toCsv } from '../src/core/exports.js';
import { createProject, addDevice, addConnection } from '../src/core/model.js';
import { STANDARD_POOL } from '../src/core/pool.js';

const csv = (zeilen, t = ';') => zeilen.map((z) => z.join(t)).join('\r\n');

function anlage() {
  let p = createProject();
  const a = addDevice(p, { name: 'Server', typ: 'Server', ip: '192.168.1.10', maske: 24, gateway: '192.168.1.1', zone: 'Büro', ports: [{ port: 3389, protokoll: 'TCP', bezeichnung: 'RDP' }], symbol: 'server' });
  const b = addDevice(a.project, { name: 'SPS 1', typ: 'SPS', ip: '192.168.10.20', maske: 24, zone: 'Anlage', ports: [{ port: 102, protokoll: 'TCP', bezeichnung: 'S7' }], ausgangsports: [{ port: 443, protokoll: 'TCP', bezeichnung: 'Cloud' }], symbol: 'sps' });
  const c = addDevice(b.project, { name: 'Drucker', typ: 'Drucker', ip: '192.168.1.50', zone: 'Büro' });
  p = c.project;
  p = addConnection(p, { von: a.id, nach: b.id, port: 102, zweck: 'Wartung; Fern', bemerkung: 'nur "tagsüber"' }).project;
  p = addConnection(p, { von: b.id, nach: a.id, port: 3389, protokoll: 'TCP', zweck: 'Support' }).project;
  return p;
}

test('Export Regel-Freigabeliste: Typ, Subnetzmaske und Gateway je Seite', () => {
  assert.deepEqual(SPALTEN.slice(1, 10), ['Quelle', 'Quell-Typ', 'Quell-Hostname', 'Quell-Anschluss', 'Quell-IP', 'Quell-DHCP', 'Quell-Subnetzmaske', 'Quell-Gateway', 'Quell-Zone']);
  const z = freigabeZeilen(anlage());
  assert.deepEqual(z[0].slice(1, 19), ['Server', 'Server', '', 'X1', '192.168.1.10', '', '255.255.255.0', '192.168.1.1', 'Büro', 'SPS 1', 'SPS', '', 'X1', '192.168.10.20', '', '255.255.255.0', '', 'Anlage']);
  assert.deepEqual(z[0].slice(19), ['102', 'TCP', 'S7', 'Wartung; Fern', 'nur "tagsüber"']);
});

test('Export Geräteliste: alle Geräte, auch ohne Verbindung, Ports als Text', () => {
  const z = geraeteZeilen(anlage());
  assert.deepEqual(z.map((r) => r[0]), ['Drucker', 'Server', 'SPS 1']);
  assert.deepEqual(z[2], ['SPS 1', 'SPS', '', 'X1', '192.168.10.20', '', '255.255.255.0', '', 'Anlage', '102 S7', '443 Cloud', '']);
  assert.equal(GERAETE_SPALTEN.length, z[0].length);
});

test('CSV lesen: Trennzeichen ; , Tab, Anführungszeichen, Zeilenumbruch im Feld, BOM, Zeilennummern', () => {
  assert.deepEqual(leseCsv('﻿a;b\r\n1;"x;""y"""\r\n').map((z) => z.felder), [['a', 'b'], ['1', 'x;"y"']]);
  assert.deepEqual(leseCsv('a,b\n1,2').map((z) => z.felder), [['a', 'b'], ['1', '2']]);
  assert.deepEqual(leseCsv('a\tb\n1\t2').map((z) => z.felder), [['a', 'b'], ['1', '2']]);
  const z = leseCsv('a;b\n"Zeile1\nZeile2";2\n\n3;4\n');
  assert.deepEqual(z.map((r) => [r.nr, r.felder]), [[1, ['a', 'b']], [2, ['Zeile1\nZeile2', '2']], [5, ['3', '4']]]);
});

test('Ports aus Text: Protokoll, Bezeichnung, Standardnamen, Fehler', () => {
  assert.deepEqual(portsAusText('102 S7, 161/UDP SNMP, 443').ports, [
    { port: 102, protokoll: 'TCP', bezeichnung: 'S7' }, { port: 161, protokoll: 'UDP', bezeichnung: 'SNMP' }, { port: 443, protokoll: 'TCP', bezeichnung: 'HTTPS' }]);
  assert.deepEqual(portsAusText('8080 HMI, Web, 9000').ports.map((p) => p.bezeichnung), ['HMI, Web', '']);
  assert.match(portsAusText('70000').error, /Ungültiger Port/);
});

test('Rundreise: Export der Regel-Freigabeliste → Import in leeres Projekt ergibt dieselben Verbindungen', () => {
  const quelle = anlage();
  const text = toCsv(SPALTEN, freigabeZeilen(quelle));
  const r = importiereCsv(createProject(), text, STANDARD_POOL);
  assert.equal(r.bericht.art, 'freigabe');
  assert.deepEqual([r.bericht.geraeteNeu, r.bericht.verbindungenNeu, r.bericht.fehler], [2, 2, []]);
  assert.deepEqual(freigabeZeilen(r.project), freigabeZeilen(quelle));
  const sps = r.project.devices.find((d) => d.name === 'SPS 1');
  assert.deepEqual([sps.maske, sps.gateway, sps.zone, sps.symbol], [24, '', 'Anlage', 'sps']);
  // zweiter Import: alles schon da
  const nochmal = importiereCsv(r.project, text, STANDARD_POOL);
  assert.deepEqual([nochmal.bericht.geraeteNeu, nochmal.bericht.geraeteGeaendert, nochmal.bericht.verbindungenNeu, nochmal.bericht.doppelt], [0, 0, 0, 2]);
});

test('Rundreise: Geräteliste exportieren und importieren – auch Geräte ohne Verbindung', () => {
  const quelle = anlage();
  const r = importiereCsv(createProject(), toCsv(GERAETE_SPALTEN, geraeteZeilen(quelle)), STANDARD_POOL);
  assert.equal(r.bericht.art, 'geraete');
  assert.equal(r.bericht.geraeteNeu, 3);
  assert.deepEqual(geraeteZeilen(r.project), geraeteZeilen(quelle));
});

test('Import Freigabeliste (Excel-Variante): andere Spaltennamen, mehrere Ports, Typ aus dem Pool, Fehlerzeilen', () => {
  const text = csv([
    ['Source', 'Source IP', 'Destination', 'Ziel IP', 'Netzmaske Ziel', 'Port', 'Protocol', 'Service', 'Zweck', 'Kommentar'],
    ['Fernwartung', '10.0.0.5', 'Panel Halle', '192.168.10.30', '', '"102, 5900"', 'tcp', '', 'Support', 'VPN'],
    ['Fernwartung', '', 'Panel', '192.168.10.40', '', '8443', 'TCP', 'Web-HMI', 'Support', ''],
    ['Fernwartung', '', 'Panel', '', '', 'abc', 'TCP', '', '', ''],
    ['', '', 'Panel', '', '', '80', 'TCP', '', '', ''],
    ['Fernwartung', '', 'Panel', '', '', '22', 'ICMP', '', '', ''],
  ], ',');
  const r = importiereCsv(createProject(), text, STANDARD_POOL);
  assert.equal(r.bericht.art, 'freigabe');
  assert.equal(r.bericht.verbindungenNeu, 3);
  assert.deepEqual(r.bericht.fehler.map((f) => f.zeile), [4, 5, 6]);
  assert.match(r.bericht.fehler[0].text, /Ungültiger Port/);
  assert.match(r.bericht.fehler[1].text, /fehlt/);
  assert.match(r.bericht.fehler[2].text, /Protokoll/);
  const tc = r.project.devices.find((d) => d.name === 'Panel Halle');
  assert.deepEqual(tc.ports.map((p) => p.port), [102, 5900], 'Ports aus der Verbindung (Name ist kein Pool-Typ)');
  const panel = r.project.devices.find((d) => d.name === 'Panel');
  assert.deepEqual(panel.ports, [{ port: 8443, protokoll: 'TCP', bezeichnung: 'Web-HMI' }], 'Dienst wird Portbezeichnung am Ziel');
});

test('Import in bestehende Anlage: Zuordnung über den Namen (Groß/Klein egal), nicht leere Werte gewinnen', () => {
  const p = anlage();
  const text = csv([['Name', 'IP', 'Subnetzmaske', 'Gateway', 'Zone'], ['sps 1', '192.168.10.21', '/16', '', ''], ['Neu', '', '', '', 'Büro']]);
  const r = importiereCsv(p, text, STANDARD_POOL);
  assert.deepEqual([r.bericht.geraeteNeu, r.bericht.geraeteGeaendert], [1, 1]);
  const sps = r.project.devices.find((d) => d.name === 'SPS 1');
  assert.deepEqual([sps.ip, sps.maske, sps.zone], ['192.168.10.21', 16, 'Anlage'], 'leere Zone überschreibt nicht');
  const neu = r.project.devices.find((d) => d.name === 'Neu');
  assert.ok(neu.y > Math.max(...p.devices.map((d) => d.y)), 'neue Geräte unter den vorhandenen');
  assert.equal(r.project.connections.length, p.connections.length);
});

test('Import: ungültige Maske/Gateway als Fehlerzeile, unbekannte Spalten → verständliche Meldung, leere Datei', () => {
  const r = importiereCsv(createProject(), csv([['Name', 'Subnetzmaske', 'Gateway'], ['A', '255.0.255.0', ''], ['B', '', '1.2.3'], ['C', '24', '10.0.0.1']]), STANDARD_POOL);
  assert.deepEqual(r.bericht.fehler.map((f) => f.zeile), [2, 3]);
  assert.equal(r.bericht.geraeteNeu, 1);
  assert.equal(importiereCsv(createProject(), 'x;y\n1;2', STANDARD_POOL).error, FEHLER_IMPORT.SPALTEN);
  assert.equal(importiereCsv(createProject(), '\n\n', STANDARD_POOL).error, FEHLER_IMPORT.LEER);
});

// ---- Anschlüsse (0.8) ----
const anschluesseVonName = (p, name) => p.devices.find((d) => d.name === name).anschluesse.map((a) => [a.name, a.ip]);

test('Geräteliste: Zeilen mit gleichem Namen und Spalte Anschluss → ein Gerät mit mehreren Anschlüssen', () => {
  const csv = 'Name;Typ;Anschluss;IP;Subnetzmaske;Eingangsports\nIPC;IPC;X1;192.168.241.70;24;3389\nIPC;IPC;X2;192.168.125.2;24;502\nRoboter;;;192.168.125.1;24;\n';
  const r = importiereCsv(createProject(), csv, STANDARD_POOL);
  assert.equal(r.project.devices.length, 2);
  assert.deepEqual(anschluesseVonName(r.project, 'IPC'), [['X1', '192.168.241.70'], ['X2', '192.168.125.2']]);
  assert.deepEqual(r.project.devices.find((d) => d.name === 'IPC').anschluesse[1].ports.map((p) => p.port), [502]);
  assert.deepEqual(anschluesseVonName(r.project, 'Roboter'), [['X1', '192.168.125.1']]);
});

test('Geräteliste-Export mit Anschlüssen lässt sich wieder einlesen', () => {
  const csv = 'Name;Typ;Anschluss;IP\nIPC;;X1;10.0.0.1\nIPC;;X2;10.1.0.1\n';
  const p = importiereCsv(createProject(), csv, STANDARD_POOL).project;
  const zurueck = importiereCsv(createProject(), toCsv(GERAETE_SPALTEN, geraeteZeilen(p)), STANDARD_POOL).project;
  assert.deepEqual(anschluesseVonName(zurueck, 'IPC'), [['X1', '10.0.0.1'], ['X2', '10.1.0.1']]);
});

test('Freigabeliste: Ziel-Anschluss über Spalte, sonst über IP, sonst X1; fehlender Anschluss wird angelegt', () => {
  let p = importiereCsv(createProject(), 'Name;Anschluss;IP\nIPC;X1;192.168.241.70\nIPC;X2;192.168.125.2\n', STANDARD_POOL).project;
  const csv = ['Quelle;Quell-IP;Ziel;Ziel-Anschluss;Ziel-IP;Port',
    'Roboter;192.168.125.1;IPC;X2;;502', // über die Spalte
    'Büro-PC;192.168.241.9;IPC;;192.168.241.70;3389', // über die IP
    'Panel;;IPC;;;5900', // nichts → X1
    'Profinet-IO;;IPC;X3;192.168.1.1;34964', // X3 fehlt → wird angelegt
  ].join('\n');
  const r = importiereCsv(p, csv, STANDARD_POOL);
  p = r.project;
  const ipc = p.devices.find((d) => d.name === 'IPC');
  const name = (id) => ipc.anschluesse.find((a) => a.id === id).name;
  const ziel = (port) => name(p.connections.find((c) => c.port === port).nachAnschluss);
  assert.deepEqual([ziel(502), ziel(3389), ziel(5900), ziel(34964)], ['X2', 'X1', 'X1', 'X3']);
  assert.equal(ipc.anschluesse.find((a) => a.name === 'X3').ip, '192.168.1.1');
  assert.ok(ipc.anschluesse.find((a) => a.name === 'X2').ports.some((x) => x.port === 502), 'Port am Ziel-Anschluss hinterlegt');
  assert.deepEqual(r.bericht.fehler, []);
});

test('Freigabeliste-Export mit Anschlüssen → Import ergibt dieselben Anschlüsse an den Verbindungen', () => {
  let p = importiereCsv(createProject(), 'Name;Anschluss;IP\nIPC;X1;10.0.0.1\nIPC;X2;10.1.0.1\n', STANDARD_POOL).project;
  p = importiereCsv(p, 'Quelle;Ziel;Ziel-Anschluss;Port\nRoboter;IPC;X2;502\n', STANDARD_POOL).project;
  const neu = importiereCsv(createProject(), toCsv(SPALTEN, freigabeZeilen(p)), STANDARD_POOL).project;
  const ipc = neu.devices.find((d) => d.name === 'IPC');
  assert.equal(ipc.anschluesse.find((a) => a.id === neu.connections[0].nachAnschluss).name, 'X2');
  assert.equal(ipc.anschluesse.find((a) => a.name === 'X2').ip, '10.1.0.1');
});
