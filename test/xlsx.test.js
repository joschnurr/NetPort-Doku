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
  assert.equal(blaetter[0].zeilen[1].felder[22], '=1+1');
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

// Entpackte XML eines Blatts (für Prüfungen am Dateiinhalt).
async function blattXmlAus(bytes, nr) {
  const { oeffneZipFuerTests } = await import('../src/core/xlsx.js');
  return oeffneZipFuerTests(bytes)(`xl/worksheets/sheet${nr}.xml`);
}

test('Export: Gerätespalten der Regel-Freigaben sind Formeln auf die Geräteliste, mit Ergebnis gespeichert', async () => {
  const bytes = schreibeXlsx(mappe(anlage()));
  const xml = await blattXmlAus(bytes, 1);
  // Ziel-IP der einen Verbindung (Zeile 2): Formel über Name (K2) und Anschluss (N2), Wert = X2-Adresse.
  assert.match(xml, /<c r="O2" s="2" t="str"><f>IFERROR\(&quot;&quot;&amp;INDEX\('Geräteliste'!\$E:\$E,IF\(\$N2=&quot;&quot;,MATCH\(\$K2,'Geräteliste'!\$A:\$A,0\),MATCH\(1,INDEX\(\('Geräteliste'!\$A\$1:\$A\$1000=\$K2\)\*\('Geräteliste'!\$D\$1:\$D\$1000=\$N2\),0\),0\)\)\),&quot;&quot;\)<\/f><v>192\.168\.125\.2<\/v><\/c>/);
  // Typ hängt nur am Namen.
  assert.match(xml, /<c r="C2" s="2" t="str"><f>IFERROR\(&quot;&quot;&amp;INDEX\('Geräteliste'!\$B:\$B,MATCH\(\$B2,'Geräteliste'!\$A:\$A,0\)\),&quot;&quot;\)<\/f><v>SPS<\/v>/);
  // Auswahllisten: Quelle (B) und Ziel (K) aus den Gerätenamen, Protokoll (U) fest.
  assert.match(xml, /<dataValidation type="list"[^>]*errorStyle="warning" sqref="B2:B1000"[^>]*><formula1>'Geräteliste'!\$A\$2:\$A\$1000<\/formula1>/);
  assert.match(xml, /sqref="K2:K1000"/);
  assert.match(xml, /<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" sqref="U2:U1000"><formula1>&quot;TCP,UDP&quot;<\/formula1>/);
  const mappeXml = await (await import('../src/core/xlsx.js')).oeffneZipFuerTests(bytes)('xl/workbook.xml');
  assert.match(mappeXml, /<calcPr fullCalcOnLoad="1"\/>/);
});

test('Vorlage: Geräteliste zuerst, Regel-Freigaben nur mit Namen und Anschluss, Auswahllisten', async () => {
  const bytes = schreibeXlsx(mappeVorlage());
  const blaetter = await leseXlsx(bytes);
  assert.deepEqual(blaetter.map((b) => b.name), ['Geräteliste', 'Regel-Freigaben']);
  assert.deepEqual(blaetter[1].zeilen[0].felder, ['Quelle', 'Quell-Anschluss', 'Ziel', 'Ziel-Anschluss', 'Port', 'Protokoll', 'Dienst', 'Verwendung', 'Bemerkung']);
  const xml = await blattXmlAus(bytes, 2);
  assert.match(xml, /sqref="A2:A1000"[^>]*><formula1>'Geräteliste'!\$A\$2:\$A\$1000/);
  assert.match(xml, /sqref="C2:C1000"/);
  assert.match(xml, /sqref="F2:F1000"><formula1>&quot;TCP,UDP&quot;/);
});

test('Ausgefüllte Vorlage: Geräte einmal in der Geräteliste, Freigaben nur mit Namen → vollständige Anlage', () => {
  const blaetter = [
    { name: 'Geräteliste', zeilen: [
      { nr: 1, felder: ['Name', 'Typ', 'Anschluss', 'IP', 'Subnetzmaske', 'Gateway', 'Zone', 'Eingangsports', 'Ausgangsports', 'Bemerkung'] },
      { nr: 2, felder: ['Leitrechner', 'Server', 'X1', '192.0.2.10', '24', '', 'Büro', '3389 RDP', '', ''] },
      { nr: 3, felder: ['Zelle 1', 'SPS', 'X1', '192.0.2.20', '/24', '', 'Büro', '102 S7', '', ''] },
      { nr: 4, felder: ['Zelle 1', 'SPS', 'X2', '10.0.0.1', '24', '', 'Feld', '502 Modbus', '', ''] },
      { nr: 5, felder: ['Roboter', 'Roboter', 'X1', '10.0.0.2', '24', '', 'Feld', '', '', ''] }] },
    { name: 'Regel-Freigaben', zeilen: [
      { nr: 1, felder: ['Quelle', 'Quell-Anschluss', 'Ziel', 'Ziel-Anschluss', 'Port', 'Protokoll', 'Dienst', 'Verwendung', 'Bemerkung'] },
      { nr: 2, felder: ['Leitrechner', '', 'Zelle 1', '', '102', 'TCP', '', 'Produktion', ''] },
      { nr: 3, felder: ['Roboter', '', 'zelle 1', 'X2', '502', '', '', 'Feldbus', ''] }] },
  ];
  const r = importiereMappe(createProject(), blaetter, STANDARD_POOL);
  assert.deepEqual(r.bericht.fehler, []);
  assert.equal(r.bericht.geraeteNeu, 3);
  const zeilen = freigabeZeilen(r.project);
  // Quelle Leitrechner → Zelle 1 über X1, Roboter → Zelle 1 über X2 (Name ohne Rücksicht auf Groß-/Kleinschreibung).
  assert.deepEqual(zeilen.map((z) => [z[1], z[5], z[10], z[13], z[14], z[18], z[19]]), [
    ['Leitrechner', '192.0.2.10', 'Zelle 1', 'X1', '192.0.2.20', 'Büro', '102'],
    ['Roboter', '10.0.0.2', 'Zelle 1', 'X2', '10.0.0.1', 'Feld', '502'],
  ]);
});

test('Mit Geräteliste ist sie führend: alte IP in den Regel-Freigaben überschreibt nichts', async () => {
  const p = anlage();
  const blaetter = await leseXlsx(schreibeXlsx(mappe(p)));
  // In Excel nur die Geräteliste geändert; die Regel-Freigaben tragen (z. B. ohne Neuberechnung) noch die alte IP.
  const gl = blaetter.find((b) => b.name === 'Geräteliste');
  const zeile = gl.zeilen.find((z) => z.felder[0] === 'IPC' && z.felder[3] === 'X2');
  zeile.felder[4] = '192.168.125.99';
  const r = importiereMappe(p, blaetter, STANDARD_POOL);
  assert.equal(r.project.devices.find((d) => d.name === 'IPC').anschluesse[1].ip, '192.168.125.99');
  assert.deepEqual(r.bericht.fehler, []);
});

test('Ohne Geräteliste (nur Regel-Freigaben bzw. CSV) gelten die Gerätespalten wie bisher', () => {
  const r = importiereCsv(createProject(), 'Quelle;Quell-IP;Ziel;Ziel-IP;Ziel-Zone;Port\nA;192.0.2.1;B;192.0.2.2;Büro;443\n', STANDARD_POOL);
  assert.deepEqual(r.project.devices.map((d) => [d.name, d.ip, d.zone]), [['A', '192.0.2.1', ''], ['B', '192.0.2.2', 'Büro']]);
});
