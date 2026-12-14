import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createProject, normalizePort, addDevice, updateDevice, removeDevice,
  addConnection, updateConnection, removeConnection, FEHLER,
} from '../src/core/model.js';

function dreiGeraete() {
  let p = createProject({ name: 'Testanlage' });
  const ids = {};
  for (const name of ['A', 'B', 'C']) {
    const r = addDevice(p, { name, ports: [{ port: 102, protokoll: 'TCP', bezeichnung: 'S7' }] });
    p = r.project; ids[name] = r.id;
  }
  return { p, ids };
}

test('normalizePort', () => {
  assert.equal(normalizePort(102), 102);
  assert.equal(normalizePort('2001'), 2001);
  assert.equal(normalizePort(0), null);
  assert.equal(normalizePort(65536), null);
  assert.equal(normalizePort('abc'), null);
  assert.equal(normalizePort(1.5), null);
  assert.equal(normalizePort(''), null);
});

test('createProject hat formatVersion 1 und leere Listen', () => {
  const p = createProject({ name: 'X' });
  assert.equal(p.formatVersion, 1);
  assert.equal(p.meta.name, 'X');
  assert.deepEqual(p.devices, []);
  assert.deepEqual(p.connections, []);
});

test('removeDevice entfernt Gerät und seine Verbindungen', () => {
  let { p, ids } = dreiGeraete();
  p = addConnection(p, { von: ids.A, nach: ids.B, port: 102 }).project;
  p = addConnection(p, { von: ids.C, nach: ids.A, port: 102 }).project;
  const bc = addConnection(p, { von: ids.B, nach: ids.C, port: 102 });
  p = removeDevice(bc.project, ids.A);
  assert.deepEqual(p.devices.map((d) => d.name), ['B', 'C']);
  assert.deepEqual(p.connections.map((c) => c.id), [bc.id]);
});

test('addConnection lehnt Duplikat ab', () => {
  let { p, ids } = dreiGeraete();
  p = addConnection(p, { von: ids.A, nach: ids.B, port: 102 }).project;
  assert.deepEqual(addConnection(p, { von: ids.A, nach: ids.B, port: '102', protokoll: 'TCP' }), { error: FEHLER.DOPPELT });
  const ok = addConnection(p, { von: ids.A, nach: ids.B, port: 443 });
  assert.ok(ok.project);
  assert.equal(ok.project.connections.length, 2);
});

test('addConnection erlaubt freien Port außerhalb der Eingangsports', () => {
  const { p, ids } = dreiGeraete();
  const r = addConnection(p, { von: ids.A, nach: ids.B, port: 2001, zweck: 'Produktion' });
  assert.equal(r.project.connections[0].port, 2001);
  assert.equal(r.project.connections[0].protokoll, 'TCP');
  assert.equal(r.project.connections[0].zweck, 'Produktion');
});

test('addConnection lehnt Port 70000, fehlendes Ziel und von===nach ab', () => {
  const { p, ids } = dreiGeraete();
  assert.deepEqual(addConnection(p, { von: ids.A, nach: ids.B, port: 70000 }), { error: FEHLER.PORT_UNGUELTIG });
  assert.deepEqual(addConnection(p, { von: ids.A, nach: 'gibtsnicht', port: 102 }), { error: FEHLER.GERAET_FEHLT });
  assert.deepEqual(addConnection(p, { von: ids.A, nach: ids.A, port: 102 }), { error: FEHLER.SELBST });
});

test('addConnection lehnt unbekanntes Protokoll ab', () => {
  const { p, ids } = dreiGeraete();
  assert.deepEqual(addConnection(p, { von: ids.A, nach: ids.B, port: 102, protokoll: 'ICMP' }), { error: FEHLER.PROTOKOLL_UNGUELTIG });
  assert.equal(addConnection(p, { von: ids.A, nach: ids.B, port: 161, protokoll: 'udp' }).project.connections[0].protokoll, 'UDP');
});

test('updateConnection prüft wie addConnection', () => {
  let { p, ids } = dreiGeraete();
  p = addConnection(p, { von: ids.A, nach: ids.B, port: 102 }).project;
  const r = addConnection(p, { von: ids.A, nach: ids.B, port: 443 });
  p = r.project;
  assert.deepEqual(updateConnection(p, r.id, { port: 102 }), { error: FEHLER.DOPPELT });
  assert.deepEqual(updateConnection(p, r.id, { port: 0 }), { error: FEHLER.PORT_UNGUELTIG });
  const neu = updateConnection(p, r.id, { port: '8443', zweck: 'Web' });
  assert.equal(neu.connections.find((c) => c.id === r.id).port, 8443);
  assert.equal(removeConnection(neu, r.id).connections.length, 1);
});

test('updateDevice ändert Felder, id bleibt', () => {
  const { p, ids } = dreiGeraete();
  const neu = updateDevice(p, ids.A, { name: 'SPS Säge', ip: '10.0.0.0/24', id: 'x' });
  const d = neu.devices.find((x) => x.id === ids.A);
  assert.equal(d.name, 'SPS Säge');
  assert.equal(d.ip, '10.0.0.0/24');
});

test('Funktionen verändern das Eingangsobjekt nicht', () => {
  const { p, ids } = dreiGeraete();
  const vorher = structuredClone(p);
  const mitVerb = addConnection(p, { von: ids.A, nach: ids.B, port: 102 }).project;
  updateDevice(p, ids.A, { name: 'Z', ports: [] });
  removeDevice(p, ids.B);
  addDevice(p, { name: 'D' });
  assert.deepEqual(p, vorher);
  const vorher2 = structuredClone(mitVerb);
  updateConnection(mitVerb, mitVerb.connections[0].id, { port: 443 });
  removeConnection(mitVerb, mitVerb.connections[0].id);
  assert.deepEqual(mitVerb, vorher2);
});

// ---- Pfeil-Ziel ziehen (0.8) ----
import { verschiebeZiel } from '../src/core/model.js';

test('verschiebeZiel: alle Verbindungen eines Pfeils zum neuen Ziel, Duplikate und Selbstbezug übersprungen', () => {
  let p = createProject();
  const neu = (name, felder = {}) => { const r = addDevice(p, { name, ...felder }); p = r.project; return r.id; };
  const panel = neu('Panel'); const sps = neu('SPS'); const sps2 = neu('SPS 2', { anschluesse: [{ name: 'X1' }, { name: 'X2' }] });
  const c1 = addConnection(p, { von: panel, nach: sps, port: 102 }); p = c1.project;
  const c2 = addConnection(p, { von: panel, nach: sps, port: 443 }); p = c2.project;
  p = addConnection(p, { von: panel, nach: sps2, port: 443 }).project; // gibt es am neuen Ziel schon (X1)

  const x1 = p.devices.find((d) => d.id === sps2).anschluesse[0].id;
  const r = verschiebeZiel(p, [c1.id, c2.id], sps2, x1);
  assert.deepEqual([r.verschoben, r.uebersprungen], [1, 1]);
  const v1 = r.project.connections.find((c) => c.id === c1.id);
  assert.deepEqual([v1.nach, v1.nachAnschluss], [sps2, x1]);
  assert.equal(r.project.connections.find((c) => c.id === c2.id).nach, sps, 'Duplikat bleibt beim alten Ziel');

  const selbst = verschiebeZiel(p, [c1.id], panel);
  assert.deepEqual([selbst.verschoben, selbst.uebersprungen], [0, 1]);
  assert.equal(selbst.project, p, 'nichts geändert → dasselbe Projekt');
});
