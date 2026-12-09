import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProject, addDevice, addConnection } from '../src/core/model.js';
import { geraetRechteck } from '../src/core/geometry.js';
import { ANORDNUNGEN, berechneAnordnung, ordneAn } from '../src/core/anordnung.js';
import { ladeSeite } from './helfer-ui.js';

// Internet → Router → Server → SPS 1/2, dazu Panel → SPS 1 und ein Gerät ohne Verbindung.
function anlage() {
  let p = createProject();
  const id = {};
  for (const [name, zone] of [['SPS 2', 'Anlage'], ['Internet', ''], ['Panel', 'Anlage'], ['Router', 'DMZ'], ['SPS 1', 'Anlage'], ['Server', 'Büro'], ['Drucker', 'Büro']]) {
    ({ project: p, id: id[name] } = addDevice(p, { name, typ: name.replace(/ \d$/, ''), zone, x: 40, y: 40 }));
  }
  for (const [von, nach, port] of [['Internet', 'Router', 443], ['Router', 'Server', 3389], ['Server', 'SPS 1', 102], ['Server', 'SPS 2', 102], ['Panel', 'SPS 1', 102], ['Server', 'SPS 1', 443]]) {
    ({ project: p } = addConnection(p, { von: id[von], nach: id[nach], port }));
  }
  return { p, id };
}

const ueberlappen = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

for (const [art] of ANORDNUNGEN) {
  test(`Anordnung ${art}: jedes Gerät bekommt eine Rasterposition ab 40/40, keine Kästen überlappen`, () => {
    const { p } = anlage();
    const neu = ordneAn(p, art);
    assert.notEqual(neu, p);
    const r = neu.devices.map(geraetRechteck);
    assert.ok(neu.devices.every((d) => d.x % 10 === 0 && d.y % 10 === 0));
    assert.equal(Math.min(...r.map((q) => q.x)), 40);
    assert.equal(Math.min(...r.map((q) => q.y)), 40);
    for (let i = 0; i < r.length; i += 1) for (let j = i + 1; j < r.length; j += 1) assert.ok(!ueberlappen(r[i], r[j]), `${neu.devices[i].name} / ${neu.devices[j].name}`);
    assert.deepEqual(neu.connections, p.connections);
    assert.equal(ordneAn(neu, art), neu, 'zweites Anordnen ändert nichts');
  });
}

test('Datenfluss links → rechts: Quelle liegt links vom Ziel; oben → unten: darüber', () => {
  const { p, id } = anlage();
  const lr = berechneAnordnung(p, 'fluss-lr');
  assert.ok(lr[id.Internet].x < lr[id.Router].x && lr[id.Router].x < lr[id.Server].x && lr[id.Server].x < lr[id['SPS 1']].x);
  const ob = berechneAnordnung(p, 'fluss-ob');
  assert.ok(ob[id.Internet].y < ob[id.Router].y && ob[id.Server].y < ob[id['SPS 2']].y);
});

test('Nach Zonen: eine Spalte je Zone, alphabetisch, ohne Zone zuletzt', () => {
  const { p, id } = anlage();
  const pos = berechneAnordnung(p, 'zonen');
  assert.equal(pos[id.Panel].x, pos[id['SPS 1']].x);
  assert.equal(pos[id.Server].x, pos[id.Drucker].x);
  assert.ok(pos[id.Panel].x < pos[id.Server].x && pos[id.Server].x < pos[id.Router].x && pos[id.Router].x < pos[id.Internet].x);
});

test('Leeres Projekt, ein Gerät, unbekannte Art', () => {
  assert.deepEqual(berechneAnordnung(createProject(), 'kreis'), {});
  const a = addDevice(createProject(), { name: 'A', x: 300, y: 300 });
  assert.deepEqual(berechneAnordnung(a.project, 'kreis'), { [a.id]: { x: 40, y: 40 } });
  assert.throws(() => berechneAnordnung(a.project, 'quer'), /Unbekannte/);
});

test('Oberfläche: Anordnen-Menü ordnet an, Strg+Z stellt die vorige Anordnung wieder her', async () => {
  const s = await ladeSeite();
  for (const t of ['Router', 'Server', 'SPS']) s.klick(s.$(`[data-typ="${t}"]`));
  const lage = () => [...s.w.document.querySelectorAll('#blatt .geraet rect')].map((r) => `${r.getAttribute('x')},${r.getAttribute('y')}`).join(' ');
  const vorher = lage();
  s.klick(s.$('.kopf [data-aktion="anordnen"]'));
  assert.equal(s.w.document.querySelectorAll('.menue [data-menue]').length, 6);
  s.klick(s.$('.menue [data-menue="fluss-ob"]'));
  assert.notEqual(lage(), vorher);
  s.taste('z', { ctrlKey: true });
  assert.equal(lage(), vorher);
});
