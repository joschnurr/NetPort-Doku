import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SYMBOLE, istSymbol, normalisiereSymbol, rateSymbol, symbolSvg, BILD_MAX } from '../src/core/symbole.js';
import { STANDARD_POOL, parsePool, serializePool, setzeTyp, dupliziereTyp, symbolFuerTyp } from '../src/core/pool.js';
import { createProject, addDevice, addConnection, freierName } from '../src/core/model.js';
import { parseProject, serializeProject } from '../src/core/io.js';
import { dupliziere } from '../src/core/zwischenablage.js';
// Ein Gerät duplizieren (seit 0.9 über Kopieren/Einfügen, mit Verbindungen).
const dupliziereGeraet = (p, id) => { const r = dupliziere(p, [id]); return r.error ? r : { project: r.project, id: r.ids[0] }; };

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

test('istSymbol: eingebaut, leer, data:image-URL; sonst nicht', () => {
  assert.ok(istSymbol('server') && istSymbol('') && istSymbol(PNG));
  assert.ok(istSymbol('data:image/svg+xml;base64,PHN2Zy8+'));
  for (const falsch of ['gibtsnicht', 'javascript:alert(1)', 'data:text/html;base64,PGgxPg==', 'data:image/png;base64,"><script>', `data:image/png;base64,${'A'.repeat(BILD_MAX)}`, 42, null, 'toString']) {
    assert.equal(istSymbol(falsch), false, String(falsch).slice(0, 40));
  }
  assert.equal(normalisiereSymbol('kaputt'), '');
});

test('rateSymbol erkennt typische Namen', () => {
  assert.equal(rateSymbol('Extern/Internet'), 'cloud');
  assert.equal(rateSymbol('Webcam'), 'kamera');
  assert.equal(rateSymbol('Bedienpanel'), 'panel');
  assert.equal(rateSymbol('SPS Halle 2'), 'sps');
  assert.equal(rateSymbol('Fernwartungsbox'), 'fernwartung');
  assert.equal(rateSymbol('OPC-Gerät'), 'sonstiges');
  assert.equal(rateSymbol('Büro-PC'), 'pc');
  assert.equal(rateSymbol('SQL-Server'), 'datenbank');
  assert.equal(rateSymbol('Datenbank'), 'datenbank');
  assert.equal(rateSymbol('Säge Halle 2'), 'maschine');
  assert.equal(rateSymbol('Roboterzelle'), 'roboter'); // seit 0.7 eigenes Symbol (vorher Maschine)
  assert.ok(SYMBOLE.maschine && SYMBOLE.datenbank);
});

const NEUE = ['roboter', 'nas', 'backup', 'usv', 'drucker', 'wlan', 'leser', 'antrieb'];

test('neue Symbole vorhanden und gültig', () => {
  for (const k of NEUE) {
    assert.ok(SYMBOLE[k]?.name, k);
    assert.ok(istSymbol(k), k);
    assert.match(symbolSvg(k, 0, 0, 24), /<svg/, k);
  }
});

test('rateSymbol erkennt die neuen Begriffe', () => {
  const erwartet = {
    'NAS Backup-Ziel': 'nas', 'Synology NAS': 'nas', Industrieroboter: 'roboter', 'KUKA Robot': 'roboter',
    'Backup-Server': 'backup', USV: 'usv', Drucker: 'drucker', 'WLAN AP': 'wlan', 'RFID-Leser': 'leser',
    Frequenzumrichter: 'antrieb', Server: 'server', 'Säge Halle 2': 'maschine',
  };
  for (const [name, symbol] of Object.entries(erwartet)) assert.equal(rateSymbol(name), symbol, name);
});

test('symbolSvg: eingebaut als <svg>, Bild als <image>, sonst leer', () => {
  assert.match(symbolSvg('router', 5, 6, 20), /^<svg class="symbol" x="5" y="6" width="20"/);
  assert.match(symbolSvg(PNG, 0, 0, 20), /^<image [^>]*href="data:image\/png;base64,iVBORw0KGgo="/);
  assert.equal(symbolSvg('', 0, 0, 20), '');
  assert.equal(symbolSvg('<script>', 0, 0, 20), '');
});

test('Standard-Pool: jeder Typ hat ein eingebautes Symbol', () => {
  for (const t of STANDARD_POOL.typen) assert.ok(Object.hasOwn(SYMBOLE, t.symbol), t.name);
  assert.equal(symbolFuerTyp(STANDARD_POOL, 'Server'), 'server');
  assert.equal(symbolFuerTyp(STANDARD_POOL, 'gibtsnicht'), '');
});

test('Pool: Symbol bleibt bei der Rundreise, alte Pools bekommen geratene Symbole, ungültige fallen weg', () => {
  let pool = setzeTyp(STANDARD_POOL, { name: 'Eigen', ports: [], symbol: PNG });
  pool = setzeTyp(pool, { name: 'Ohne', ports: [], symbol: '' });
  const zurueck = parsePool(serializePool(pool));
  assert.equal(symbolFuerTyp(zurueck, 'Eigen'), PNG);
  assert.equal(symbolFuerTyp(zurueck, 'Ohne'), '');
  const alt = parsePool(JSON.stringify({ formatVersion: 1, typen: [{ name: 'Router X', ports: [] }, { name: 'Y', ports: [], symbol: 'kaputt' }] }));
  assert.equal(symbolFuerTyp(alt, 'Router X'), 'router');
  assert.equal(symbolFuerTyp(alt, 'Y'), '');
});

test('dupliziereTyp: Kopie mit freiem Namen direkt dahinter', () => {
  let pool = dupliziereTyp(STANDARD_POOL, 'SPS');
  pool = dupliziereTyp(pool, 'SPS');
  const namen = pool.typen.map((t) => t.name);
  assert.deepEqual(namen.slice(namen.indexOf('SPS'), namen.indexOf('SPS') + 3), ['SPS', 'SPS (Kopie 2)', 'SPS (Kopie)']);
  assert.deepEqual(pool.typen.find((t) => t.name === 'SPS (Kopie)').ports, STANDARD_POOL.typen.find((t) => t.name === 'SPS').ports);
  assert.equal(dupliziereTyp(STANDARD_POOL, 'gibtsnicht'), STANDARD_POOL);
});

test('Duplizieren: Kopie mit Ports, Symbol und Verbindungen, ohne vergebene IP, Name nummeriert', () => {
  const a = addDevice(createProject(), { name: 'SPS', typ: 'SPS', ip: '10.0.0.5', symbol: 'sps', x: 100, y: 50, ports: [{ port: 102, protokoll: 'TCP', bezeichnung: 'S7' }] });
  const b = addDevice(a.project, { name: 'Server' });
  const p = addConnection(b.project, { von: b.id, nach: a.id, port: 102 }).project;
  const r = dupliziereGeraet(p, a.id);
  const kopie = r.project.devices.find((d) => d.id === r.id);
  assert.deepEqual({ ...kopie, id: undefined, anschluesse: undefined }, { id: undefined, anschluesse: undefined, name: 'SPS 2', typ: 'SPS', hostname: '', ip: '', dhcp: false, maske: null, gateway: '', zone: '', bemerkung: '', x: 130, y: 80, ports: [{ port: 102, protokoll: 'TCP', bezeichnung: 'S7' }], ausgangsports: [], symbol: 'sps' });
  assert.deepEqual(kopie.anschluesse.map((x) => [x.name, x.ip]), [['X1', '']]);
  assert.deepEqual(r.project.connections.map((c) => [c.von, c.nach]), [[b.id, a.id], [b.id, r.id]]);
  assert.equal(dupliziereGeraet(r.project, r.id).project.devices.at(-1).name, 'SPS 3');
  assert.ok(dupliziereGeraet(p, 'weg').error);
  assert.equal(freierName([{ name: 'A' }], 'B'), 'B');
});

test('Projektdatei: Symbol am Gerät bleibt, ungültiges wird leer', () => {
  const a = addDevice(createProject(), { name: 'Kamera', symbol: PNG });
  const p = addDevice(a.project, { name: 'X', symbol: 'router' }).project;
  assert.deepEqual(parseProject(serializeProject(p)).project, p);
  const roh = JSON.parse(serializeProject(p));
  roh.devices[0].symbol = 'javascript:alert(1)';
  delete roh.devices[1].symbol;
  const r = parseProject(JSON.stringify(roh)).project;
  assert.deepEqual(r.devices.map((d) => d.symbol), ['', '']);
});
