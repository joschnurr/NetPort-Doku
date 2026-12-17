import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STUFEN, leseDarstellung, darstellungsWahl, setzeDarstellung, darstellungsWerte, zeigtBemerkung } from '../src/core/darstellung.js';
import { createProject } from '../src/core/model.js';
import { parseProject, serializeProject } from '../src/core/io.js';

test('Stufen: Rahmen 0,8/1,2/2,2 und Linien 1,0/1,6/2,6', () => {
  assert.deepEqual(STUFEN.rahmen, { duenn: 0.8, normal: 1.2, kraeftig: 2.2 });
  assert.deepEqual(STUFEN.linie, { duenn: 1.0, normal: 1.6, kraeftig: 2.6 });
});

test('Ohne Angabe ist alles normal', () => {
  const p = createProject();
  assert.deepEqual(darstellungsWahl(p), { rahmen: 'normal', linie: 'normal' });
  assert.deepEqual(darstellungsWerte(p), { rahmen: 1.2, linie: 1.6, spitze: 12.8 });
});

test('setzeDarstellung ändert nur das Angegebene, unverändert → dasselbe Objekt', () => {
  const p = createProject();
  const q = setzeDarstellung(p, { linie: 'kraeftig' });
  assert.notEqual(q, p);
  assert.deepEqual(darstellungsWahl(q), { rahmen: 'normal', linie: 'kraeftig' });
  assert.equal(setzeDarstellung(q, { linie: 'kraeftig' }), q);
  assert.equal(setzeDarstellung(p, { rahmen: 'normal' }), p);
});

test('Pfeilspitze wächst mit der Linie, aber nicht linear', () => {
  const w = (linie) => darstellungsWerte(setzeDarstellung(createProject(), { linie })).spitze;
  assert.ok(w('duenn') < 12.8 && w('duenn') > 9);
  assert.ok(w('kraeftig') > 12.8 && w('kraeftig') < 17);
});

test('leseDarstellung: Unsinn wird normal, kein Objekt → undefined', () => {
  assert.equal(leseDarstellung(undefined), undefined);
  assert.equal(leseDarstellung('dick'), undefined);
  assert.deepEqual(leseDarstellung({ rahmen: 'riesig', linie: 'duenn' }), { rahmen: 'normal', linie: 'duenn' });
});

test('Anlage-Datei: Darstellung reist mit, alte Dateien sind normal', () => {
  const p = setzeDarstellung(createProject({ name: 'A' }), { rahmen: 'kraeftig', linie: 'duenn' });
  const zurueck = parseProject(serializeProject(p)).project;
  assert.deepEqual(darstellungsWahl(zurueck), { rahmen: 'kraeftig', linie: 'duenn' });
  const alt = parseProject(JSON.stringify({ ...createProject({ name: 'B' }), darstellung: 42 })).project;
  assert.deepEqual(darstellungsWahl(alt), { rahmen: 'normal', linie: 'normal' });
});

test('Bemerkung anzeigen: aus als Vorgabe, reist mit der Datei, abgeschaltet fehlt das Feld', () => {
  const p = createProject({ name: 'A' });
  assert.equal(zeigtBemerkung(p), false);
  assert.equal(setzeDarstellung(p, { bemerkung: false }), p);
  const an = setzeDarstellung(p, { bemerkung: true });
  assert.equal(zeigtBemerkung(parseProject(serializeProject(an)).project), true);
  assert.equal(zeigtBemerkung(setzeDarstellung(an, { linie: 'duenn' })), true);
  assert.deepEqual(setzeDarstellung(an, { bemerkung: false }).darstellung, { rahmen: 'normal', linie: 'normal' });
});
