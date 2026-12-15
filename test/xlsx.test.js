import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { schreibeXlsx, leseXlsx, istXlsx, FEHLER_XLSX } from '../src/core/xlsx.js';
import { importiereMappe, importiereCsv, FEHLER_IMPORT } from '../src/core/csvimport.js';
import { mappe, mappeVorlage, freigabeZeilen, geraeteZeilen } from '../src/core/exports.js';
import { createProject, addDevice, addConnection } from '../src/core/model.js';
import { STANDARD_POOL } from '../src/core/pool.js';

function anlage() {
  const a = addDevice(createProject(), { name: 'IPC', typ: 'IPC', anschluesse: [
    { name: 'X1', ip: '192.168.241.70', maske: 24, zone: 'LAN', ports: [{ port: 3389, protokoll: 'TCP', bezeichnung: 'RDP' }] },
    { name: 'X2', ip: '192.168.125.2', maske: 24, zone: 'Roboter', ports: [{ port: 502, protokoll: 'TCP', bezeichnung: 'Modbus' }] }] });
  const b = addDevice(a.project, { name: 'Säge <1> & "Co"', typ: 'SPS', ip: '192.168.125.1', maske: 24, ports: [{ port: 161, protokoll: 'UDP', bezeichnung: 'SNMP' }] });
  const x2 = b.project.devices[0].anschluesse[1].id;
  return addConnection(b.project, { von: b.id, nach: a.id, nachAnschluss: x2, port: 502, zweck: '=1+1', bemerkung: 'Zeile 1\nZeile 2 _x' }).project;
}

test('Excel-Mappe: schreiben, lesen, importieren ergibt dieselben Listen', async () => {
  const p = anlage();
  const bytes = schreibeXlsx(mappe(p));
  assert.ok(istXlsx(bytes));
  const blaetter = await leseXlsx(bytes);
  assert.deepEqual(blaetter.map((b) => b.name), ['Regel-Freigaben', 'Geräteliste']);
  assert.equal(blaetter[0].zeilen[1].felder[18], '=1+1');
  const r = importiereMappe(createProject(), blaetter, STANDARD_POOL);
  assert.deepEqual(r.bericht, { art: 'beide', geraeteNeu: 2, geraeteGeaendert: 0, verbindungenNeu: 1, doppelt: 0, fehler: [] });
  assert.deepEqual(freigabeZeilen(r.project), freigabeZeilen(p));
  assert.deepEqual(geraeteZeilen(r.project), geraeteZeilen(p));
});

test('Vorlage: zwei Blätter mit Spaltenköpfen, leer importierbar', async () => {
  const r = importiereMappe(createProject(), await leseXlsx(schreibeXlsx(mappeVorlage())), STANDARD_POOL);
  assert.equal(r.bericht.art, 'beide');
  assert.equal(r.project.devices.length, 0);
});

// Von openpyxl geschrieben (komprimiert, gemeinsame Texte, Zahlen, Lücken, fremdes Blatt) – erfundene Werte.
test('Fremde Excel-Datei: komprimiert, Zahlen als Port, leere Zeilen; Fehler nennen Blatt und Excel-Zeile', async () => {
  const blaetter = await leseXlsx(new Uint8Array(readFileSync(new URL('./daten/fremd.xlsx', import.meta.url))));
  const r = importiereMappe(createProject(), blaetter, STANDARD_POOL);
  assert.equal(r.bericht.verbindungenNeu, 3);
  assert.deepEqual(r.project.connections.map((c) => c.port), [5900, 102, 443]);
  assert.deepEqual(r.project.devices.map((d) => [d.name, d.ip, d.maske]).sort(), [['Büro-PC', '192.0.2.5', 24], ['Säge & Co', '192.0.2.9', null]]);
  assert.deepEqual(r.bericht.fehler.map((f) => [f.blatt, f.zeile]), [['Geräte', 4], ['Freigaben', 5]]);
});

test('Beschädigte Datei, ZIP ohne Mappe und Mappe ohne passende Spalten', async () => {
  await assert.rejects(leseXlsx(Uint8Array.from([0x50, 0x4b, 3, 4, 1, 2, 3])), { message: FEHLER_XLSX.KEINE });
  const gut = schreibeXlsx([{ name: 'A', kopf: ['Foo'], zeilen: [['1']] }]);
  await assert.rejects(leseXlsx(gut.slice(0, -30)), { message: FEHLER_XLSX.KEINE });
  assert.equal(importiereMappe(createProject(), await leseXlsx(gut), STANDARD_POOL).error, FEHLER_IMPORT.SPALTEN);
  assert.equal(importiereMappe(createProject(), [{ name: 'A', zeilen: [] }], STANDARD_POOL).error, FEHLER_IMPORT.LEER);
});

test('Import lehnt überlange und im Export gekürzte IPs ab, übrige Zeilen bleiben', () => {
  const r = importiereCsv(createProject(), `Name;IP\nA;${'x'.repeat(46)}\nB;192.15900/TCP…\nC;192.0.2.1\n`, STANDARD_POOL);
  assert.deepEqual(r.bericht.fehler, [{ zeile: 2, text: FEHLER_IMPORT.IP }, { zeile: 3, text: FEHLER_IMPORT.IP }]);
  assert.deepEqual(r.project.devices.map((d) => d.name), ['C']);
});
