import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProject, addDevice, addConnection } from '../src/core/model.js';
import { geraetRechteck } from '../src/core/geometry.js';
import { ANORDNUNGEN, berechneAnordnung, ordneAn, waehleAnordnung, hauptzwecke, gruppen, anordnungsWahl } from '../src/core/anordnung.js';
import { parseProject, serializeProject } from '../src/core/io.js';
import { zonenListe } from '../src/core/model.js';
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

test('Spalten ohne Gruppen: eine Spalte je Zone, alphabetisch, ohne Zone zuletzt', () => {
  const { p, id } = anlage();
  const pos = berechneAnordnung(p, 'spalten');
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
  assert.equal(s.w.document.querySelectorAll('.menue [data-menue]').length, 10);
  assert.ok(s.$('.menue [data-menue="gruppe-keine"]').classList.contains('aktiv'));
  s.klick(s.$('.menue [data-menue="fluss-ob"]'));
  assert.notEqual(lage(), vorher);
  s.taste('z', { ctrlKey: true });
  assert.equal(lage(), vorher);
});

// Zwei Zwecke: Production (Server → SPS 1/2, Panel → SPS 1) und Support (Internet → Router → Server).
function mitZwecken() {
  let { p, id } = anlage();
  const name = Object.fromEntries(Object.entries(id).map(([n, i]) => [i, n]));
  const zweck = (von) => (['Internet', 'Router'].includes(von) ? 'Support' : 'Production');
  p = { ...p, connections: p.connections.map((c) => ({ ...c, zweck: zweck(name[c.von]) })) };
  return { p, id };
}

test('Zonenliste: verwendete Zonen ohne Leere und Doppelte, sortiert', () => {
  assert.deepEqual(zonenListe(anlage().p), ['Anlage', 'Büro', 'DMZ']);
});

test('Hauptzweck je Gerät: häufigster Zweck; Reihenfolge der Gruppen wählbar', () => {
  const { p, id } = mitZwecken();
  const hz = hauptzwecke(p);
  assert.equal(hz.get(id.Internet), 'Support');
  assert.equal(hz.get(id.Router), 'Support');
  assert.equal(hz.get(id.Server), 'Production', '1× Support, 3× Production');
  assert.equal(hz.get(id['SPS 1']), 'Production');
  assert.equal(hz.get(id.Drucker), '');
  assert.deepEqual(gruppen(p, 'zweck').gruppen, ['Production', 'Support', '']);
  assert.deepEqual(gruppen(p, 'zweck', { reihenfolge: { zweck: ['Support'] } }).gruppen, ['Support', 'Production', '']);
});

for (const [art] of ANORDNUNGEN) {
  for (const gruppe of ['zone', 'zweck']) {
    test(`Anordnung ${art} mit Gruppen nach ${gruppe}: keine Überlappung, Wahl gespeichert`, () => {
      const { p } = mitZwecken();
      const neu = waehleAnordnung(p, { art, gruppe });
      const r = neu.devices.map(geraetRechteck);
      for (let i = 0; i < r.length; i += 1) for (let j = i + 1; j < r.length; j += 1) assert.ok(!ueberlappen(r[i], r[j]), `${neu.devices[i].name} / ${neu.devices[j].name}`);
      assert.deepEqual(neu.anordnung, { art, gruppe, reihenfolge: { zone: [], zweck: [] } });
      assert.equal(waehleAnordnung(neu, {}), neu);
    });
  }
}

test('Datenfluss links → rechts nach Zweck: je Zweck ein Band, Reihenfolge wählbar, Fluss bleibt', () => {
  const { p, id } = mitZwecken();
  const ys = (pos, namen) => namen.map((n) => pos[id[n]].y);
  const PROD = ['Server', 'SPS 1', 'SPS 2', 'Panel'];
  const SUP = ['Internet', 'Router'];
  let pos = berechneAnordnung(p, 'fluss-lr', { gruppe: 'zweck' });
  assert.ok(Math.max(...ys(pos, PROD)) < Math.min(...ys(pos, SUP)), 'Production oben, Support darunter');
  assert.ok(pos[id.Internet].x < pos[id.Router].x && pos[id.Router].x < pos[id.Server].x, 'Flussrichtung bleibt');
  pos = berechneAnordnung(p, 'fluss-lr', { gruppe: 'zweck', reihenfolge: { zweck: ['Support', 'Production'] } });
  assert.ok(Math.max(...ys(pos, SUP)) < Math.min(...ys(pos, PROD)));
  assert.ok(pos[id.Drucker].y > Math.max(...ys(pos, PROD)), 'ohne Zweck zuletzt');
  const ob = berechneAnordnung(p, 'fluss-ob', { gruppe: 'zweck' });
  assert.ok(Math.max(...PROD.map((n) => ob[id[n]].x)) < Math.min(...SUP.map((n) => ob[id[n]].x)), 'oben → unten: Bänder nebeneinander');
});

test('Spalten nach Zone mit eigener Reihenfolge; Wahl wird gespeichert und wieder gelesen', () => {
  const { p, id } = anlage();
  const neu = waehleAnordnung(p, { art: 'spalten', gruppe: 'zone', reihenfolge: { zone: ['DMZ', 'Büro'] } });
  const x = (n) => neu.devices.find((d) => d.id === id[n]).x;
  assert.ok(x('Router') < x('Server') && x('Server') < x('SPS 1') && x('SPS 1') < x('Internet'));
  const gelesen = parseProject(serializeProject(neu)).project;
  assert.deepEqual(anordnungsWahl(gelesen), { art: 'spalten', gruppe: 'zone', reihenfolge: { zone: ['DMZ', 'Büro'], zweck: [] } });
  const kaputt = JSON.parse(serializeProject(neu));
  kaputt.anordnung = { art: 'quer', gruppe: 7, reihenfolge: { zone: 'x', zweck: [1, 'A', 'A'] } };
  assert.deepEqual(parseProject(JSON.stringify(kaputt)).project.anordnung, { art: 'fluss-lr', gruppe: 'keine', reihenfolge: { zone: [], zweck: ['A'] } });
  delete kaputt.anordnung;
  assert.equal('anordnung' in parseProject(JSON.stringify(kaputt)).project, false);
});

test('Oberfläche: Gruppen nach Zone wählen, Reihenfolge im Dialog ändern, Strg+Z', async () => {
  const s = await ladeSeite();
  for (const t of ['Router', 'Server', 'SPS']) s.klick(s.$(`[data-typ="${t}"]`));
  s.klick(s.$('[data-reiter="geraete"]'));
  const zeilen = s.$$('#tab-geraete tr[data-device]');
  s.setze(zeilen[0].querySelector('[name="zone"]'), 'B');
  s.setze(zeilen[1].querySelector('[name="zone"]'), 'A');
  s.setze(zeilen[2].querySelector('[name="zone"]'), 'A');
  const menue = (k) => { s.klick(s.$('.kopf [data-aktion="anordnen"]')); s.klick(s.$(`.menue [data-menue="${k}"]`)); };
  menue('spalten');
  menue('gruppe-zone');
  const x = () => [...s.w.document.querySelectorAll('#blatt .geraet > rect')].map((r) => Number(r.getAttribute('x')));
  let lage = x();
  assert.ok(lage[0] > lage[1] && lage[1] === lage[2], 'A links, B rechts');
  menue('reihenfolge');
  const dlg = s.$('.dialog');
  const liste = () => [...dlg.querySelectorAll('.reihenfolge li')].map((li) => li.dataset.gruppe);
  assert.deepEqual(liste(), ['A', 'B']);
  s.klick(dlg.querySelector('li[data-gruppe="B"] [data-schiebe="-1"]'));
  assert.deepEqual(liste(), ['B', 'A']);
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  lage = x();
  assert.ok(lage[0] < lage[1], 'B jetzt links');
  s.taste('z', { ctrlKey: true });
  lage = x();
  assert.ok(lage[0] > lage[1], 'Strg+Z stellt die vorige Reihenfolge wieder her');
});
