import { test } from 'node:test';
import assert from 'node:assert/strict';
import { umgehePunkte, ABSTAND } from '../src/core/linienfuehrung.js';

const kasten = (x, y, w = 100, h = 50) => ({ x, y, w, h });
const rechtwinklig = (p) => p.slice(1).every(([x, y], i) => x === p[i][0] || y === p[i][1]);
// Schneidet ein Stück das Innere eines Rechtecks?
const schneidet = (a, b, q) => {
  const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])];
  const [y0, y1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
  return x1 > q.x && x0 < q.x + q.w && y1 > q.y && y0 < q.y + q.h && (x0 !== x1 ? y0 > q.y && y0 < q.y + q.h : x0 > q.x && x0 < q.x + q.w);
};
const trifft = (punkte, q) => punkte.slice(1).some((p, i) => schneidet(punkte[i], p, q));

test('Ohne Hindernis: gerade waagerechte Linie von Rand zu Rand', () => {
  const a = kasten(0, 0); const b = kasten(400, 0);
  const k = umgehePunkte(a, b, [a, b]);
  assert.deepEqual(k.punkte, [[100, 25], [400, 25]]);
  assert.deepEqual([k.lx, k.ly], [250, 25]);
});

test('Gerät dazwischen: Linie weicht aus, bleibt rechtwinklig, Abstand zum Hindernis', () => {
  const a = kasten(0, 0); const c = kasten(250, -10, 100, 70); const b = kasten(500, 0);
  const k = umgehePunkte(a, b, [a, c, b]);
  assert.ok(rechtwinklig(k.punkte), JSON.stringify(k.punkte));
  const gross = { x: c.x - ABSTAND + 1, y: c.y - ABSTAND + 1, w: c.w + 2 * ABSTAND - 2, h: c.h + 2 * ABSTAND - 2 };
  assert.ok(!trifft(k.punkte, gross), JSON.stringify(k.punkte));
  assert.ok(!trifft(k.punkte, a) && !trifft(k.punkte, b), 'nicht quer durch Quelle oder Ziel');
  const aufRand = ([x, y], q) => ((x === q.x || x === q.x + q.w) && y >= q.y && y <= q.y + q.h) || ((y === q.y || y === q.y + q.h) && x >= q.x && x <= q.x + q.w);
  assert.ok(aufRand(k.punkte[0], a) && aufRand(k.punkte.at(-1), b), JSON.stringify(k.punkte));
  assert.ok(k.punkte.length <= 6, 'wenige Ecken');
});

test('Ziel hinter einer Wand aus Geräten: Weg führt außen herum', () => {
  const a = kasten(0, 100);
  const wand = [0, 60, 120, 180, 240].map((y) => kasten(250, y, 100, 50));
  const b = kasten(500, 100);
  const k = umgehePunkte(a, b, [a, ...wand, b]);
  assert.ok(rechtwinklig(k.punkte));
  for (const w of wand) assert.ok(!trifft(k.punkte, w), JSON.stringify(k.punkte));
});

test('Hin und zurück mit Versatz: getrennte Anschlüsse', () => {
  const a = kasten(0, 0); const b = kasten(300, 200);
  const hin = umgehePunkte(a, b, [a, b], 7);
  const rueck = umgehePunkte(b, a, [a, b], 7);
  assert.notDeepEqual(hin.punkte[0], rueck.punkte.at(-1));
  assert.notDeepEqual(hin.punkte.at(-1), rueck.punkte[0]);
});

test('Überlappende Kästen: Rückfall ohne Fehler', () => {
  const a = kasten(0, 0); const b = kasten(50, 20);
  const k = umgehePunkte(a, b, [a, b]);
  assert.ok(k.punkte.length >= 2);
});

test('30 Geräte, 45 Pfeile: Linienführung bleibt schnell und trifft keine fremden Geräte', () => {
  const kaesten = [];
  for (let i = 0; i < 6; i += 1) for (let j = 0; j < 5; j += 1) kaesten.push(kasten(i * 280, j * 140, 160, 68));
  const start = performance.now();
  let n = 0;
  for (let k = 0; k < 45; k += 1) {
    const a = kaesten[(k * 7) % 30]; const b = kaesten[(k * 11 + 3) % 30];
    if (a === b) continue;
    const r = umgehePunkte(a, b, kaesten);
    n += 1;
    assert.ok(rechtwinklig(r.punkte));
    for (const q of kaesten) if (q !== a && q !== b) assert.ok(!trifft(r.punkte, q), `Pfeil ${k} trifft Gerät`);
  }
  const dauer = performance.now() - start;
  assert.ok(dauer < 3000, `${n} Wege in ${Math.round(dauer)} ms`);
});
