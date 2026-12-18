import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rundPfad, schwungVerlauf } from '../src/core/linienform.js';

const zahlen = (d) => d.match(/-?\d+(\.\d+)?/g).map(Number);

test('rundPfad: Ecke wird zum Bogen mit dem Radius', () => {
  assert.equal(rundPfad([[0, 0], [100, 0], [100, 100]], 10), 'M0,0 L90,0 Q100,0 100,10 L100,100');
});

test('rundPfad: Radius höchstens die halbe Länge der anliegenden Stücke', () => {
  assert.equal(rundPfad([[0, 0], [100, 0], [100, 100]], 80), 'M0,0 L50,0 Q100,0 100,50 L100,100');
  // Kurzes Mittelstück (8 px): beide Bögen je höchstens 4 px, sie überschneiden sich nicht.
  const d = rundPfad([[0, 0], [50, 0], [50, 8], [100, 8]], 10);
  assert.equal(d, 'M0,0 L46,0 Q50,0 50,4 L50,4 Q50,8 54,8 L100,8');
});

test('rundPfad: gerade Linie ohne Ecke', () => {
  assert.equal(rundPfad([[0, 0], [100, 0]], 10), 'M0,0 L100,0');
});

test('schwungVerlauf: von der rechten Seite der Quelle zur linken Seite des Ziels, waagerecht hinaus', () => {
  const a = { x: 0, y: 0, w: 100, h: 50 }; const b = { x: 300, y: 150, w: 100, h: 50 };
  const v = schwungVerlauf(a, b, 0, 24);
  assert.match(v.pfad, /^M100,25 C/);
  const [x0, y0, c1x, c1y, c2x, c2y, x3, y3] = zahlen(v.pfad);
  assert.deepEqual([x0, y0, x3, y3], [100, 25, 300, 175]);
  assert.ok(c1x > x0 && c1y === y0, 'erste Tangente waagerecht nach rechts');
  assert.ok(c2x < x3 && c2y === y3, 'letzte Tangente waagerecht ins Ziel');
  assert.deepEqual(v.punkte[0], [100, 25]);
  assert.deepEqual(v.punkte.at(-1), [300, 175]);
  assert.equal(v.punkte.length, 25);
  assert.deepEqual([v.lx, v.ly], [200, 100], 'Beschriftung in der Kurvenmitte');
});

test('schwungVerlauf: übereinander → unten heraus, oben hinein; Andockpunkt wird genutzt', () => {
  const a = { x: 0, y: 0, w: 100, h: 50 }; const b = { x: 20, y: 300, w: 100, h: 50 };
  const [x0, y0, , c1y, , c2y, , y3] = zahlen(schwungVerlauf(a, b).pfad);
  assert.deepEqual([x0, y0, y3], [50, 50, 300]);
  assert.ok(c1y > y0 && c2y < y3);
  const mitAndock = schwungVerlauf({ ...a, andock: { x: 100, y: 10, richtung: 0 } }, b, 0, 30);
  const z = zahlen(mitAndock.pfad);
  assert.deepEqual([z[0], z[1]], [100, 10]);
  assert.ok(z[2] >= 130 && z[3] === 10, 'mindestens knick weit waagerecht hinaus');
});

test('schwungVerlauf: Ziel hinter der Quelle (Andockpunkte) → endlich, Tangente zeigt ins Ziel', () => {
  const a = { x: 300, y: 0, w: 100, h: 50, andock: { x: 400, y: 25, richtung: 0 } };
  const b = { x: 0, y: 200, w: 100, h: 50, andock: { x: 0, y: 225, richtung: 2 } };
  const z = zahlen(schwungVerlauf(a, b, 0, 24).pfad);
  assert.ok(z.every(Number.isFinite));
  assert.ok(z[2] > 400, 'rechts heraus');
  assert.ok(z[4] < 0, 'von links ins Ziel');
});

test('schwungVerlauf: Versatz trennt Hin- und Rückweg', () => {
  const a = { x: 0, y: 0, w: 100, h: 50 }; const b = { x: 300, y: 0, w: 100, h: 50 };
  const hin = zahlen(schwungVerlauf(a, b, 7).pfad); const rueck = zahlen(schwungVerlauf(b, a, 7).pfad);
  assert.notEqual(hin[1], rueck.at(-1));
});
