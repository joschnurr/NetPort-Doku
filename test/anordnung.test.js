import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProject, addDevice, addConnection } from '../src/core/model.js';
import { geraetRechteck } from '../src/core/geometry.js';
import { ANORDNUNGEN, berechneAnordnung, ordneAn, waehleAnordnung, hauptzwecke, gruppen, anordnungsWahl, gruppenRahmen, setzeGruppenRahmen, belegteRechtecke, setzeAuffaechern, setzeSeitlich, setzeLinienWahl, faechertAuf, LINIEN_ARTEN } from '../src/core/anordnung.js';
import { parseProject, serializeProject } from '../src/core/io.js';
import { zonenListe } from '../src/core/model.js';
import { mitZweckFarben } from '../src/core/zwecke.js';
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
  assert.deepEqual(s.$$('.menue [data-menue]').map((b) => b.dataset.menue), ['fluss-lr', 'fluss-ob', 'spalten', 'raster', 'kreis', 'gruppe-keine', 'gruppe-zone', 'gruppe-zweck', 'gruppen', 'linien', 'darstellung', 'einpassen']); // seit 0.10 kurz, Einstellungen in Dialogen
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
  p = mitZweckFarben({ ...p, connections: p.connections.map((c) => ({ ...c, zweck: zweck(name[c.von]) })) });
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
      assert.deepEqual(neu.anordnung, { art, gruppe, reihenfolge: { zone: [], zweck: [] }, rahmen: false, linien: 'schwung', knick: 24, radius: 10, auffaechern: false, seitlich: true, gruppenAbstand: 80, rahmenRand: 14 });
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
  assert.deepEqual(anordnungsWahl(gelesen), { art: 'spalten', gruppe: 'zone', reihenfolge: { zone: ['DMZ', 'Büro'], zweck: [] }, rahmen: false, linien: 'schwung', knick: 24, radius: 10, auffaechern: false, seitlich: true, gruppenAbstand: 80, rahmenRand: 14 });
  const kaputt = JSON.parse(serializeProject(neu));
  kaputt.anordnung = { art: 'quer', gruppe: 7, reihenfolge: { zone: 'x', zweck: [1, 'A', 'A'] } };
  assert.deepEqual(parseProject(JSON.stringify(kaputt)).project.anordnung, { art: 'fluss-lr', gruppe: 'keine', reihenfolge: { zone: [], zweck: ['A'] }, rahmen: false, linien: 'schwung', knick: 24, radius: 10, auffaechern: false, seitlich: true, gruppenAbstand: 80, rahmenRand: 14 });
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
  menue('gruppen');
  const dlg = s.$('.dialog');
  assert.equal(dlg.querySelector('[name="gruppenAbstand"]').value, '80');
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

test('Gruppenrahmen: nur wenn eingeschaltet und gruppiert; umschließen die Geräte ihrer Gruppe, ohne Gruppe kein Rahmen', () => {
  const { p, id } = mitZwecken();
  const zweck = waehleAnordnung(p, { art: 'fluss-lr', gruppe: 'zweck' });
  assert.deepEqual(gruppenRahmen(zweck), []);
  const mit = setzeGruppenRahmen(zweck, true);
  assert.equal(setzeGruppenRahmen(mit, true), mit);
  assert.deepEqual(mit.devices, zweck.devices, 'Einschalten ordnet nicht neu an');
  const rahmen = gruppenRahmen(mit);
  assert.deepEqual(rahmen.map((r) => r.gruppe), ['Production', 'Support']);
  assert.equal(rahmen[0].farbe, mit.zweckFarben.Production);
  const drin = (r, d) => { const q = geraetRechteck(d); return q.x > r.x && q.y > r.y + 15 && q.x + q.w < r.x + r.w && q.y + q.h < r.y + r.h; };
  for (const n of ['Server', 'SPS 1', 'SPS 2', 'Panel']) assert.ok(drin(rahmen[0], mit.devices.find((d) => d.id === id[n])), n);
  assert.equal(belegteRechtecke(mit).length, mit.devices.length + 2);
  assert.deepEqual(gruppenRahmen(waehleAnordnung(mit, { gruppe: 'keine' })), []);
  const zone = waehleAnordnung(mit, { gruppe: 'zone' });
  assert.deepEqual(gruppenRahmen(zone).map((r) => [r.gruppe, r.farbe]), [['Anlage', null], ['Büro', null], ['DMZ', null]]);
  assert.equal(parseProject(serializeProject(mit)).project.anordnung.rahmen, true);
});

for (const art of ['fluss-lr', 'fluss-ob', 'spalten', 'raster']) {
  for (const gruppe of ['zone', 'zweck']) {
    test(`Gruppenrahmen bei ${art} nach ${gruppe}: Rahmen überlappen sich nicht und keine fremden Geräte`, () => {
      const { p } = mitZwecken();
      const neu = setzeGruppenRahmen(waehleAnordnung(p, { art, gruppe }), true);
      const rahmen = gruppenRahmen(neu);
      const gr = gruppen(neu, gruppe);
      for (let i = 0; i < rahmen.length; i += 1) {
        for (let j = i + 1; j < rahmen.length; j += 1) assert.ok(!ueberlappen(rahmen[i], rahmen[j]), `${rahmen[i].gruppe} / ${rahmen[j].gruppe}`);
        for (const d of neu.devices) {
          if (gr.gruppeVon.get(d.id) !== rahmen[i].gruppe) assert.ok(!ueberlappen(rahmen[i], geraetRechteck(d)), `${d.name} in ${rahmen[i].gruppe}`);
        }
      }
    });
  }
}

test('Oberfläche: Rahmen um Gruppen ein- und ausschalten', async () => {
  const s = await ladeSeite();
  for (const t of ['Router', 'Server', 'SPS']) s.klick(s.$(`[data-typ="${t}"]`));
  s.klick(s.$('[data-reiter="geraete"]'));
  const zeilen = s.$$('#tab-geraete tr[data-device]');
  s.setze(zeilen[0].querySelector('[name="zone"]'), 'DMZ');
  s.setze(zeilen[1].querySelector('[name="zone"]'), 'Anlage');
  const menue = (k) => { s.klick(s.$('.kopf [data-aktion="anordnen"]')); s.klick(s.$(`.menue [data-menue="${k}"]`)); };
  // Rahmen schalten im Dialog „Gruppen einstellen“ – auch ohne Gruppen (dann mit Hinweis).
  const rahmen = (an) => {
    menue('gruppen');
    const dlg = s.$('.dialog');
    dlg.querySelector('[name="rahmen"]').checked = an;
    s.klick(dlg.querySelector('[data-aktion="ok"]'));
  };
  menue('gruppen');
  assert.match(s.$('.dialog').textContent, /Gruppen nach Zone oder Verwendung wählen/);
  assert.equal(s.$('.dialog .reihenfolge'), null, 'ohne Gruppen keine Reihenfolge');
  s.klick(s.$('.dialog [data-aktion="abbrechen"]'));
  rahmen(true);
  assert.equal(s.$$('#blatt .gruppe-rahmen').length, 0, 'ohne Gruppen keine Rahmen');
  assert.match(s.$('#meldung').textContent, /sobald/);
  menue('gruppe-zone');
  assert.deepEqual(s.$$('#blatt .gruppe-rahmen text').map((t) => t.textContent), ['Anlage', 'DMZ']);
  menue('gruppen');
  assert.ok(s.$('.dialog [name="rahmen"]').checked);
  s.klick(s.$('.dialog [data-aktion="abbrechen"]'));
  rahmen(false);
  assert.equal(s.$$('#blatt .gruppe-rahmen').length, 0);
  s.taste('z', { ctrlKey: true });
  assert.equal(s.$$('#blatt .gruppe-rahmen').length, 2);
});

test('Abstände: Rahmenabstand und Gruppenabstand einstellbar, ungültige Werte → Standard', () => {
  const { p, id } = mitZwecken();
  const basis = setzeGruppenRahmen(waehleAnordnung(p, { art: 'fluss-lr', gruppe: 'zweck' }), true);
  const server = (q) => geraetRechteck(q.devices.find((d) => d.id === id.Server));
  const rahmen0 = gruppenRahmen(basis)[0];
  assert.equal(server(basis).x - rahmen0.x, 14);
  const weit = waehleAnordnung(basis, { rahmenRand: 40, gruppenAbstand: 200 });
  assert.equal(server(weit).x - gruppenRahmen(weit)[0].x, 40);
  const [a, b] = gruppenRahmen(weit);
  const abstandBaender = b.y - (a.y + a.h);
  assert.ok(abstandBaender >= 200 - 2 * 40 - 20 - 5 && !ueberlappen(a, b), `Lücke ${abstandBaender}`);
  // kleiner Gruppenabstand mit großem Rahmen: Rahmen berühren sich trotzdem nicht
  const eng = waehleAnordnung(basis, { rahmenRand: 60, gruppenAbstand: 20 });
  const [c, d] = gruppenRahmen(eng);
  assert.ok(d.y - (c.y + c.h) >= 10);
  const roh = JSON.parse(serializeProject(weit));
  assert.deepEqual([roh.anordnung.gruppenAbstand, roh.anordnung.rahmenRand], [200, 40]);
  roh.anordnung.gruppenAbstand = 5000;
  roh.anordnung.rahmenRand = 'x';
  const gelesen = anordnungsWahl(parseProject(JSON.stringify(roh)).project);
  assert.deepEqual([gelesen.gruppenAbstand, gelesen.rahmenRand], [80, 14]);
});

test('Oberfläche: Abstände im Gruppen-Dialog setzen, ungültige Eingabe bleibt im Dialog', async () => {
  const s = await ladeSeite();
  for (const t of ['Router', 'Server']) s.klick(s.$(`[data-typ="${t}"]`));
  s.klick(s.$('[data-reiter="geraete"]'));
  const zeilen = s.$$('#tab-geraete tr[data-device]');
  s.setze(zeilen[0].querySelector('[name="zone"]'), 'A');
  s.setze(zeilen[1].querySelector('[name="zone"]'), 'B');
  const menue = (k) => { s.klick(s.$('.kopf [data-aktion="anordnen"]')); s.klick(s.$(`.menue [data-menue="${k}"]`)); };
  menue('spalten');
  menue('gruppe-zone');
  const x = () => [...s.w.document.querySelectorAll('#blatt .geraet > rect')].map((r) => Number(r.getAttribute('x')));
  const vorher = x()[1] - x()[0];
  menue('gruppen');
  let dlg = s.$('.dialog');
  s.setze(dlg.querySelector('[name="gruppenAbstand"]'), '5');
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  assert.match(s.$('.dialog .fehler').textContent, /20 bis 400/);
  s.setze(dlg.querySelector('[name="gruppenAbstand"]'), '180');
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  assert.equal(s.$('.dialog'), null);
  assert.equal(x()[1] - x()[0], vorher + 100);
  menue('gruppen');
  dlg = s.$('.dialog');
  assert.equal(dlg.querySelector('[name="gruppenAbstand"]').value, '180');
  assert.equal(dlg.querySelector('[name="rahmenRand"]').value, '14');
});

async function zweiVerbunden() {
  const s = await ladeSeite();
  for (const t of ['Router', 'Server']) s.klick(s.$(`[data-typ="${t}"]`));
  const ids = s.$$('li[data-device]').map((li) => li.dataset.device);
  const zeile = s.$('[data-rolle="neue-verbindung"]');
  s.setze(zeile.querySelector('[name="von"]'), ids[0]);
  s.setze(zeile.querySelector('[name="nach"]'), ids[1]);
  s.setze(zeile.querySelector('[name="port"]'), '443');
  s.klick(zeile.querySelector('[data-aktion="verbindung-hinzufuegen"]'));
  const menue = (k) => { s.klick(s.$('.kopf [data-aktion="anordnen"]')); s.klick(s.$(`.menue [data-menue="${k}"]`)); };
  // Dialog „Verbindungslinien“ öffnen, Felder setzen (Vorschau), optional OK.
  const linien = (werte, ok = true) => {
    menue('linien');
    const dlg = s.$('.dialog');
    for (const [k, v] of Object.entries(werte)) {
      const el = dlg.querySelector(`[name="${k}"]`);
      if (el.type === 'checkbox') { el.checked = v; el.dispatchEvent(new s.w.Event('change', { bubbles: true })); } else s.setze(el, String(v));
    }
    if (ok) s.klick(dlg.querySelector('[data-aktion="ok"]'));
    return dlg;
  };
  const punkte = () => s.$('#blatt .kante polyline.strich').getAttribute('points').split(' ').map((p) => p.split(',').map(Number));
  const pfad = () => s.$('#blatt .kante path.strich')?.getAttribute('d') ?? null;
  return { s, menue, linien, punkte, pfad };
}
const rechtwinklig = (p) => p.slice(1).every(([x, y], i) => x === p[i][0] || y === p[i][1]);

test('Oberfläche: Linienart im Dialog „Verbindungslinien“ – rechtwinklig, Strg+Z', async () => {
  const { s, menue, linien, punkte } = await zweiVerbunden();
  menue('fluss-ob'); // übereinander, seitlich etwas versetzt ist hier egal – die Linie hat 2 oder 4 Punkte
  assert.match(s.$('#blatt .kante path.strich').getAttribute('d'), / C/, 'Standard: geschwungen');
  linien({ linien: 'gerade', seitlich: false }); // ohne festes Andocken links/rechts: gerade Linie von Rand zu Rand
  assert.equal(punkte().length, 2);
  linien({ linien: 'eckig' });
  assert.ok(rechtwinklig(punkte()), JSON.stringify(punkte()));
  menue('linien');
  assert.equal(s.$('.dialog [name="linien"]').value, 'eckig');
  assert.ok(s.$('.dialog [name="radius"]').disabled, 'Radius nur bei abgerundeten Linien');
  assert.ok(!s.$('.dialog [name="auffaechern"]').disabled);
  s.klick(s.$('.dialog [data-aktion="abbrechen"]'));
  linien({ linien: 'gerade' });
  assert.equal(s.$('.dialog'), null);
  s.taste('z', { ctrlKey: true });
  assert.ok(rechtwinklig(punkte()), 'Strg+Z → wieder rechtwinklig');
});

test('Oberfläche: abgerundet und geschwungen zeichnen Pfade; Vorschau, Abbrechen ohne Änderung', async () => {
  const { s, menue, linien, punkte, pfad } = await zweiVerbunden();
  menue('fluss-ob');
  linien({ linien: 'eckig' });
  const eckig = punkte();
  // Vorschau: sofort sichtbar, Abbrechen stellt alles wieder her.
  const dlg = linien({ linien: 'rund', radius: 8 }, false);
  assert.match(pfad(), / Q/, 'abgerundete Ecken');
  assert.ok(!dlg.querySelector('[name="radius"]').disabled);
  s.setze(dlg.querySelector('[name="linien"]'), 'schwung');
  assert.match(pfad(), /^M[\d.,-]+ C/, 'geschwungen');
  assert.ok(dlg.querySelector('[name="auffaechern"]').disabled, 'kein Auffächern bei geschwungen');
  s.klick(dlg.querySelector('[data-aktion="abbrechen"]'));
  assert.equal(pfad(), null);
  assert.deepEqual(punkte(), eckig);
  // Esc schließt ebenso ohne Änderung.
  const dlg2 = linien({ linien: 'schwung' }, false);
  dlg2.dispatchEvent(new s.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(pfad(), null);
  // OK = ein Schritt; Strg+Z → wieder rechtwinklig ohne Pfad.
  linien({ linien: 'rund' });
  assert.match(pfad(), / Q/);
  s.taste('z', { ctrlKey: true });
  assert.equal(pfad(), null);
  assert.deepEqual(punkte(), eckig);
});

test('Oberfläche: Knickabstand – ungültige Zahl meldet Fehler, gültige wird übernommen', async () => {
  const { s, menue, linien } = await zweiVerbunden();
  linien({ linien: 'eckig' });
  const dlg = linien({ knick: 5 });
  assert.match(dlg.querySelector('.fehler').textContent, /12 bis 80/);
  s.setze(dlg.querySelector('[name="knick"]'), '60');
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  assert.equal(s.$('.dialog'), null);
  menue('linien');
  assert.equal(s.$('.dialog [name="knick"]').value, '60');
});

test('Oberfläche: Linienstärke im Dialog „Verbindungslinien“, nicht mehr in „Darstellung“', async () => {
  const { s, menue, linien } = await zweiVerbunden();
  menue('darstellung');
  assert.equal(s.$('.dialog [name="linie"]'), null);
  s.klick(s.$('.dialog [data-aktion="abbrechen"]'));
  linien({ linie: 'kraeftig' });
  assert.equal(s.$('#blatt svg').style.getPropertyValue('--linien-breite'), '2.6');
});

test('Oberfläche: Auffächern im Dialog – Haken bleibt gespeichert', async () => {
  const { s, menue, linien } = await zweiVerbunden();
  linien({ linien: 'eckig', auffaechern: true });
  menue('linien');
  assert.ok(s.$('.dialog [name="auffaechern"]').checked);
});

test('Auffächern wird in der Anlage-Datei gespeichert', () => {
  const { p } = anlage();
  const an = setzeAuffaechern(p, true);
  assert.equal(setzeAuffaechern(an, true), an);
  assert.equal(parseProject(serializeProject(an)).project.anordnung.auffaechern, true);
});

test('Breite Boxen (langer Text) überlappen bei keiner Anordnung', () => {
  let { p } = anlage();
  const lang = [445, 1433, 5432, 8080, 1521, 3389, 5900].map((port) => ({ port, protokoll: 'TCP', bezeichnung: '' }));
  p = { ...p, devices: p.devices.map((d, i) => (i % 2 ? { ...d, name: `${d.name} mit sehr langem Namen`, ausgangsports: lang } : d)) };
  for (const [art] of ANORDNUNGEN) {
    for (const gruppe of ['keine', 'zone']) {
      const neu = waehleAnordnung(p, { art, gruppe });
      const r = neu.devices.map(geraetRechteck);
      assert.ok(r.some((q) => q.w > 160));
      for (let i = 0; i < r.length; i += 1) for (let j = i + 1; j < r.length; j += 1) assert.ok(!ueberlappen(r[i], r[j]), `${art}/${gruppe}: ${neu.devices[i].name} / ${neu.devices[j].name}`);
    }
  }
});

test('Schalter „Pfeile links ein, rechts aus“: Standard an, aus und zurück, gespeichert', () => {
  let p = createProject();
  assert.equal(anordnungsWahl(p).seitlich, true, 'Standard: an');
  p = setzeSeitlich(p, false);
  assert.equal(anordnungsWahl(p).seitlich, false);
  assert.equal(parseProject(serializeProject(p)).project.anordnung.seitlich, false, 'mit der Anlage gespeichert');
  assert.equal(setzeSeitlich(p, false), p, 'unverändert → dasselbe Objekt');
});

test('Linienwahl: vier Arten, Knickabstand und Eckenradius mit Grenzen, gespeichert', () => {
  const wahl = (anordnung) => anordnungsWahl({ anordnung });
  assert.deepEqual(LINIEN_ARTEN.map(([k]) => k), ['gerade', 'eckig', 'rund', 'schwung']);
  assert.deepEqual([wahl({}).linien, wahl({}).knick, wahl({}).radius], ['schwung', 24, 10], 'Standard');
  const r = wahl({ linien: 'rund', knick: 40, radius: 6 });
  assert.deepEqual([r.linien, r.knick, r.radius], ['rund', 40, 6]);
  assert.equal(wahl({ linien: 'wellig' }).linien, 'schwung');
  for (const knick of [5, 81, 'x', 12.5]) assert.equal(wahl({ knick }).knick, 24, String(knick));
  assert.equal(wahl({ radius: 99 }).radius, 10);
  assert.equal(wahl({ linien: 'eckig' }).knick, 24, 'ältere Datei: knick fehlt → Standard');
  let p = setzeLinienWahl(createProject(), { linien: 'schwung', knick: 30 });
  assert.deepEqual([anordnungsWahl(p).linien, anordnungsWahl(p).knick], ['schwung', 30]);
  assert.equal(setzeLinienWahl(p, { linien: 'schwung', knick: 30 }), p, 'unverändert → dasselbe Objekt');
  p = parseProject(serializeProject(p)).project;
  assert.deepEqual([p.anordnung.linien, p.anordnung.knick, p.anordnung.radius], ['schwung', 30, 10]);
});

test('Auffächern wirkt nur bei rechtwinkligen und abgerundeten Linien', () => {
  for (const [linien, soll] of [['gerade', false], ['eckig', true], ['rund', true], ['schwung', false]]) {
    assert.equal(faechertAuf(anordnungsWahl({ anordnung: { linien, auffaechern: true } })), soll, linien);
  }
  assert.equal(faechertAuf(anordnungsWahl({ anordnung: { linien: 'eckig' } })), false);
});
