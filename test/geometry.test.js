import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gruppiereVerbindungen, kantenPunkte, eckigePunkte, geraetRechteck, geraetLayout, GERAET_BREITE, GERAET_MAX } from '../src/core/geometry.js';
import { createProject, addDevice, addConnection } from '../src/core/model.js';

function anlage() {
  let p = createProject();
  const ids = {};
  for (const name of ['Fernwartung', 'SPS', 'Server']) ({ project: p, id: ids[name] } = addDevice(p, { name }));
  for (const [von, nach, port, protokoll] of [['Fernwartung', 'SPS', 443], ['Fernwartung', 'SPS', 102], ['Server', 'SPS', 2001], ['SPS', 'Fernwartung', 161, 'UDP']]) {
    ({ project: p } = addConnection(p, { von: ids[von], nach: ids[nach], port, protokoll }));
  }
  return { p, ids };
}

test('gruppiereVerbindungen: eine Gruppe je geordnetem Paar, Ports aufsteigend', () => {
  const { p, ids } = anlage();
  const gruppen = gruppiereVerbindungen(p);
  assert.equal(gruppen.length, 3);
  const g = gruppen.find((x) => x.von === ids.Fernwartung && x.nach === ids.SPS);
  assert.equal(g.label, '102, 443/TCP');
  assert.equal(g.ids.length, 2);
  assert.equal(gruppen.find((x) => x.von === ids.Server).label, '2001/TCP');
  assert.equal(gruppen.find((x) => x.von === ids.SPS && x.nach === ids.Fernwartung).label, '161/UDP');
});

test('gruppiereVerbindungen: gemischte Protokolle werden je Port beschriftet', () => {
  let { p, ids } = anlage();
  ({ project: p } = addConnection(p, { von: ids.Fernwartung, nach: ids.SPS, port: 161, protokoll: 'UDP' }));
  const g = gruppiereVerbindungen(p).find((x) => x.von === ids.Fernwartung && x.nach === ids.SPS);
  assert.equal(g.label, '102/TCP, 161/UDP, 443/TCP');
  assert.deepEqual(g.teile.map((t) => t.text), ['102/TCP', '161/UDP', '443/TCP']);
  assert.equal(g.suffix, '');
});

test('gruppiereVerbindungen: Beschriftung in Teile je Verbindung zerlegt (anklickbar)', () => {
  const { p, ids } = anlage();
  const g = gruppiereVerbindungen(p).find((x) => x.von === ids.Fernwartung && x.nach === ids.SPS);
  assert.deepEqual(g.teile.map((t) => t.text), ['102', '443']);
  assert.equal(g.suffix, '/TCP');
  assert.deepEqual(g.teile.map((t) => t.id), g.ids);
  assert.equal(g.teile.map((t) => t.text).join(', ') + g.suffix, g.label);
});

test('kantenPunkte: nebeneinander → rechter Rand von a bis linker Rand von b', () => {
  const a = { x: 0, y: 0, w: 100, h: 50 };
  const b = { x: 300, y: 0, w: 100, h: 50 };
  assert.deepEqual(kantenPunkte(a, b, 0), { x1: 100, y1: 25, x2: 300, y2: 25, lx: 200, ly: 25 });
});

test('kantenPunkte: versatz verschiebt senkrecht, Gegenrichtung landet auf der anderen Seite', () => {
  const a = { x: 0, y: 0, w: 100, h: 50 };
  const b = { x: 300, y: 0, w: 100, h: 50 };
  const hin = kantenPunkte(a, b, 10);
  assert.deepEqual([hin.x1, hin.y1, hin.x2, hin.y2], [100, 35, 300, 35]);
  const rueck = kantenPunkte(b, a, 10);
  assert.equal(rueck.y1, 15);
});

test('kantenPunkte: übereinander → unterer Rand bis oberer Rand', () => {
  const k = kantenPunkte({ x: 0, y: 0, w: 100, h: 50 }, { x: 0, y: 200, w: 100, h: 50 }, 0);
  assert.deepEqual([k.x1, k.y1, k.x2, k.y2], [50, 50, 50, 200]);
});

test('geraetRechteck: feste Breite, Höhe wächst mit IP und Ports', () => {
  const nackt = geraetRechteck({ x: 5, y: 7, name: 'A', typ: '', ip: '', ports: [] });
  const voll = geraetRechteck({ x: 5, y: 7, name: 'A', typ: 'SPS', ip: '192.0.2.1', ports: [{ port: 102, protokoll: 'TCP' }] });
  assert.equal(nackt.w, GERAET_BREITE);
  assert.deepEqual([nackt.x, nackt.y], [5, 7]);
  assert.ok(voll.h > nackt.h);
});

// Rechtwinklige Linien: jedes Stück waagerecht oder senkrecht, Anfang/Ende auf dem Rand.
const rechtwinklig = (punkte) => punkte.slice(1).every(([x, y], i) => x === punkte[i][0] || y === punkte[i][1]);

test('eckigePunkte: nebeneinander auf gleicher Höhe → eine gerade waagerechte Linie', () => {
  const k = eckigePunkte({ x: 0, y: 0, w: 100, h: 50 }, { x: 300, y: 10, w: 100, h: 50 });
  assert.deepEqual(k.punkte, [[100, 30], [300, 30]]);
  assert.deepEqual([k.lx, k.ly], [200, 30]);
});

test('eckigePunkte: schräg versetzt → seitlich heraus, Knick in der Mitte der Lücke, zwei Ecken', () => {
  const k = eckigePunkte({ x: 0, y: 0, w: 100, h: 50 }, { x: 300, y: 200, w: 100, h: 50 });
  assert.deepEqual(k.punkte, [[100, 25], [200, 25], [200, 225], [300, 225]]);
  assert.deepEqual([k.lx, k.ly], [200, 125]);
  const zurueck = eckigePunkte({ x: 300, y: 200, w: 100, h: 50 }, { x: 0, y: 0, w: 100, h: 50 });
  assert.deepEqual(zurueck.punkte, [[300, 225], [200, 225], [200, 25], [100, 25]]);
});

test('eckigePunkte: übereinander → unten heraus, oben hinein; Gegenrichtung mit Versatz getrennt', () => {
  const a = { x: 0, y: 0, w: 100, h: 50 };
  const b = { x: 250, y: 300, w: 100, h: 50 };
  const hin = eckigePunkte(a, b, 7);
  assert.ok(rechtwinklig(hin.punkte));
  assert.equal(hin.punkte[0][1], 50);
  assert.equal(hin.punkte.at(-1)[1], 300);
  const rueck = eckigePunkte(b, a, 7);
  assert.ok(rechtwinklig(rueck.punkte));
  assert.equal(rueck.punkte[0][1], 300);
  // die beiden Mittelstücke liegen nicht aufeinander
  assert.notEqual(hin.punkte[1][1], rueck.punkte[1][1]);
  assert.notEqual(hin.punkte[0][0], rueck.punkte.at(-1)[0]);
});

test('eckigePunkte: überlappende Kästen → gerade Linie wie bisher', () => {
  const a = { x: 0, y: 0, w: 100, h: 50 };
  const b = { x: 50, y: 20, w: 100, h: 50 };
  const k = kantenPunkte(a, b, 0);
  assert.deepEqual(eckigePunkte(a, b, 0).punkte, [[k.x1, k.y1], [k.x2, k.y2]]);
});

const port = (p) => ({ port: p, protokoll: 'TCP', bezeichnung: '' });

test('Geräte-Box wächst mit langem Text bis zur Höchstbreite (Beispiel Leitrechner Lager)', () => {
  const d = { x: 0, y: 0, name: 'Lagerrechner Stationen', typ: 'Lagerrechner Win', ip: '', symbol: 'pc', ports: [], ausgangsports: [445, 1433, 5432, 8080, 1521].map(port) };
  const l = geraetLayout(d);
  assert.ok(l.w > GERAET_BREITE && l.w <= GERAET_MAX, String(l.w));
  assert.deepEqual(l.zeilen.map((z) => z.text), ['Lagerrechner Stationen', 'Lagerrechner Win', '↗ 445, 1433, 5432, 8080, 1521']);
  // geschätzte Textbreite passt in die Box (Einzug fürs Symbol + Platz für den Anschluss)
  for (const z of l.zeilen) assert.ok([...z.text].length * (z.art === 'name' ? 8 : 7) + l.einzug + 14 <= l.w, z.text);
  assert.equal(geraetRechteck(d).w, l.w);
});

test('Zu lange Zeilen werden umgebrochen: Ports nach dem Komma, Namen am Leerzeichen; Box wird höher', () => {
  const ports = [80, 102, 443, 445, 1521, 3389, 5900, 8080, 8443, 9000, 10000].map(port);
  const d = { x: 0, y: 0, name: 'Sehr langer Gerätename für die Leitwarte in Halle 3', typ: '', ip: '', symbol: '', ports, ausgangsports: [] };
  const l = geraetLayout(d);
  assert.equal(l.w, GERAET_MAX);
  const namen = l.zeilen.filter((z) => z.art === 'name').map((z) => z.text);
  assert.ok(namen.length >= 2);
  assert.equal(namen.join(' '), d.name);
  const portZeilen = l.zeilen.filter((z) => z.art === 'zeile').map((z) => z.text);
  assert.ok(portZeilen.length >= 2);
  assert.equal(portZeilen.join(' ').replace(/,\s+/g, ', '), '⇢ 80, 102, 443, 445, 1521, 3389, 5900, 8080, 8443, 9000, 10000');
  assert.ok(portZeilen.slice(0, -1).every((t) => t.endsWith(',')), 'Umbruch nach dem Komma');
  assert.equal(geraetRechteck(d).h, 20 + l.zeilen.length * 16);
  const wort = geraetLayout({ ...d, name: 'X'.repeat(60), ports: [] });
  assert.ok(wort.zeilen.length >= 2 && wort.zeilen.every((z) => z.text.length * 8 + 24 <= GERAET_MAX));
});

// ---- Anschlüsse (0.8) ----
import { anschlussRechteck, geraetZeilen as zeilenVon } from '../src/core/geometry.js';

function ipcMitZwei() {
  let p = createProject();
  let ipc; let robo;
  ({ project: p, id: ipc } = addDevice(p, { name: 'IPC', anschluesse: [
    { name: 'X1', ip: '192.168.241.70', maske: 24, ports: [{ port: 3389, protokoll: 'TCP', bezeichnung: 'RDP' }] },
    { name: 'X2', ip: '192.168.125.2', maske: 24, gateway: '192.168.125.254', ports: [{ port: 502, protokoll: 'TCP', bezeichnung: '' }] },
  ] }));
  ({ project: p, id: robo } = addDevice(p, { name: 'Roboter', ip: '192.168.125.1', x: 400 }));
  return { p, ipc, robo };
}

test('Kasten mit mehreren Anschlüssen: je Anschluss ein Block, ein Anschluss wie bisher', () => {
  const { p, ipc, robo } = ipcMitZwei();
  assert.deepEqual(zeilenVon(p.devices.find((d) => d.id === ipc)),
    ['IPC', 'X1 192.168.241.70/24', '⇢ 3389', 'X2 192.168.125.2/24', 'GW 192.168.125.254', '⇢ 502']);
  assert.deepEqual(zeilenVon(p.devices.find((d) => d.id === robo)), ['Roboter', '192.168.125.1']);
});

test('anschlussRechteck: Streifen des Anschlusses im Kasten; ein Anschluss = ganzer Kasten', () => {
  const { p, ipc, robo } = ipcMitZwei();
  const d = p.devices.find((x) => x.id === ipc);
  const ganz = geraetRechteck(d);
  const x2 = anschlussRechteck(d, d.anschluesse[1].id);
  assert.equal(x2.x, ganz.x);
  assert.equal(x2.w, ganz.w);
  assert.equal(x2.y, ganz.y + 10 + 3 * 16 + 2 * 10, 'ab Zeile 4 (X2), nach zwei Trennabständen');
  assert.equal(x2.h, 3 * 16, 'drei Zeilen: X2, GW, Ports');
  const r = p.devices.find((x) => x.id === robo);
  assert.deepEqual(anschlussRechteck(r, r.anschluesse[0].id), geraetRechteck(r));
});

test('gruppiereVerbindungen: ein Pfeil je Anschlusspaar', () => {
  let { p, ipc, robo } = ipcMitZwei();
  const [x1, x2] = p.devices.find((d) => d.id === ipc).anschluesse;
  p = addConnection(p, { von: robo, nach: ipc, nachAnschluss: x2.id, port: 502 }).project;
  p = addConnection(p, { von: robo, nach: ipc, nachAnschluss: x2.id, port: 503 }).project;
  p = addConnection(p, { von: robo, nach: ipc, nachAnschluss: x1.id, port: 3389 }).project;
  const g = gruppiereVerbindungen(p);
  assert.equal(g.length, 2);
  assert.deepEqual(g.map((x) => [x.nachAnschluss === x2.id ? 'X2' : 'X1', x.label]).sort(), [['X1', '3389/TCP'], ['X2', '502, 503/TCP']]);
});

// ---- Andocken, Trennlinien, Port-Farben (0.8.1) ----
import { andockPunkte, portFarben, portStuecke, geradePunkte, TRENN } from '../src/core/geometry.js';
import { umgehePunkte, faechereAuf } from '../src/core/linienfuehrung.js';
import { setzeZweckFarbe } from '../src/core/zwecke.js';

test('Kasten mit mehreren Anschlüssen: Abstand und Trennlinie vor jedem Anschlussblock', () => {
  const { p, ipc, robo } = ipcMitZwei();
  const l = geraetLayout(p.devices.find((d) => d.id === ipc));
  assert.equal(l.trenner.length, 2);
  const x1 = l.zeilen.find((z) => z.text.startsWith('X1')); const x2 = l.zeilen.find((z) => z.text.startsWith('X2'));
  assert.equal(x1.y, 10 + 16 + TRENN, 'nach Name und Trennabstand');
  assert.ok(l.trenner[1] > x1.y && l.trenner[1] < x2.y, 'Trennlinie zwischen X1 und X2');
  assert.equal(l.h, 10 + 6 * 16 + 2 * TRENN + 10);
  const r = geraetLayout(p.devices.find((d) => d.id === robo));
  assert.deepEqual(r.trenner, [], 'ein Anschluss: keine Trennlinie');
  assert.equal(r.h, 20 + 2 * 16, 'ein Anschluss: Höhe wie bisher');
});

test('andockPunkte: eingehend links, ausgehend rechts; mehrere Anschlüsse am Streifen, einer am Kasten', () => {
  let { p, ipc, robo } = ipcMitZwei();
  const [x1, x2] = p.devices.find((d) => d.id === ipc).anschluesse;
  p = addConnection(p, { von: robo, nach: ipc, nachAnschluss: x2.id, port: 502 }).project;
  p = addConnection(p, { von: ipc, vonAnschluss: x1.id, nach: robo, port: 80 }).project;
  const gruppen = gruppiereVerbindungen(p);
  const geraete = new Map(p.devices.map((d) => [d.id, d]));
  const punkte = andockPunkte(gruppen, geraete);
  const d = geraete.get(ipc);
  const rein = punkte[gruppen.findIndex((g) => g.nach === ipc)];
  const raus = punkte[gruppen.findIndex((g) => g.von === ipc)];
  const s2 = anschlussRechteck(d, x2.id); const s1 = anschlussRechteck(d, x1.id);
  assert.deepEqual(rein.nach, { x: d.x, y: s2.y + s2.h / 2, richtung: 2 });
  const r = geraete.get(robo); const rr = geraetRechteck(r);
  assert.deepEqual(rein.von, { x: r.x + rr.w, y: rr.y + rr.h / 2, richtung: 0 }, 'ein Anschluss: rechts mittig am Kasten');
  const frei = andockPunkte(gruppen, geraete, undefined, { alle: false });
  assert.equal(frei[gruppen.findIndex((g) => g.nach === ipc)].von, null, 'Schalter aus: ein Anschluss bleibt frei');
  assert.ok(frei[gruppen.findIndex((g) => g.nach === ipc)].nach, 'mehrere Anschlüsse docken weiter an');
  assert.deepEqual(raus.von, { x: d.x + s1.w, y: s1.y + s1.h / 2, richtung: 0 });
});

test('andockPunkte: mehrere Pfeile am selben Anschluss verteilen sich im Streifen', () => {
  let { p, ipc } = ipcMitZwei();
  const x2 = p.devices.find((d) => d.id === ipc).anschluesse[1];
  let oben; let unten;
  ({ project: p, id: oben } = addDevice(p, { name: 'Oben', ip: '10.0.0.1', x: -400, y: -200 }));
  ({ project: p, id: unten } = addDevice(p, { name: 'Unten', ip: '10.0.0.2', x: -400, y: 300 }));
  p = addConnection(p, { von: unten, nach: ipc, nachAnschluss: x2.id, port: 502 }).project;
  p = addConnection(p, { von: oben, nach: ipc, nachAnschluss: x2.id, port: 503 }).project; // andere Ports → eigener Platz
  const gruppen = gruppiereVerbindungen(p);
  const punkte = andockPunkte(gruppen, new Map(p.devices.map((d) => [d.id, d])));
  const yVon = (id) => punkte[gruppen.findIndex((g) => g.von === id)].nach.y;
  const s = anschlussRechteck(p.devices.find((d) => d.id === ipc), x2.id);
  assert.ok(yVon(oben) < yVon(unten), 'oberes Gerät dockt weiter oben an');
  for (const id of [oben, unten]) assert.ok(yVon(id) > s.y && yVon(id) < s.y + s.h);
});

test('Linien mit Andockpunkt: gerade mit Stummel, rechtwinklig ab der festen Seite', () => {
  const a = { x: 0, y: 0, w: 100, h: 100, andock: { x: 100, y: 70, richtung: 0 } };
  const b = { x: 300, y: 0, w: 100, h: 40 };
  const g = geradePunkte(a, b);
  assert.deepEqual(g.punkte[0], [100, 70]);
  assert.deepEqual(g.punkte[1], [114, 70]);
  const ziel = { x: -300, y: 0, w: 100, h: 100, andock: { x: -300, y: 30, richtung: 2 } };
  const e = umgehePunkte({ ...a }, ziel, [a, ziel]);
  assert.deepEqual(e.punkte[0], [100, 70], 'verlässt die Quelle rechts');
  assert.deepEqual(e.punkte.at(-1), [-300, 30], 'kommt links am Ziel an');
  assert.ok(e.punkte[1][0] > 100, 'erstes Stück geht nach rechts');
  assert.ok(e.punkte.at(-2)[0] < -300, 'letztes Stück kommt von links');
});

test('portFarben und portStuecke: Port in der Farbe seiner Verwendung, je Anschluss und Richtung', () => {
  let { p, ipc, robo } = ipcMitZwei();
  const [x1, x2] = p.devices.find((d) => d.id === ipc).anschluesse;
  p = addConnection(p, { von: robo, nach: ipc, nachAnschluss: x2.id, port: 502, zweck: 'Roboter' }).project;
  p = setzeZweckFarbe(p, 'Roboter', '#123456');
  const f = portFarben(p, p.devices.find((d) => d.id === ipc));
  assert.equal(f.get(`${x2.id}|ein|502/TCP`), '#123456');
  assert.equal(f.get(`${x1.id}|ein|502/TCP`), undefined, 'nur am Anschluss der Verbindung');
  const r = portFarben(p, p.devices.find((d) => d.id === robo));
  assert.equal(r.get(`${p.devices.find((d) => d.id === robo).anschluesse[0].id}|aus|502/TCP`), '#123456');
  assert.deepEqual(portStuecke('⇢ 102, 161/UDP'), [{ text: '⇢ ' }, { text: '102', port: '102/TCP' }, { text: ', ' }, { text: '161/UDP', port: '161/UDP' }]);
});

test('geradePunkte: Ziel auf der Gegenseite → um den Kasten herum statt hindurch', () => {
  const a = { x: 0, y: 0, w: 100, h: 100, andock: { x: 100, y: 50, richtung: 0 } };
  const links = { x: -300, y: 80, w: 100, h: 40 };
  const { punkte } = geradePunkte(a, links);
  assert.deepEqual(punkte.slice(0, 4), [[100, 50], [114, 50], [114, 114], [-14, 114]], 'rechts raus, unten herum, links vorbei');
  assert.ok(punkte.at(-1)[0] <= -200, 'endet am Ziel');
});

test('andockPunkte: zwei Pfeile am einzeiligen Anschluss überdecken sich nicht (Spitze 12,8 px)', () => {
  let p = createProject();
  const neu = (f) => { const r = addDevice(p, f); p = r.project; return p.devices.at(-1); };
  const q1 = neu({ name: 'Q1', y: 0 }); const q2 = neu({ name: 'Q2', y: 400 });
  const z = neu({ name: 'Z', x: 400, y: 200, anschluesse: [{ name: 'X1', ip: '10.0.0.1' }, { name: 'X2', ip: '10.0.1.1' }] });
  for (const [q, port] of [[q1, 1], [q2, 2]]) p = addConnection(p, { von: q.id, nach: z.id, nachAnschluss: z.anschluesse[0].id, port }).project;
  const [a, b] = andockPunkte(gruppiereVerbindungen(p), new Map(p.devices.map((d) => [d.id, d]))).map((x) => x.nach.y);
  assert.equal(b - a, 12);
});

test('andockPunkte: identische Pfeile (gleicher Schlüssel) teilen sich einen Platz am Anschluss', () => {
  let { p, ipc } = ipcMitZwei();
  const x1 = p.devices.find((d) => d.id === ipc).anschluesse[0];
  const ids = [];
  for (const [name, y] of [['A', -200], ['B', 0], ['C', 300]]) {
    let id; ({ project: p, id } = addDevice(p, { name, ip: `10.0.0.${ids.length + 1}`, x: -400, y })); ids.push(id);
  }
  p = addConnection(p, { von: ids[0], nach: ipc, nachAnschluss: x1.id, port: 102 }).project;
  p = addConnection(p, { von: ids[1], nach: ipc, nachAnschluss: x1.id, port: 102 }).project;
  p = addConnection(p, { von: ids[2], nach: ipc, nachAnschluss: x1.id, port: 4011 }).project;
  const gruppen = gruppiereVerbindungen(p);
  const punkte = andockPunkte(gruppen, new Map(p.devices.map((d) => [d.id, d])));
  const y = (id) => punkte[gruppen.findIndex((g) => g.von === id)].nach.y;
  assert.equal(y(ids[0]), y(ids[1]), 'gleiche Ports → gleicher Platz');
  assert.notEqual(y(ids[0]), y(ids[2]), 'andere Ports → eigener Platz');
});

test('faechereAuf: Wege eines Bündels bleiben übereinander, andere weichen aus', () => {
  const wege = [
    { punkte: [[0, 0], [100, 0]], lx: 50, ly: 0 },
    { punkte: [[0, 0], [100, 0]], lx: 50, ly: 0 },
    { punkte: [[0, 0], [100, 0]], lx: 50, ly: 0 },
  ];
  const aus = faechereAuf(wege, ['a', 'a', undefined]);
  assert.deepEqual(aus[0].punkte, aus[1].punkte, 'Bündel gemeinsam');
  assert.notDeepEqual(aus[0].punkte, aus[2].punkte, 'anderer Weg daneben');
});

test('Überlanger Text (z. B. versehentlich eingefügt) wird nach drei Zeilen mit „…“ gekürzt, voller Text bleibt erhalten', async () => {
  const { MAX_UMBRUCH } = await import('../src/core/geometry.js');
  const lang = `192.1${' 5900/TCP 443/TCP Bedienpanel Halle X1_LAN'.repeat(30)}68.1.X`;
  const d = { x: 0, y: 0, name: 'Profinet', typ: 'Profinet', ip: lang, maske: 24, symbol: 'sonstiges', ports: [port(102)], ausgangsports: [] };
  const l = geraetLayout(d);
  const ip = l.zeilen.filter((z) => z.voll);
  assert.equal(ip.length, MAX_UMBRUCH);
  assert.ok(ip.at(-1).text.endsWith('…'));
  assert.equal(ip[0].voll, lang); // enthält schon „/“ → kein Präfix angehängt
  assert.equal(l.zeilen.length, 2 + MAX_UMBRUCH + 1); // Name, Typ, 3 IP-Zeilen, Ports
  assert.ok(l.zeilen.every((z) => [...z.text].length * 7 + l.einzug + 14 <= l.w + 8), 'passt in die Box');
  // Portlisten werden nie gekürzt
  const viele = geraetLayout({ ...d, ip: '', ports: Array.from({ length: 60 }, (_, i) => port(1000 + i)) });
  assert.ok(viele.zeilen.filter((z) => z.ports).length > MAX_UMBRUCH);
  assert.ok(viele.zeilen.every((z) => !z.voll));
});

test('Bemerkung: nur auf Wunsch, unter dem Typ, an Leerzeichen umbrochen und nach drei Zeilen gekürzt', () => {
  const d = { x: 0, y: 0, name: 'A', typ: 'SPS', ip: '192.0.2.1', ports: [], bemerkung: 'Tausch\ngeplant' };
  assert.ok(!geraetLayout(d).zeilen.some((z) => z.art === 'bemerkung'));
  const l = geraetLayout(d, true);
  assert.deepEqual(l.zeilen.map((z) => z.art), ['name', 'zeile', 'bemerkung', 'zeile']);
  assert.equal(l.zeilen[2].text, 'Tausch geplant');
  assert.equal(geraetRechteck(d, true).h, geraetRechteck(d).h + 16);
  assert.equal(geraetRechteck({ ...d, bemerkung: ' ' }, true).h, geraetRechteck(d).h);
  const text = 'Dieses Gerät wird, sobald die Halle umgebaut ist, durch ein neues ersetzt; '.repeat(5).trim();
  const lang = geraetLayout({ ...d, bemerkung: text }, true).zeilen.filter((z) => z.art === 'bemerkung');
  assert.equal(lang.length, 3);
  assert.ok(lang[2].text.endsWith('…') && lang[0].voll === text);
  assert.ok(text.startsWith(`${lang[0].text} `), 'kein Trennen mitten im Wort');
});

test('geradePunkte: Stummel am Andockpunkt einstellbar (Knickabstand)', () => {
  const a = { x: 0, y: 0, w: 100, h: 60, andock: { x: 100, y: 30, richtung: 0 } };
  const b = { x: 400, y: 200, w: 100, h: 60 };
  assert.deepEqual(geradePunkte(a, b).punkte[1], [114, 30], 'Standard 14');
  assert.deepEqual(geradePunkte(a, b, 0, 30).punkte[1], [130, 30]);
});
