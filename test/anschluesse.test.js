import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anschluesseVon, anschlussVon, sicht, naechsterName, zoneVon, neuerAnschluss, schlageAnschluesseVor } from '../src/core/anschluesse.js';
import { portVorschlaege } from '../src/core/pool.js';
import { createProject, addDevice, updateDevice, addConnection, updateConnection, zonenListe, FEHLER } from '../src/core/model.js';
import { parseProject, serializeProject } from '../src/core/io.js';
import { dupliziere } from '../src/core/zwischenablage.js';
// Ein Gerät duplizieren (seit 0.9 über Kopieren/Einfügen, mit Verbindungen).
const dupliziereGeraet = (p, id) => { const r = dupliziere(p, [id]); return r.error ? r : { project: r.project, id: r.ids[0] }; };

const S7 = { port: 102, protokoll: 'TCP', bezeichnung: 'S7' };
const RDP = { port: 3389, protokoll: 'TCP', bezeichnung: 'RDP' };

// IPC mit X1 = LAN, X2 = Roboter-Netz (erfundene Werte im Stil der Anlage)
function ipcUndRoboter() {
  let p = createProject();
  let ipc; let robo;
  ({ project: p, id: ipc } = addDevice(p, {
    name: 'IPC',
    anschluesse: [
      { name: 'X1', ip: '192.168.241.70', maske: 24, zone: 'LAN', ports: [RDP] },
      { name: 'X2', ip: '192.168.125.2', maske: 24, zone: 'Roboter', ports: [S7] },
    ],
  }));
  ({ project: p, id: robo } = addDevice(p, { name: 'Roboter', ip: '192.168.125.1', maske: 24, zone: 'Roboter' }));
  return { p, ipc, robo };
}

test('addDevice mit Altfeldern → ein Anschluss X1, Spiegelfelder gleich', () => {
  const { project, id } = addDevice(createProject(), { name: 'SPS', ip: '10.0.0.5', maske: 24, gateway: '10.0.0.1', zone: 'Prod', ports: [S7] });
  const d = project.devices.find((x) => x.id === id);
  assert.equal(d.anschluesse.length, 1);
  assert.equal(d.anschluesse[0].name, 'X1');
  assert.match(d.anschluesse[0].id, /^a-/);
  assert.deepEqual([d.anschluesse[0].ip, d.anschluesse[0].maske, d.anschluesse[0].gateway, d.anschluesse[0].zone], ['10.0.0.5', 24, '10.0.0.1', 'Prod']);
  assert.deepEqual([d.ip, d.maske, d.zone, d.ports], ['10.0.0.5', 24, 'Prod', [S7]]);
});

test('addDevice mit Anschlüssen: Namen, Spiegel = erster Anschluss, Sicht je Anschluss', () => {
  const { p, ipc } = ipcUndRoboter();
  const d = p.devices.find((x) => x.id === ipc);
  assert.deepEqual(anschluesseVon(d).map((a) => a.name), ['X1', 'X2']);
  assert.equal(d.ip, '192.168.241.70');
  const x2 = d.anschluesse[1];
  assert.equal(anschlussVon(d, x2.id).ip, '192.168.125.2');
  assert.equal(anschlussVon(d, 'gibt-es-nicht').name, 'X1');
  const s = sicht(d, x2.id);
  assert.deepEqual([s.name, s.ip, s.zone, s.anschluss, s.ports], ['IPC', '192.168.125.2', 'Roboter', 'X2', [S7]]);
  assert.equal(zoneVon(d), 'LAN');
  assert.equal(naechsterName(d), 'X3');
});

test('updateDevice: Altfelder ändern den ersten Anschluss, Spiegel folgt', () => {
  const { p, ipc } = ipcUndRoboter();
  const q = updateDevice(p, ipc, { ip: '192.168.241.71', zone: 'Büro' });
  const d = q.devices.find((x) => x.id === ipc);
  assert.equal(d.anschluesse[0].ip, '192.168.241.71');
  assert.equal(d.anschluesse[0].zone, 'Büro');
  assert.equal(d.anschluesse[1].ip, '192.168.125.2', 'X2 unberührt');
  assert.equal(d.ip, '192.168.241.71');
});

test('Verbindung je Anschluss: gleicher Port über verschiedene Anschlüsse erlaubt, gleiche → Duplikat', () => {
  let { p, ipc, robo } = ipcUndRoboter();
  const [x1, x2] = p.devices.find((x) => x.id === ipc).anschluesse;
  let c;
  ({ project: p, id: c } = addConnection(p, { von: robo, nach: ipc, nachAnschluss: x2.id, port: 102 }));
  const v = p.connections.find((x) => x.id === c);
  assert.equal(v.nachAnschluss, x2.id);
  assert.equal(v.vonAnschluss, p.devices.find((x) => x.id === robo).anschluesse[0].id, 'fehlend → erster');
  assert.ok(!addConnection(p, { von: robo, nach: ipc, nachAnschluss: x1.id, port: 102 }).error);
  assert.equal(addConnection(p, { von: robo, nach: ipc, nachAnschluss: x2.id, port: 102 }).error, FEHLER.DOPPELT);
});

test('Anschluss entfernen hängt seine Verbindungen an den ersten Anschluss', () => {
  let { p, ipc, robo } = ipcUndRoboter();
  const [x1, x2] = p.devices.find((x) => x.id === ipc).anschluesse;
  ({ project: p } = addConnection(p, { von: robo, nach: ipc, nachAnschluss: x2.id, port: 102 }));
  p = updateDevice(p, ipc, { anschluesse: [x1] });
  assert.equal(p.devices.find((x) => x.id === ipc).anschluesse.length, 1);
  assert.equal(p.connections[0].nachAnschluss, x1.id);
});

test('updateConnection auf ein anderes Gerät: Anschluss wird dort gültig gesetzt', () => {
  let { p, ipc, robo } = ipcUndRoboter();
  const x2 = p.devices.find((x) => x.id === ipc).anschluesse[1];
  let c; let dritt;
  ({ project: p, id: dritt } = addDevice(p, { name: 'Panel', ip: '192.168.125.9' }));
  ({ project: p, id: c } = addConnection(p, { von: robo, nach: ipc, nachAnschluss: x2.id, port: 102 }));
  p = updateConnection(p, c, { nach: dritt });
  assert.equal(p.connections[0].nachAnschluss, p.devices.find((x) => x.id === dritt).anschluesse[0].id);
});

test('dupliziereGeraet: Anschlüsse mit neuen IDs und ohne IP', () => {
  const { p, ipc } = ipcUndRoboter();
  const { project, id } = dupliziereGeraet(p, ipc);
  const kopie = project.devices.find((x) => x.id === id);
  const orig = project.devices.find((x) => x.id === ipc);
  assert.deepEqual(kopie.anschluesse.map((a) => [a.name, a.ip, a.ports.length]), [['X1', '', 1], ['X2', '', 1]]);
  assert.notEqual(kopie.anschluesse[0].id, orig.anschluesse[0].id);
});

test('zonenListe sammelt die Zonen aller Anschlüsse', () => {
  const { p } = ipcUndRoboter();
  assert.deepEqual(zonenListe(p), ['LAN', 'Roboter']);
});

test('Datei aus 0.7 (ohne Anschlüsse) → X1 mit allen Werten; Rundreise erhält Anschlüsse', () => {
  const alt = {
    formatVersion: 1, meta: { name: 'Alt' }, connections: [{ id: 'c-1', von: 'd-1', nach: 'd-2', port: 102, protokoll: 'TCP' }],
    devices: [
      { id: 'd-1', name: 'A', ip: '10.0.0.1', maske: 24, gateway: '10.0.0.254', zone: 'Z', ports: [S7], ausgangsports: [RDP], x: 0, y: 0 },
      { id: 'd-2', name: 'B', ip: '10.0.0.2', ports: [S7], x: 0, y: 0 },
    ],
  };
  const p = parseProject(JSON.stringify(alt)).project;
  const a = p.devices[0];
  assert.deepEqual(a.anschluesse.map((x) => [x.name, x.ip, x.maske, x.gateway, x.zone, x.ports.length, x.ausgangsports.length]), [['X1', '10.0.0.1', 24, '10.0.0.254', 'Z', 1, 1]]);
  assert.equal(p.connections[0].vonAnschluss, a.anschluesse[0].id);

  const { ipc } = ipcUndRoboter();
  const q = ipcUndRoboter().p;
  const zurueck = parseProject(serializeProject(q)).project;
  assert.deepEqual(zurueck.devices.map((d) => d.anschluesse.map((x) => x.ip)), q.devices.map((d) => d.anschluesse.map((x) => x.ip)));
  assert.ok(ipc);
});

test('Datei: ungültige Anschluss-IDs an Verbindungen werden zum ersten Anschluss', () => {
  const { p, ipc, robo } = ipcUndRoboter();
  const roh = JSON.parse(serializeProject(p));
  roh.connections.push({ id: 'c-9', von: robo, nach: ipc, vonAnschluss: 'x', nachAnschluss: 'y', port: 502, protokoll: 'TCP' });
  const q = parseProject(JSON.stringify(roh)).project;
  assert.equal(q.connections[0].nachAnschluss, q.devices.find((d) => d.id === ipc).anschluesse[0].id);
});

test('neuerAnschluss: Standardwerte', () => {
  const a = neuerAnschluss({}, 'X2');
  assert.deepEqual([a.name, a.ip, a.maske, a.gateway, a.zone, a.ports, a.ausgangsports], ['X2', '', null, '', '', [], []]);
});

test('schlageAnschluesseVor: Ziel-Anschluss mit dem Port, sonst im Netz der Quelle; Quelle im Netz des Ziels', () => {
  const { p, ipc, robo } = ipcUndRoboter();
  const d = p.devices.find((x) => x.id === ipc);
  const r = p.devices.find((x) => x.id === robo);
  const [x1, x2] = d.anschluesse;
  assert.equal(schlageAnschluesseVor(r, d, { port: 102, protokoll: 'TCP' }).nachAnschluss, x2.id, 'Port 102 bietet nur X2');
  assert.equal(schlageAnschluesseVor(r, d, { port: 3389, protokoll: 'TCP' }).nachAnschluss, x1.id, 'Port vor Netz');
  assert.equal(schlageAnschluesseVor(r, d).nachAnschluss, x2.id, 'ohne Port: gleiches Netz 192.168.125.0/24');
  assert.equal(schlageAnschluesseVor(d, r).vonAnschluss, x2.id, 'Quelle im Netz des Ziels');
  const fremd = { id: 'f', name: 'Fremd', ip: '10.9.9.9', maske: 8 };
  assert.equal(schlageAnschluesseVor(fremd, d).nachAnschluss, x1.id, 'nichts passt → erster');
});

test('portVorschlaege je Anschluss: Eingänge des Ziel-Anschlusses, Ausgänge des Quell-Anschlusses', () => {
  const { p, ipc, robo } = ipcUndRoboter();
  const d = p.devices.find((x) => x.id === ipc);
  const r = p.devices.find((x) => x.id === robo);
  assert.deepEqual(portVorschlaege(r, d, undefined, d.anschluesse[1].id).map((x) => x.port), [102]);
  assert.deepEqual(portVorschlaege(r, d).map((x) => x.port), [3389], 'ohne Angabe: erster Anschluss');
});
