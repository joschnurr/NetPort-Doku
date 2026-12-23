import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProject, addDevice, addConnection, updateDevice } from '../src/core/model.js';
import { pruefeAnlage } from '../src/core/pruefung.js';
import { kopiere, leseKopie, fuegeEin, dupliziere } from '../src/core/zwischenablage.js';
import { netzeVon, netzVon, netzMitNamen, neuesNetz, aendereNetz, ordneNetzZu } from '../src/core/netze.js';
import { schlageAnschluesseVor } from '../src/core/anschluesse.js';
import { halle, geraetVon } from './helfer-netze.js';

const arten = (p, stufe) => pruefeAnlage(p).filter((b) => b.stufe === stufe).map((b) => b.art);
const texte = (p, art) => pruefeAnlage(p).filter((b) => b.art === art).map((b) => b.text);
const setzeX = (p, id, i, felder) => updateDevice(p, id, { anschluesse: p.devices.find((d) => d.id === id).anschluesse.map((a, j) => (i === j ? { ...a, ...felder } : a)) });

test('Prüfen: zwei Maschinen mit gleichen internen IPs hinter NAT sind in Ordnung', () => {
  const { p } = halle();
  assert.deepEqual(arten(p, 'fehler'), []);
  assert.deepEqual(arten(p, 'warnung'), []);
  assert.ok(!pruefeAnlage(p).some((b) => b.art.startsWith('ip-')));
});

test('Prüfen: gleiche IP im selben Netz, IP und äußere IP außerhalb, äußere IP doppelt oder vergeben', () => {
  const { p, ids } = halle();
  assert.match(texte(updateDevice(p, ids['Panel 1'], { ip: '192.168.0.1' }), 'ip-doppelt')[0], /Panel 1.*|SPS 1 X2/);
  assert.equal(texte(updateDevice(p, ids['Panel 1'], { ip: '192.168.0.1' }), 'ip-doppelt').length, 1);
  assert.match(texte(updateDevice(p, ids['Panel 1'], { ip: '192.168.7.1' }), 'ip-netz')[0], /Panel 1.*192\.168\.7\.1.*Maschine 1/);
  assert.match(texte(setzeX(p, ids['SPS 1'], 1, { ipAussen: '10.10.10.99' }), 'aussen-netz')[0], /10\.10\.10\.99.*Prod/);
  assert.match(texte(setzeX(p, ids['SPS 1'], 1, { ipAussen: '10.10.20.250' }), 'aussen-doppelt')[0], /10\.10\.20\.250.*SPS 1 X2, SPS 2 X2/);
  assert.match(texte(setzeX(p, ids['SPS 1'], 1, { ipAussen: '10.10.20.12' }), 'aussen-doppelt')[0], /SPS 1 X2, SPS 2 X1/);
  // DHCP ohne feste IP: keine Bereichsprüfung
  assert.deepEqual(texte(updateDevice(p, ids['Panel 1'], { ip: '', dhcp: true }), 'ip-netz'), []);
});

test('Prüfen: normale Netze überschneiden sich → Fehler mit Netz als Ziel; lokale dürfen', () => {
  const { p } = halle();
  const q = neuesNetz(p, { name: 'Groß', bereich: '10.10.0.0/16' }).project;
  const b = pruefeAnlage(q).filter((x) => x.art === 'netz-ueberschneidung');
  assert.deepEqual(b.map((x) => x.stufe), ['fehler', 'fehler']);
  assert.ok(netzVon(q, b[0].netz));
});

test('Prüfen: Zugriff von außen ohne äußere IP, lokales Netz ohne „hinter“, lokale Quelle nach außen', () => {
  const { p } = halle({ mitAussen: false });
  assert.equal(texte(p, 'nat-fehlt').length, 2);
  assert.match(texte(p, 'nat-fehlt')[0], /Leitrechner → SPS 1 102\/TCP/);
  const h = halle();
  const ohne = aendereNetz(h.p, h.ids['Maschine 1'], { hinter: '' });
  assert.match(texte(ohne, 'nat-fehlt')[0], /Maschine 1/);
  const r = addConnection(h.p, { von: h.ids['Panel 1'], nach: h.ids.Leitrechner, port: 443, zweck: 'x' }).project;
  assert.equal(texte(r, 'lokal-nach-aussen').length, 1);
  assert.equal(texte(r, 'ohne-gateway').length, 0, 'nicht zusätzlich das Gateway bemängeln');
});

test('Prüfen: Gateway fehlt, wenn das Ziel in einem anderen Netz liegt – die äußere IP zählt als deren Netz', () => {
  const { p, ids } = halle();
  assert.equal(texte(updateDevice(p, ids.Leitrechner, { gateway: '' }), 'ohne-gateway').length, 4);
  const pc = addDevice(p, { name: 'PC', ip: '10.10.20.200', netz: ids.Prod });
  const x2 = geraetVon(p, 'SPS 1').anschluesse[1].id;
  const q = addConnection(pc.project, { von: pc.id, nach: ids['SPS 1'], nachAnschluss: x2, port: 102, zweck: 'x' }).project;
  assert.deepEqual(texte(q, 'ohne-gateway'), []);
});

test('Prüfen ohne Netze: Regeln mit den Zonen wie bisher', () => {
  let p = createProject();
  const g = (name, zone) => { p = addDevice(p, { name, ip: '10.0.0.1', maske: 24, zone }).project; };
  g('A', 'Z1'); g('B', 'Z2');
  assert.ok(arten(p, 'hinweis').includes('ip-zonen'));
  g('C', 'Z2');
  assert.deepEqual(arten(p, 'fehler'), ['ip-doppelt']);
  assert.match(texte(p, 'ip-doppelt')[0], /A, B, C/);
});

test('Verbinden: Vorschlag nimmt den Anschluss im selben Netz, auch bei gleichem Bereich', () => {
  const { p } = halle();
  const v = schlageAnschluesseVor(geraetVon(p, 'Panel 1'), geraetVon(p, 'SPS 1'));
  assert.equal(v.nachAnschluss, geraetVon(p, 'SPS 1').anschluesse[1].id);
  assert.equal(schlageAnschluesseVor(geraetVon(p, 'Panel 2'), geraetVon(p, 'SPS 1')).nachAnschluss, geraetVon(p, 'SPS 1').anschluesse[0].id);
});

const maschine1 = (ids) => ['SPS 1', 'Panel 1', 'Router 1'].map((n) => ids[n]);

test('Ganze Maschine duplizieren: eigenes Netz, interne IPs bleiben, äußere und Prod-IPs leer', () => {
  const { p, ids } = halle();
  const r = dupliziere(p, maschine1(ids));
  const [sps, panel, router] = r.ids.map((id) => r.project.devices.find((d) => d.id === id));
  const neu = netzMitNamen(r.project, 'Maschine 3');
  assert.deepEqual([sps.name, panel.name, router.name], ['SPS 3', 'Panel 3', 'Router 3']);
  assert.deepEqual([neu.zone, neu.lokal, neu.hinter, neu.adresse], ['Maschine 3', true, ids.Prod, '192.168.0.0']);
  assert.deepEqual(sps.anschluesse.map((a) => [a.ip, a.netz, a.ipAussen, a.zone]), [['', ids.Prod, undefined, 'Produktion'], ['192.168.0.1', neu.id, undefined, 'Maschine 3']]);
  assert.deepEqual([panel.ip, router.anschluesse[1].ip, router.anschluesse[0].ip], ['192.168.0.2', '192.168.0.254', '']);
  assert.deepEqual(r.bericht.netzeNeu, ['Maschine 3']);
  assert.equal(r.bericht.ipsGeleert, 3, 'SPS X1, SPS außen, Router WAN');
  assert.equal(netzeVon(r.project).length, 5);
  assert.ok(!pruefeAnlage(r.project).some((b) => b.art.startsWith('ip-')));
});

test('Nur ein Teil der Maschine: bleibt im Netz, vergebene IPs leer', () => {
  const { p, ids } = halle();
  const r = dupliziere(p, [ids['Panel 1']]);
  const neu = r.project.devices.find((d) => d.id === r.ids[0]);
  assert.deepEqual([neu.ip, neu.netz], ['', ids['Maschine 1']]);
  assert.equal(netzeVon(r.project).length, 4);
  assert.equal('netzeNeu' in r.bericht, false);
});

test('Andere Anlage: normales Netz über Name und Bereich erkannt, sonst mitgebracht; lokales immer neu', () => {
  const { p, ids } = halle();
  const kopie = leseKopie(JSON.stringify(kopiere(p, maschine1(ids))));
  let ziel = createProject({ name: 'Halle 2' });
  const a = neuesNetz(ziel, { name: 'prod', bereich: '10.10.20.0/24', zone: 'P2' });
  ziel = addDevice(neuesNetz(a.project, { name: 'Maschine 1', bereich: '192.168.0.0/24', lokal: true }).project, { name: 'Alt', ip: '10.10.20.150', netz: a.id }).project;
  const r = fuegeEin(ziel, kopie).project;
  assert.deepEqual(netzeVon(r).map((n) => n.name), ['prod', 'Maschine 1', 'Maschine 2']);
  assert.equal(netzeVon(r)[2].hinter, a.id);
  const sps = geraetVon(r, 'SPS 1');
  assert.deepEqual(sps.anschluesse.map((x) => [x.ip, x.ipAussen, x.zone]), [['10.10.20.11', undefined, 'P2'], ['192.168.0.1', undefined, 'Maschine 2']], 'äußere IP ist dort vergeben');
  const leer = fuegeEin(createProject(), kopie).project;
  assert.deepEqual(netzeVon(leer).map((n) => [n.name, n.lokal]), [['Prod', false], ['Maschine 1', true]]);
  assert.equal(geraetVon(leer, 'SPS 1').anschluesse[1].ipAussen, '10.10.20.150');
});

test('Gerät mit abweichend gewähltem Netz verliert beim Zuordnen „kein Netz“ nur die Zuordnung', () => {
  const { p, ids } = halle();
  const a = geraetVon(p, 'SPS 1').anschluesse[1];
  const q = ordneNetzZu(p, ids['SPS 1'], a.id, '');
  assert.deepEqual([geraetVon(q, 'SPS 1').anschluesse[1].netz, geraetVon(q, 'SPS 1').anschluesse[1].zone], [undefined, 'Maschine 1']);
});
