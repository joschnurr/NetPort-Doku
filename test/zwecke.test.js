import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProject, addDevice, addConnection, updateConnection } from '../src/core/model.js';
import { parseProject, serializeProject } from '../src/core/io.js';
import { PALETTE, zweckListe, zweckFarbe, mitZweckFarben, setzeZweckFarbe, leseZweckFarben } from '../src/core/zwecke.js';

function zweiGeraete() {
  const a = addDevice(createProject(), { name: 'A' });
  const b = addDevice(a.project, { name: 'B' });
  return { p: b.project, a: a.id, b: b.id };
}

test('zweckListe: verwendete Zwecke ohne Leere und Doppelte, sortiert, getrimmt', () => {
  let { p, a, b } = zweiGeraete();
  for (const [port, zweck] of [[1, 'VPN'], [2, ' Fernwartung '], [3, ''], [4, 'VPN'], [5, 'Backup']]) {
    p = addConnection(p, { von: a, nach: b, port, zweck }).project;
  }
  assert.deepEqual(zweckListe(p), ['Backup', 'Fernwartung', 'VPN']);
});

test('neuer Zweck bekommt automatisch die nächste freie Palettenfarbe', () => {
  let { p, a, b } = zweiGeraete();
  p = addConnection(p, { von: a, nach: b, port: 1, zweck: 'VPN' }).project;
  p = addConnection(p, { von: a, nach: b, port: 2, zweck: 'Backup' }).project;
  p = addConnection(p, { von: a, nach: b, port: 3, zweck: 'VPN' }).project;
  assert.equal(zweckFarbe(p, 'VPN'), PALETTE[0]);
  assert.equal(zweckFarbe(p, 'Backup'), PALETTE[1]);
  assert.equal(zweckFarbe(p, ''), null);
});

test('Zweck ändern über updateConnection ergänzt die Farbe', () => {
  let { p, a, b } = zweiGeraete();
  const r = addConnection(p, { von: a, nach: b, port: 1 });
  p = updateConnection(r.project, r.id, { zweck: 'Visu' });
  assert.equal(zweckFarbe(p, 'Visu'), PALETTE[0]);
});

test('mitZweckFarben gibt dasselbe Objekt zurück, wenn nichts fehlt', () => {
  let { p, a, b } = zweiGeraete();
  p = addConnection(p, { von: a, nach: b, port: 1, zweck: 'VPN' }).project;
  assert.equal(mitZweckFarben(p), p);
});

test('selbst gewählte Farbe wird übersprungen, Palette läuft nach allen Farben von vorn', () => {
  let { p, a, b } = zweiGeraete();
  p = setzeZweckFarbe(p, 'Eigen', PALETTE[0].toUpperCase());
  p = addConnection(p, { von: a, nach: b, port: 1, zweck: 'Neu' }).project;
  assert.equal(zweckFarbe(p, 'Neu'), PALETTE[1]);
  for (let i = 0; i < PALETTE.length + 2; i += 1) p = addConnection(p, { von: a, nach: b, port: 10 + i, zweck: `Z${i}` }).project;
  assert.ok(zweckListe(p).every((z) => PALETTE.includes(zweckFarbe(p, z))));
});

test('setzeZweckFarbe prüft Zweck und Farbe', () => {
  const { p } = zweiGeraete();
  assert.ok(setzeZweckFarbe(p, '', '#112233').error);
  assert.ok(setzeZweckFarbe(p, 'VPN', 'rot').error);
  const neu = setzeZweckFarbe(p, ' VPN ', '#AABBCC');
  assert.equal(zweckFarbe(neu, 'VPN'), '#aabbcc');
  assert.equal(setzeZweckFarbe(neu, 'VPN', '#aabbcc'), neu);
});

test('Datei: Farben bleiben bei der Rundreise, ungültige fallen weg, alte Dateien bekommen Farben', () => {
  let { p, a, b } = zweiGeraete();
  p = addConnection(p, { von: a, nach: b, port: 1, zweck: 'VPN' }).project;
  p = setzeZweckFarbe(p, 'VPN', '#123456');
  assert.deepEqual(parseProject(serializeProject(p)).project, p);

  const alt = JSON.parse(serializeProject(p));
  delete alt.zweckFarben;
  assert.equal(zweckFarbe(parseProject(JSON.stringify(alt)).project, 'VPN'), PALETTE[0]);

  assert.deepEqual(leseZweckFarben({ VPN: '#12345', ' X ': '#ABCDEF', '': '#000000' }), { X: '#abcdef' });
  assert.deepEqual(leseZweckFarben(['#000000']), {});
});
