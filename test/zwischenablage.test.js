import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProject, addDevice, addConnection } from '../src/core/model.js';
import { kopiere, leseKopie, fuegeEin, alsText, KENNUNG } from '../src/core/zwischenablage.js';

// SPS ← Roboter (X1 102, X2 502 von der Kamera), Kamera → Roboter X2.
function zelle() {
  let p = createProject({ name: 'Halle 1' });
  const neu = (f) => { const r = addDevice(p, f); p = r.project; return r.id; };
  const sps = neu({ name: 'SPS', typ: 'SPS', ip: '10.0.0.1', x: 40, y: 40 });
  const robo = neu({ name: 'Roboter', typ: 'KUKA', x: 300, y: 40, anschluesse: [{ name: 'X1', ip: '10.0.0.2' }, { name: 'X2', ip: '192.168.1.2' }] });
  const kamera = neu({ name: 'Kamera', typ: 'Cam', ip: '192.168.1.3', x: 300, y: 250, symbol: 'kamera' });
  const [x1, x2] = p.devices.find((d) => d.id === robo).anschluesse.map((a) => a.id);
  const verb = (f) => { const r = addConnection(p, f); assert.ok(!r.error, r.error); p = r.project; };
  verb({ von: sps, nach: robo, nachAnschluss: x1, port: 102, zweck: 'Steuerung' });
  verb({ von: kamera, nach: robo, nachAnschluss: x2, port: 502, protokoll: 'UDP', zweck: 'Bild' });
  return { p, sps, robo, kamera, x1, x2 };
}
const ueberText = (k) => leseKopie(JSON.stringify(k));
const geraet = (p, name) => p.devices.find((d) => d.name === name);

test('Zweiter Roboter in derselben Anlage: Verbindungen zu SPS und Kamera bleiben, IPs leer, Name nummeriert', () => {
  const { p, sps, kamera, robo } = zelle();
  const r = fuegeEin(p, ueberText(kopiere(p, [robo])));
  const neu = geraet(r.project, 'Roboter 2');
  assert.deepEqual(r.ids, [neu.id]);
  assert.deepEqual(neu.anschluesse.map((a) => [a.name, a.ip]), [['X1', ''], ['X2', '']]);
  assert.equal(neu.ip, '');
  assert.deepEqual([neu.x, neu.y], [330, 70]);
  const c = r.project.connections.filter((x) => x.nach === neu.id);
  assert.deepEqual(c.map((x) => [x.von, x.port, x.nachAnschluss]).sort(), [[kamera, 502, neu.anschluesse[1].id], [sps, 102, neu.anschluesse[0].id]].sort());
  assert.deepEqual(r.bericht, { geraete: 1, verbindungen: 2, weggelassen: 0, ipsGeleert: 2, hostnamenGeleert: 0 });
  // noch einmal einfügen: nicht auf denselben Platz, Name 3
  const r2 = fuegeEin(r.project, ueberText(kopiere(p, [robo])));
  assert.deepEqual([geraet(r2.project, 'Roboter 3').x, geraet(r2.project, 'Roboter 3').y], [360, 100]);
});

test('Ganze Zelle in eine andere Anlage: IPs und Namen bleiben, Verbindungen untereinander mit, Farben übernommen', () => {
  const { p, sps, robo, kamera } = zelle();
  const kopie = ueberText(kopiere(p, [sps, robo, kamera]));
  const leer = createProject({ name: 'Halle 2' });
  const r = fuegeEin(leer, kopie);
  assert.deepEqual(r.project.devices.map((d) => [d.name, d.ip, d.x, d.y]), [['SPS', '10.0.0.1', 40, 40], ['Roboter', '10.0.0.2', 300, 40], ['Kamera', '192.168.1.3', 300, 250]]);
  assert.equal(geraet(r.project, 'Kamera').symbol, 'kamera');
  assert.equal(r.project.connections.length, 2);
  assert.deepEqual(r.project.zweckFarben, p.zweckFarben);
  assert.ok(r.project.devices.every((d) => !p.devices.some((x) => x.id === d.id)), 'neue IDs');
  // Anlage mit Geräten: darunter eingefügt, eigene Farben haben Vorrang
  let andere = addDevice({ ...createProject(), zweckFarben: { Bild: '#000000' } }, { name: 'Server', x: 500, y: 600 }).project;
  andere = fuegeEin(andere, kopie).project;
  assert.ok(geraet(andere, 'SPS').y >= 600 + 80, String(geraet(andere, 'SPS').y));
  assert.equal(andere.zweckFarben.Bild, '#000000');
  assert.equal(andere.zweckFarben.Steuerung, p.zweckFarben.Steuerung);
});

test('Partner in der anderen Anlage: Gerät gleichen Namens bekommt die Verbindung, sonst fällt sie weg', () => {
  const { p, robo } = zelle();
  const kopie = ueberText(kopiere(p, [robo]));
  assert.deepEqual(kopie.partner.map((d) => d.name).sort(), ['Kamera', 'SPS']);
  const ziel = addDevice(createProject(), { name: 'SPS', ip: '10.9.9.9' });
  const r = fuegeEin(ziel.project, kopie);
  assert.deepEqual(r.bericht, { geraete: 1, verbindungen: 1, weggelassen: 1, ipsGeleert: 0, hostnamenGeleert: 0 });
  assert.equal(r.project.connections[0].von, ziel.id);
  assert.deepEqual(Object.keys(r.project.zweckFarben), ['Steuerung'], 'Farbe der weggefallenen Verwendung nicht übernommen');
});

test('leseKopie: fremder Text, leere Auswahl und kaputte Daten', () => {
  const { p, robo } = zelle();
  assert.equal(kopiere(p, []), null);
  for (const t of ['hallo', '{}', JSON.stringify({ kennung: KENNUNG, devices: [] }), JSON.stringify(createProject())]) assert.match(leseKopie(t).error, /keine kopierten/);
  assert.match(leseKopie(JSON.stringify({ ...kopiere(p, [robo]), formatVersion: 99 })).error, /neueren Version/);
  const k = kopiere(p, [robo]);
  k.connections.push({ von: 'gibts-nicht', nach: robo, port: 1 });
  assert.equal(leseKopie(JSON.stringify(k)).connections.length, 2);
  assert.deepEqual(fuegeEin(p, leseKopie('x')), { error: leseKopie('x').error });
});

test('alsText: eine Zeile je Anschluss, Tab-getrennt', () => {
  const { p, robo } = zelle();
  assert.equal(alsText(kopiere(p, [robo])), 'Name\tTyp\tHostname\tAnschluss\tIP\tZone\tBemerkung\r\nRoboter\tKUKA\t\tX1\t10.0.0.2\t\t\r\nRoboter\tKUKA\t\tX2\t192.168.1.2\t\t');
});
