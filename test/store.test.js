import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDevice, addConnection, removeDevice, updateDevice, FEHLER } from '../src/core/model.js';
import { createStore } from '../src/core/store.js';
import { STANDARD_POOL } from '../src/core/pool.js';

function fakeStorage() {
  const m = new Map();
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null };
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

test('Notfallkopie je Tab: Speichern in Tab B lässt die Kopie von Tab A stehen', () => {
  const storage = fakeStorage();
  const a = createStore({ storage }); const b = createStore({ storage });
  mitZweiGeraeten(a);
  b.apply((p) => addDevice(p, { name: 'Nur B' }));
  b.markSaved(); b.verwerfeNotfallkopie();
  assert.deepEqual(createStore({ storage }).holeNotfallkopie().devices.map((d) => d.name), ['A', 'B']);
});

test('Wiederherstellen übernimmt die Kopie: danach gibt es genau eine, die des neuen Tabs', () => {
  const storage = fakeStorage();
  mitZweiGeraeten(createStore({ storage }));
  const neu = createStore({ storage });
  const kopie = neu.holeNotfallkopie();
  neu.apply(() => kopie); neu.uebernehmeNotfallkopie();
  assert.equal([...storage.m.keys()].filter((k) => k.startsWith('netzplan.notfall')).length, 1);
  neu.markSaved();
  assert.equal(createStore({ storage }).holeNotfallkopie(), null);
});

test('Kopie der alten Version (ein Schlüssel für alle Tabs) wird noch angeboten und verworfen', () => {
  const storage = fakeStorage(); const alt = createStore({ storage });
  mitZweiGeraeten(alt);
  const [k] = [...storage.m.keys()]; storage.setItem('netzplan.notfall', storage.getItem(k)); storage.removeItem(k);
  const s = createStore({ storage });
  assert.equal(s.holeNotfallkopie().devices.length, 2);
  s.verwerfeNotfallkopie();
  assert.equal(storage.getItem('netzplan.notfall'), null);
});

test('Verwirft ein anderer Tab die Kopie eines noch offenen, schreibt der offene sie neu', () => {
  const storage = fakeStorage(); const a = createStore({ storage });
  mitZweiGeraeten(a);
  const b = createStore({ storage }); b.holeNotfallkopie(); b.verwerfeNotfallkopie();
  const [k] = ['egal']; a.speicherGeaendert(k); // fremder Schlüssel: nichts
  assert.equal(createStore({ storage }).holeNotfallkopie(), null);
  a.speicherGeaendert(a.kopieSchluessel);
  assert.equal(createStore({ storage }).holeNotfallkopie().devices.length, 2);
  a.markSaved(); a.speicherGeaendert(a.kopieSchluessel);
  assert.equal(createStore({ storage }).holeNotfallkopie(), null, 'gespeichert: keine Kopie');
});

test('Speicher voll: einmal melden, nach erfolgreicher Kopie erneut möglich', () => {
  const storage = fakeStorage(); const setItem = storage.setItem; let n = 0; let voll = true;
  storage.setItem = (k, v) => { if (voll) throw new Error('QuotaExceeded'); setItem(k, v); };
  const s = createStore({ storage, beiKopieFehler: () => { n += 1; } });
  mitZweiGeraeten(s); assert.equal(n, 1);
  voll = false; s.apply((p) => addDevice(p, { name: 'C' })); assert.equal(n, 1);
  voll = true; s.apply((p) => addDevice(p, { name: 'D' })); assert.equal(n, 2);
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
  s.setPool(setzeTyp(STANDARD_POOL, { name: 'Testpanel', ports: [{ port: 5900 }, { port: 102 }] }));
  const s2 = createStore({ storage });
  assert.ok(s2.get().pool.typen.some((t) => t.name === 'Testpanel'));
  storage.setItem('netzplan.pool', 'kaputt');
  assert.equal(createStore({ storage }).get().pool, STANDARD_POOL);
});
