import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gruppiereVerbindungen, kantenPunkte, eckigePunkte, geraetRechteck, geraetLayout, GERAET_BREITE, GERAET_MAX } from '../src/core/geometry.js';
import { createProject, addDevice, addConnection } from '../src/core/model.js';

function anlage() {
  let p = createProject();
  const ids = {};
  for (const name of ['Genubox', 'SPS', 'Server']) ({ project: p, id: ids[name] } = addDevice(p, { name }));
  for (const [von, nach, port, protokoll] of [['Genubox', 'SPS', 443], ['Genubox', 'SPS', 102], ['Server', 'SPS', 2001], ['SPS', 'Genubox', 161, 'UDP']]) {
    ({ project: p } = addConnection(p, { von: ids[von], nach: ids[nach], port, protokoll }));
  }
  return { p, ids };
}

test('gruppiereVerbindungen: eine Gruppe je geordnetem Paar, Ports aufsteigend', () => {
  const { p, ids } = anlage();
  const gruppen = gruppiereVerbindungen(p);
  assert.equal(gruppen.length, 3);
  const g = gruppen.find((x) => x.von === ids.Genubox && x.nach === ids.SPS);
  assert.equal(g.label, '102, 443/TCP');
  assert.equal(g.ids.length, 2);
  assert.equal(gruppen.find((x) => x.von === ids.Server).label, '2001/TCP');
  assert.equal(gruppen.find((x) => x.von === ids.SPS && x.nach === ids.Genubox).label, '161/UDP');
});

test('gruppiereVerbindungen: gemischte Protokolle werden je Port beschriftet', () => {
  let { p, ids } = anlage();
  ({ project: p } = addConnection(p, { von: ids.Genubox, nach: ids.SPS, port: 161, protokoll: 'UDP' }));
  const g = gruppiereVerbindungen(p).find((x) => x.von === ids.Genubox && x.nach === ids.SPS);
  assert.equal(g.label, '102/TCP, 161/UDP, 443/TCP');
  assert.deepEqual(g.teile.map((t) => t.text), ['102/TCP', '161/UDP', '443/TCP']);
  assert.equal(g.suffix, '');
});

test('gruppiereVerbindungen: Beschriftung in Teile je Verbindung zerlegt (anklickbar)', () => {
  const { p, ids } = anlage();
  const g = gruppiereVerbindungen(p).find((x) => x.von === ids.Genubox && x.nach === ids.SPS);
  assert.deepEqual(g.teile.map((t) => t.text), ['102', '443']);
  assert.equal(g.suffix, '/TCP');
  assert.deepEqual(g.teile.map((t) => t.id), g.ids);
  assert.equal(g.teile.map((t) => t.text).join(', ') + g.suffix, g.label);
});

test('kantenPunkte: nebeneinander → rechter Rand von a bis linker Rand von b', () => {
  const a = { x: 0, y: 0, w: 100, h: 50 };
  const b = { x: 300, y: 0, w: 100, h: 50 };
  assert.deepEqual(kantenPunkte(a, b, 0), { x1: 100, y1: 25, x2: 300, y2: 25, lx: 200, ly: 25 });
});

test('kantenPunkte: versatz verschiebt senkrecht, Gegenrichtung landet auf der anderen Seite', () => {
  const a = { x: 0, y: 0, w: 100, h: 50 };
  const b = { x: 300, y: 0, w: 100, h: 50 };
  const hin = kantenPunkte(a, b, 10);
  assert.deepEqual([hin.x1, hin.y1, hin.x2, hin.y2], [100, 35, 300, 35]);
  const rueck = kantenPunkte(b, a, 10);
  assert.equal(rueck.y1, 15);
});

test('kantenPunkte: übereinander → unterer Rand bis oberer Rand', () => {
  const k = kantenPunkte({ x: 0, y: 0, w: 100, h: 50 }, { x: 0, y: 200, w: 100, h: 50 }, 0);
  assert.deepEqual([k.x1, k.y1, k.x2, k.y2], [50, 50, 50, 200]);
});

test('geraetRechteck: feste Breite, Höhe wächst mit IP und Ports', () => {
  const nackt = geraetRechteck({ x: 5, y: 7, name: 'A', typ: '', ip: '', ports: [] });
  const voll = geraetRechteck({ x: 5, y: 7, name: 'A', typ: 'SPS', ip: '192.0.2.1', ports: [{ port: 102, protokoll: 'TCP' }] });
  assert.equal(nackt.w, GERAET_BREITE);
  assert.deepEqual([nackt.x, nackt.y], [5, 7]);
  assert.ok(voll.h > nackt.h);
});

// Rechtwinklige Linien: jedes Stück waagerecht oder senkrecht, Anfang/Ende auf dem Rand.
const rechtwinklig = (punkte) => punkte.slice(1).every(([x, y], i) => x === punkte[i][0] || y === punkte[i][1]);

test('eckigePunkte: nebeneinander auf gleicher Höhe → eine gerade waagerechte Linie', () => {
  const k = eckigePunkte({ x: 0, y: 0, w: 100, h: 50 }, { x: 300, y: 10, w: 100, h: 50 });
  assert.deepEqual(k.punkte, [[100, 30], [300, 30]]);
  assert.deepEqual([k.lx, k.ly], [200, 30]);
});

test('eckigePunkte: schräg versetzt → seitlich heraus, Knick in der Mitte der Lücke, zwei Ecken', () => {
  const k = eckigePunkte({ x: 0, y: 0, w: 100, h: 50 }, { x: 300, y: 200, w: 100, h: 50 });
  assert.deepEqual(k.punkte, [[100, 25], [200, 25], [200, 225], [300, 225]]);
  assert.deepEqual([k.lx, k.ly], [200, 125]);
  const zurueck = eckigePunkte({ x: 300, y: 200, w: 100, h: 50 }, { x: 0, y: 0, w: 100, h: 50 });
  assert.deepEqual(zurueck.punkte, [[300, 225], [200, 225], [200, 25], [100, 25]]);
});

test('eckigePunkte: übereinander → unten heraus, oben hinein; Gegenrichtung mit Versatz getrennt', () => {
  const a = { x: 0, y: 0, w: 100, h: 50 };
  const b = { x: 250, y: 300, w: 100, h: 50 };
  const hin = eckigePunkte(a, b, 7);
  assert.ok(rechtwinklig(hin.punkte));
  assert.equal(hin.punkte[0][1], 50);
  assert.equal(hin.punkte.at(-1)[1], 300);
  const rueck = eckigePunkte(b, a, 7);
  assert.ok(rechtwinklig(rueck.punkte));
  assert.equal(rueck.punkte[0][1], 300);
  // die beiden Mittelstücke liegen nicht aufeinander
  assert.notEqual(hin.punkte[1][1], rueck.punkte[1][1]);
  assert.notEqual(hin.punkte[0][0], rueck.punkte.at(-1)[0]);
});

test('eckigePunkte: überlappende Kästen → gerade Linie wie bisher', () => {
  const a = { x: 0, y: 0, w: 100, h: 50 };
  const b = { x: 50, y: 20, w: 100, h: 50 };
  const k = kantenPunkte(a, b, 0);
  assert.deepEqual(eckigePunkte(a, b, 0).punkte, [[k.x1, k.y1], [k.x2, k.y2]]);
});

const port = (p) => ({ port: p, protokoll: 'TCP', bezeichnung: '' });

test('Geräte-Box wächst mit langem Text bis zur Höchstbreite (Beispiel KASTO Dialog Stationen)', () => {
  const d = { x: 0, y: 0, name: 'KASTO Dialog Stationen', typ: 'KASTO Dialog WPF', ip: '', symbol: 'pc', ports: [], ausgangsports: [445, 6001, 6201, 8081, 1521].map(port) };
  const l = geraetLayout(d);
  assert.ok(l.w > GERAET_BREITE && l.w <= GERAET_MAX, String(l.w));
  assert.deepEqual(l.zeilen.map((z) => z.text), ['KASTO Dialog Stationen', 'KASTO Dialog WPF', '↗ 445, 6001, 6201, 8081, 1521']);
  // geschätzte Textbreite passt in die Box (Einzug fürs Symbol + Platz für den Anschluss)
  for (const z of l.zeilen) assert.ok([...z.text].length * (z.art === 'name' ? 8 : 7) + l.einzug + 14 <= l.w, z.text);
  assert.equal(geraetRechteck(d).w, l.w);
});

test('Zu lange Zeilen werden umgebrochen: Ports nach dem Komma, Namen am Leerzeichen; Box wird höher', () => {
  const ports = [80, 102, 443, 445, 1521, 3389, 5900, 6001, 6201, 8081, 10010].map(port);
  const d = { x: 0, y: 0, name: 'Sehr langer Gerätename für die Leitwarte in Halle 3', typ: '', ip: '', symbol: '', ports, ausgangsports: [] };
  const l = geraetLayout(d);
  assert.equal(l.w, GERAET_MAX);
  const namen = l.zeilen.filter((z) => z.art === 'name').map((z) => z.text);
  assert.ok(namen.length >= 2);
  assert.equal(namen.join(' '), d.name);
  const portZeilen = l.zeilen.filter((z) => z.art === 'zeile').map((z) => z.text);
  assert.ok(portZeilen.length >= 2);
  assert.equal(portZeilen.join(' ').replace(/,\s+/g, ', '), '⇢ 80, 102, 443, 445, 1521, 3389, 5900, 6001, 6201, 8081, 10010');
  assert.ok(portZeilen.slice(0, -1).every((t) => t.endsWith(',')), 'Umbruch nach dem Komma');
  assert.equal(geraetRechteck(d).h, 20 + l.zeilen.length * 16);
  const wort = geraetLayout({ ...d, name: 'X'.repeat(60), ports: [] });
  assert.ok(wort.zeilen.length >= 2 && wort.zeilen.every((z) => z.text.length * 8 + 24 <= GERAET_MAX));
});
