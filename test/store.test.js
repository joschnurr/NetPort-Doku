import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDevice, addConnection, removeDevice, updateDevice, FEHLER } from '../src/core/model.js';
import { createStore } from '../src/core/store.js';
import { STANDARD_POOL } from '../src/core/pool.js';

function fakeStorage() {
  const m = new Map();
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

function mitZweiGeraeten(store) {
  let a, b;
  store.apply((p) => { const r = addDevice(p, { name: 'A' }); a = r.id; return r; });
  store.apply((p) => { const r = addDevice(p, { name: 'B' }); b = r.id; return r; });
  return { a, b };
}

test('Startzustand: leeres Projekt, Standard-Pool, keine Auswahl', () => {
  const s = createStore({ storage: fakeStorage() });
  assert.deepEqual(s.get().project.devices, []);
  assert.equal(s.get().pool, STANDARD_POOL);
  assert.equal(s.get().auswahl, null);
  assert.equal(s.canUndo(), false);
});

test('apply, undo, redo', () => {
  const s = createStore({ storage: fakeStorage() });
  mitZweiGeraeten(s);
  assert.equal(s.get().project.devices.length, 2);
  s.undo();
  assert.equal(s.get().project.devices.length, 1);
  assert.ok(s.canRedo());
  s.redo();
  assert.equal(s.get().project.devices.length, 2);
  s.apply((p) => updateDevice(p, p.devices[0].id, { name: 'X' }));
  assert.equal(s.canRedo(), false);
});

test('apply mit Fehler ändert nichts und erzeugt keinen Undo-Schritt', () => {
  const s = createStore({ storage: fakeStorage() });
  const { a } = mitZweiGeraeten(s);
  const vorher = s.get().project;
  const r = s.apply((p) => addConnection(p, { von: a, nach: a, port: 102 }));
  assert.equal(r.error, FEHLER.SELBST);
  assert.equal(s.get().project, vorher);
  s.undo();
  assert.equal(s.get().project.devices.length, 1);
});

test('Gerät mit Verbindungen löschen – Rückgängig holt beides zurück', () => {
  const s = createStore({ storage: fakeStorage() });
  const { a, b } = mitZweiGeraeten(s);
  s.apply((p) => addConnection(p, { von: a, nach: b, port: 102 }));
  s.setAuswahl({ art: 'device', id: a });
  s.apply((p) => removeDevice(p, a));
  assert.equal(s.get().project.connections.length, 0);
  assert.equal(s.get().auswahl, null);
  s.undo();
  assert.equal(s.get().project.devices.length, 2);
  assert.equal(s.get().project.connections.length, 1);
});

test('isDirty folgt Änderungen, markSaved und Rückgängig zum gespeicherten Stand', () => {
  const s = createStore({ storage: fakeStorage() });
  assert.equal(s.isDirty(), false);
  mitZweiGeraeten(s);
  assert.equal(s.isDirty(), true);
  s.markSaved();
  assert.equal(s.isDirty(), false);
  s.apply((p) => updateDevice(p, p.devices[0].id, { name: 'X' }));
  assert.equal(s.isDirty(), true);
  s.undo();
  assert.equal(s.isDirty(), false);
});

test('Notfallkopie wird geschrieben und gelesen', () => {
  const storage = fakeStorage();
  const s = createStore({ storage });
  mitZweiGeraeten(s);
  const s2 = createStore({ storage });
  assert.deepEqual(s2.holeNotfallkopie().devices.map((d) => d.name), ['A', 'B']);
  s2.verwerfeNotfallkopie();
  assert.equal(s2.holeNotfallkopie(), null);
});

test('Notfallkopie gibt es nur bei ungespeicherten Änderungen', () => {
  const storage = fakeStorage();
  const s = createStore({ storage });
  mitZweiGeraeten(s);
  // Öffnen/Neu: der Stand steht in einer Datei – keine Kopie, keine Frage beim nächsten Start.
  s.ersetzeProjekt(s.get().project);
  assert.equal(s.holeNotfallkopie(), null);
  s.apply((p) => updateDevice(p, p.devices[0].id, { name: 'X' }));
  assert.equal(s.holeNotfallkopie().devices[0].name, 'X');
  // Rückgängig bis zum gespeicherten Stand: wieder nichts Ungesichertes.
  s.undo();
  assert.equal(s.holeNotfallkopie(), null);
  s.redo();
  s.markSaved();
  assert.equal(s.holeNotfallkopie(), null);
});

test('Storage, das wirft, bringt den Store nicht zum Absturz', () => {
  const kaputt = { getItem() { throw new Error('gesperrt'); }, setItem() { throw new Error('voll'); }, removeItem() { throw new Error('x'); } };
  const s = createStore({ storage: kaputt });
  mitZweiGeraeten(s);
  assert.equal(s.holeNotfallkopie(), null);
  s.verwerfeNotfallkopie();
  assert.equal(s.get().project.devices.length, 2);
});

test('Listener wird je Änderung genau einmal gerufen, abmelden wirkt', () => {
  const s = createStore({ storage: fakeStorage() });
  let n = 0;
  const ab = s.subscribe(() => { n += 1; });
  mitZweiGeraeten(s);
  s.undo();
  s.setAuswahl(null);
  s.setPool(STANDARD_POOL);
  assert.equal(n, 5);
  s.apply(() => ({ error: 'x' }));
  assert.equal(n, 5);
  ab();
  s.redo();
  assert.equal(n, 5);
});

test('ersetzeProjekt setzt neuen Stand ohne Undo-Verlauf und als gespeichert', () => {
  const s = createStore({ storage: fakeStorage() });
  mitZweiGeraeten(s);
  const neu = { ...s.get().project, devices: [] };
  s.ersetzeProjekt(neu);
  assert.equal(s.get().project, neu);
  assert.equal(s.canUndo(), false);
  assert.equal(s.isDirty(), false);
});

test('Undo-Tiefe ist auf 100 begrenzt', () => {
  const s = createStore({ storage: fakeStorage() });
  for (let i = 0; i < 120; i += 1) s.apply((p) => addDevice(p, { name: `G${i}` }));
  let schritte = 0;
  while (s.canUndo()) { s.undo(); schritte += 1; }
  assert.equal(schritte, 100);
  assert.equal(s.get().project.devices.length, 20);
});

test('eigener Pool wird im Browser gemerkt und beim nächsten Start geladen', async () => {
  const { setzeTyp } = await import('../src/core/pool.js');
  const storage = fakeStorage();
  const s = createStore({ storage });
  s.setPool(setzeTyp(STANDARD_POOL, { name: 'ProControl', ports: [{ port: 5900 }, { port: 102 }] }));
  const s2 = createStore({ storage });
  assert.ok(s2.get().pool.typen.some((t) => t.name === 'ProControl'));
  storage.setItem('netzplan.pool', 'kaputt');
  assert.equal(createStore({ storage }).get().pool, STANDARD_POOL);
});
