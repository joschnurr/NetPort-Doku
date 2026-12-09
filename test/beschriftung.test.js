import { test } from 'node:test';
import assert from 'node:assert/strict';
import { platziereBeschriftungen } from '../src/core/beschriftung.js';
import { umgehePunkte } from '../src/core/linienfuehrung.js';
import { kantenPunkte } from '../src/core/geometry.js';

const S = { breite: 60, hoehe: 18 };
const rechteck = (p, s) => ({ x0: p.lx - s.breite / 2, x1: p.lx + s.breite / 2, y0: p.ly - s.hoehe / 2, y1: p.ly + s.hoehe / 2 });
const ueber = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const aufLinie = (p, punkte) => punkte.slice(1).some((b, i) => {
  const a = punkte[i];
  return Math.abs((b[0] - a[0]) * (p.ly - a[1]) - (b[1] - a[1]) * (p.lx - a[0])) < 1e-6
    && p.lx >= Math.min(a[0], b[0]) - 1e-6 && p.lx <= Math.max(a[0], b[0]) + 1e-6 && p.ly >= Math.min(a[1], b[1]) - 1e-6 && p.ly <= Math.max(a[1], b[1]) + 1e-6;
});

test('Freie Bahn: Beschriftung bleibt an ihrer bevorzugten Stelle', () => {
  const v = { punkte: [[0, 0], [400, 0]], lx: 200, ly: 0 };
  assert.deepEqual(platziereBeschriftungen([v], [S], []), [{ lx: 200, ly: 0 }]);
});

test('Zwei Pfeile kreuzen sich in der Mitte: Beschriftungen weichen auf ihrer Linie aus', () => {
  const a = { punkte: [[0, 100], [400, 100]], lx: 200, ly: 100 };
  const b = { punkte: [[200, 0], [200, 400]], lx: 200, ly: 100 };
  const [pa, pb] = platziereBeschriftungen([a, b], [S, S], []);
  assert.ok(!ueber(rechteck(pa, S), rechteck(pb, S)), JSON.stringify([pa, pb]));
  assert.ok(aufLinie(pa, a.punkte) && aufLinie(pb, b.punkte), 'jede bleibt auf ihrer Linie');
});

test('Parallele Pfeile mit gleicher Mitte (Hin und Rück): keine Überlappung', () => {
  const quelle = { x: 0, y: 0, w: 160, h: 52 }; const ziel = { x: 400, y: 0, w: 160, h: 52 };
  const hin = kantenPunkte(quelle, ziel, 7); const rueck = kantenPunkte(ziel, quelle, 7);
  const v = [hin, rueck].map((k) => ({ punkte: [[k.x1, k.y1], [k.x2, k.y2]], lx: k.lx, ly: k.ly }));
  const p = platziereBeschriftungen(v, [S, S], [quelle, ziel]);
  assert.ok(!ueber(rechteck(p[0], S), rechteck(p[1], S)), JSON.stringify(p));
});

test('Beschriftung meidet Geräte', () => {
  const geraet = { x: 170, y: -20, w: 60, h: 40 };
  const v = { punkte: [[0, 0], [400, 0]], lx: 200, ly: 0 };
  const [p] = platziereBeschriftungen([v], [S], [geraet]);
  assert.ok(!ueber(rechteck(p, S), { x0: 170, x1: 230, y0: -20, y1: 20 }), JSON.stringify(p));
});

test('Viele Pfeile in eine Richtung (Fächer zu einem Ziel): keine zwei Schilder überlappen', () => {
  const ziel = { x: 600, y: 300, w: 160, h: 52 };
  const quellen = Array.from({ length: 8 }, (_, i) => ({ x: 0, y: i * 80, w: 160, h: 52 }));
  const alle = [...quellen, ziel];
  const v = quellen.map((q) => umgehePunkte(q, ziel, alle));
  const s = v.map((_, i) => ({ breite: 50 + i * 6, hoehe: 18 }));
  const p = platziereBeschriftungen(v, s, alle);
  for (let i = 0; i < p.length; i += 1) for (let j = i + 1; j < p.length; j += 1) assert.ok(!ueber(rechteck(p[i], s[i]), rechteck(p[j], s[j])), `${i}/${j}`);
});

// Kreuzt das Schild eine Linie (Stück schneidet das Rechteck)?
const kreuzt = (r, punkte) => punkte.slice(1).some((b, i) => {
  const a = punkte[i];
  if (a[1] === b[1]) return a[1] > r.y0 && a[1] < r.y1 && Math.max(a[0], b[0]) > r.x0 && Math.min(a[0], b[0]) < r.x1;
  return a[0] > r.x0 && a[0] < r.x1 && Math.max(a[1], b[1]) > r.y0 && Math.min(a[1], b[1]) < r.y1;
});

test('Beschriftung kreuzt keine fremde Pfeillinie: rutscht von der Kreuzung weg', () => {
  const a = { punkte: [[0, 100], [400, 100]], lx: 200, ly: 100 };
  const fremd = { punkte: [[200, 0], [200, 400]], lx: 200, ly: 350 };
  const [pa] = platziereBeschriftungen([a, fremd], [S, { breite: 30, hoehe: 18 }], []);
  assert.ok(!kreuzt(rechteck(pa, S), fremd.punkte), JSON.stringify(pa));
  assert.ok(aufLinie(pa, a.punkte));
});

test('Gitter aus Pfeilen: keine Beschriftung liegt auf einer fremden Linie, keine Überlappung', () => {
  const waag = [100, 200, 300].map((y) => ({ punkte: [[0, y], [600, y]], lx: 300, ly: y }));
  const senk = [150, 300, 450].map((x) => ({ punkte: [[x, 0], [x, 400]], lx: x, ly: 200 }));
  const alle = [...waag, ...senk];
  const s = alle.map(() => ({ breite: 50, hoehe: 18 }));
  const p = platziereBeschriftungen(alle, s, []);
  p.forEach((q, i) => {
    alle.forEach((v, j) => { if (i !== j) assert.ok(!kreuzt(rechteck(q, s[i]), v.punkte), `Schild ${i} kreuzt Linie ${j}`); });
    for (let j = i + 1; j < p.length; j += 1) assert.ok(!ueber(rechteck(q, s[i]), rechteck(p[j], s[j])));
  });
});
