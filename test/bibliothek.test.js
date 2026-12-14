import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STANDARD_POOL, parsePool, serializePool, setzeTyp, bildHinzufuegen, bildUmbenennen, bildEntfernen,
  fuehreZusammen, bilderAusProjekt, standardTypenBehalteBilder,
} from '../src/core/pool.js';
import { createProject, addDevice, updateDevice } from '../src/core/model.js';
import { createStore } from '../src/core/store.js';

// Erfundene Mini-Bilder (gültige data:-URLs, kein echter Bildinhalt nötig).
const ROT = 'data:image/png;base64,iVBORw0KGgoAAAA=';
const BLAU = 'data:image/png;base64,iVBORw0KGgoBBBB=';
const mitBild = (pool, name, bild) => bildHinzufuegen(pool, { name, bild });

test('Standard-Pool hat eine leere Bilderliste', () => {
  assert.deepEqual(STANDARD_POOL.bilder, []);
});

test('bildHinzufuegen: neu, gleicher Inhalt unverändert, gleicher Name anderer Inhalt → „Name (2)“', () => {
  let p = mitBild(STANDARD_POOL, 'Logo', ROT);
  assert.deepEqual(p.bilder, [{ name: 'Logo', bild: ROT }]);
  assert.equal(mitBild(p, 'Anderer Name', ROT), p);
  p = mitBild(p, 'Logo', BLAU);
  assert.deepEqual(p.bilder.map((b) => b.name), ['Logo', 'Logo (2)']);
  assert.equal(mitBild(p, 'X', 'kein bild'), p, 'ungültiges Bild wird ignoriert');
});

test('bildUmbenennen und bildEntfernen; entferntes Bild bleibt am Typ', () => {
  let p = mitBild(STANDARD_POOL, 'Logo', ROT);
  p = setzeTyp(p, { name: 'Mein Gerät', symbol: ROT, ports: [] });
  assert.equal(bildUmbenennen(p, 'Logo', '').error !== undefined, true);
  p = mitBild(p, 'Zweites', BLAU);
  assert.ok(bildUmbenennen(p, 'Logo', 'Zweites').error, 'Name schon vergeben');
  p = bildUmbenennen(p, 'Logo', 'Firmenlogo');
  assert.deepEqual(p.bilder.map((b) => b.name), ['Firmenlogo', 'Zweites']);
  p = bildEntfernen(p, 'Firmenlogo');
  assert.deepEqual(p.bilder.map((b) => b.name), ['Zweites']);
  assert.equal(p.typen.find((t) => t.name === 'Mein Gerät').symbol, ROT);
});

test('serializePool/parsePool: Bilder reisen mit, Typ-Bilder werden ergänzt, alte Pools ohne Bilder laden', () => {
  let p = setzeTyp(STANDARD_POOL, { name: 'Mein Gerät', symbol: ROT, ports: [] });
  p = mitBild(p, 'Logo', BLAU);
  const zurueck = parsePool(serializePool(p));
  assert.deepEqual(zurueck.bilder, [{ name: 'Logo', bild: BLAU }, { name: 'Mein Gerät', bild: ROT }]);
  const alt = JSON.stringify({ formatVersion: STANDARD_POOL.formatVersion, typen: [{ name: 'A', ports: [{ port: 102 }] }] });
  assert.deepEqual(parsePool(alt).bilder, []);
  const kaputt = JSON.stringify({ ...JSON.parse(alt), bilder: [{ name: 'gut', bild: ROT }, { name: 'schlecht', bild: 'x' }, 7] });
  assert.deepEqual(parsePool(kaputt).bilder, [{ name: 'gut', bild: ROT }]);
});

test('fuehreZusammen: neues dazu, identisches überspringen, Namenskonflikt → „Name (2)“, zweimal = nichts doppelt', () => {
  let eigen = setzeTyp(STANDARD_POOL, { name: 'Robo', symbol: 'roboter', ports: [{ port: 502 }] });
  eigen = mitBild(eigen, 'Logo', ROT);
  let fremd = setzeTyp({ ...STANDARD_POOL, typen: [], bilder: [] }, { name: 'Robo', symbol: 'roboter', ports: [{ port: 503 }] });
  fremd = setzeTyp(fremd, { name: 'NAS Halle', symbol: 'nas', ports: [{ port: 445 }] });
  fremd = mitBild(fremd, 'Logo', ROT);
  fremd = mitBild(fremd, 'Fremdes Logo', BLAU);

  const r = fuehreZusammen(eigen, fremd);
  assert.deepEqual([r.typen, r.bilder, r.uebersprungen], [2, 1, 1]);
  assert.ok(r.pool.typen.some((t) => t.name === 'Robo (2)' && t.ports[0].port === 503));
  assert.ok(r.pool.typen.some((t) => t.name === 'NAS Halle'));
  assert.equal(r.pool.typen.find((t) => t.name === 'Robo').ports[0].port, 502, 'eigener Typ unverändert');

  const nochmal = fuehreZusammen(r.pool, fremd);
  assert.deepEqual([nochmal.typen, nochmal.bilder], [0, 0]);
  assert.equal(nochmal.pool.typen.length, r.pool.typen.length);
});

test('bilderAusProjekt übernimmt eigene Bilder der Geräte (Name = Gerätename), eingebaute nicht', () => {
  let p = createProject();
  let id;
  ({ project: p, id } = addDevice(p, { name: 'Kamera Tor' }));
  p = updateDevice(p, id, { symbol: BLAU });
  ({ project: p } = addDevice(p, { name: 'SPS', symbol: 'sps' }));
  const r = bilderAusProjekt(STANDARD_POOL, p);
  assert.equal(r.anzahl, 1);
  assert.deepEqual(r.pool.bilder, [{ name: 'Kamera Tor', bild: BLAU }]);
  assert.equal(bilderAusProjekt(r.pool, p).anzahl, 0);
});

test('standardTypenBehalteBilder setzt Typen zurück, eigene Bilder bleiben', () => {
  let p = setzeTyp(STANDARD_POOL, { name: 'Eigen', ports: [] });
  p = mitBild(p, 'Logo', ROT);
  const r = standardTypenBehalteBilder(p);
  assert.deepEqual(r.typen, STANDARD_POOL.typen);
  assert.deepEqual(r.bilder, [{ name: 'Logo', bild: ROT }]);
});

test('store.setPool meldet vollen Browserspeicher, der Pool gilt im Fenster trotzdem', () => {
  const voll = { getItem: () => null, setItem() { throw new Error('QuotaExceededError'); }, removeItem() {} };
  const s = createStore({ storage: voll });
  const p = mitBild(STANDARD_POOL, 'Logo', ROT);
  assert.deepEqual(s.setPool(p), { gespeichert: false });
  assert.equal(s.get().pool, p);
  const ok = createStore({ storage: { getItem: () => null, setItem() {}, removeItem() {} } });
  assert.deepEqual(ok.setPool(p), { gespeichert: true });
});

// ---- Gerätetypen mit Anschlüssen (0.8) ----
import { anschluesseFuerTyp, portsFuerTyp } from '../src/core/pool.js';

const IPC_TYP = { name: 'Roboterzelle IPC', symbol: 'pc', anschluesse: [
  { name: 'X1', ports: [{ port: 3389 }] },
  { name: 'X2', ports: [{ port: 502, bezeichnung: 'Modbus' }], ausgangsports: [{ port: 102 }] },
] };

test('Typ mit mehreren Anschlüssen: speichern, Ports je Anschluss geprüft, Spiegel = X1', () => {
  const p = setzeTyp(STANDARD_POOL, IPC_TYP);
  const t = p.typen.find((x) => x.name === 'Roboterzelle IPC');
  assert.deepEqual(t.anschluesse.map((a) => [a.name, a.ports.map((x) => x.port), a.ausgangsports.map((x) => x.port)]), [['X1', [3389], []], ['X2', [502], [102]]]);
  assert.equal(t.anschluesse[0].ports[0].bezeichnung, 'RDP', 'bekannter Dienstname ergänzt');
  assert.deepEqual(portsFuerTyp(p, 'Roboterzelle IPC').map((x) => x.port), [3389], 'Altfunktion liefert X1');
  assert.ok(setzeTyp(STANDARD_POOL, { name: 'Kaputt', anschluesse: [{ name: 'X1', ports: [{ port: 0 }] }] }).error);
});

test('anschluesseFuerTyp: Typ ohne Anschlüsse (alt, AutoRules) → X1 aus seinen Ports; unbekannter Typ → []', () => {
  assert.deepEqual(anschluesseFuerTyp(STANDARD_POOL, 'SPS').map((a) => [a.name, a.ports.map((x) => x.port)]), [['X1', [102]]]);
  assert.deepEqual(anschluesseFuerTyp(STANDARD_POOL, 'Gibt es nicht'), []);
  const p = setzeTyp(STANDARD_POOL, IPC_TYP);
  assert.deepEqual(anschluesseFuerTyp(p, 'Roboterzelle IPC').map((a) => a.name), ['X1', 'X2']);
});

test('Bibliothek-Rundreise und Zusammenführen berücksichtigen Anschlüsse', () => {
  const p = setzeTyp(STANDARD_POOL, IPC_TYP);
  const zurueck = parsePool(serializePool(p));
  assert.deepEqual(anschluesseFuerTyp(zurueck, 'Roboterzelle IPC').map((a) => a.ports.map((x) => x.port)), [[3389], [502]]);
  const anders = setzeTyp(STANDARD_POOL, { ...IPC_TYP, anschluesse: [IPC_TYP.anschluesse[0]] });
  const r = fuehreZusammen(p, anders);
  assert.ok(r.pool.typen.some((t) => t.name === 'Roboterzelle IPC (2)'), 'anderer Anschluss-Aufbau = anderer Inhalt');
});
