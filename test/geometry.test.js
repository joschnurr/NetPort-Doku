import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gruppiereVerbindungen, kantenPunkte, geraetRechteck, GERAET_BREITE } from '../src/core/geometry.js';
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
