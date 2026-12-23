import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProject, addDevice, updateDevice } from '../src/core/model.js';
import { pruefeAnlage } from '../src/core/pruefung.js';
import { kopiere, leseKopie, fuegeEin, dupliziere } from '../src/core/zwischenablage.js';
import { netzeVon, neuesNetz, ordneNetzZu } from '../src/core/netze.js';
import { schlageAnschluesseVor } from '../src/core/anschluesse.js';
import { halle, geraetVon } from './helfer-netze.js';

const arten = (p, stufe) => pruefeAnlage(p).filter((b) => b.stufe === stufe).map((b) => b.art);
const texte = (p, art) => pruefeAnlage(p).filter((b) => b.art === art).map((b) => b.text);

test('Prüfen: zwei Maschinen mit gleichen IPs in eigenen Netzen sind in Ordnung', () => {
  const { p } = halle();
  assert.deepEqual(arten(p, 'fehler'), []);
  assert.deepEqual(arten(p, 'warnung'), []);
  assert.ok(!pruefeAnlage(p).some((b) => b.art.startsWith('ip-')));
});

test('Prüfen: gleiche IP im selben Netz, IP außerhalb des Netzes', () => {
  const { p, ids } = halle();
  assert.match(texte(updateDevice(p, ids['Panel 1'], { ip: '192.168.0.1' }), 'ip-doppelt')[0], /Panel 1.*|SPS 1 X2/);
  assert.equal(texte(updateDevice(p, ids['Panel 1'], { ip: '192.168.0.1' }), 'ip-doppelt').length, 1);
  assert.match(texte(updateDevice(p, ids['Panel 1'], { ip: '192.168.7.1' }), 'ip-netz')[0], /Panel 1.*192\.168\.7\.1.*Maschine 1/);
  // DHCP ohne feste IP: keine Bereichsprüfung
  assert.deepEqual(texte(updateDevice(p, ids['Panel 1'], { ip: '', dhcp: true }), 'ip-netz'), []);
});

test('Prüfen: gleiche und sich überschneidende Netze werden nicht gemeldet', () => {
  const { p } = halle();
  const q = neuesNetz(neuesNetz(p, { name: 'Groß', bereich: '10.10.0.0/16' }).project, { name: 'Prod 2', bereich: '10.10.20.0/24' }).project;
  assert.deepEqual(pruefeAnlage(q), pruefeAnlage(p));
});

test('Prüfen: Gateway fehlt, wenn das Ziel in einem anderen Netz liegt', () => {
  const { p, ids } = halle();
  assert.equal(texte(updateDevice(p, ids.Leitrechner, { gateway: '' }), 'ohne-gateway').length, 4);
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

test('Maschine duplizieren: bleibt in ihren Netzen, vergebene IPs leer, Namen fortlaufend', () => {
  const { p, ids } = halle();
  const r = dupliziere(p, maschine1(ids));
  const neu = r.ids.map((id) => r.project.devices.find((d) => d.id === id));
  assert.deepEqual(neu.map((d) => d.name), ['SPS 3', 'Panel 3', 'Router 3']);
  assert.deepEqual(neu[0].anschluesse.map((a) => [a.ip, a.netz]), [['', ids.Prod], ['', ids['Maschine 1']]]);
  assert.equal(r.bericht.ipsGeleert, 5);
  assert.equal(netzeVon(r.project), netzeVon(p));
  assert.equal('netzeNeu' in r.bericht, false);
});

test('Andere Anlage: Netz über Name und Bereich erkannt, sonst mitgebracht; IP nur im selben Netz vergeben', () => {
  const { p, ids } = halle();
  const kopie = leseKopie(JSON.stringify(kopiere(p, maschine1(ids))));
  const a = neuesNetz(createProject({ name: 'Halle 2' }), { name: 'prod', bereich: '10.10.20.0/24', zone: 'P2' });
  let ziel = neuesNetz(a.project, { name: 'Maschine 1', bereich: '172.16.0.0/24' }).project;
  const b = neuesNetz(ziel, { name: 'Zelle', bereich: '192.168.0.0/24' });
  ziel = addDevice(b.project, { name: 'Alt', ip: '10.10.20.11', netz: a.id }).project;
  ziel = addDevice(ziel, { name: 'Alt 2', ip: '192.168.0.1', netz: b.id }).project;
  const r = fuegeEin(ziel, kopie);
  assert.deepEqual(netzeVon(r.project).map((n) => n.name), ['prod', 'Maschine 1', 'Zelle', 'Maschine 2']);
  assert.deepEqual(r.bericht.netzeNeu, ['Maschine 2']);
  assert.deepEqual(geraetVon(r.project, 'SPS 1').anschluesse.map((x) => [x.ip, x.zone]), [['', 'P2'], ['192.168.0.1', 'Maschine 2']]);
  // Ohne Netzangabe zählt die Adresse allein.
  const ohne = fuegeEin(addDevice(createProject(), { name: 'Alt', ip: '192.168.0.1' }).project, kopie).project;
  assert.equal(geraetVon(ohne, 'SPS 1').anschluesse[1].ip, '');
});

test('Gerät mit abweichend gewähltem Netz verliert beim Zuordnen „kein Netz“ nur die Zuordnung', () => {
  const { p, ids } = halle();
  const a = geraetVon(p, 'SPS 1').anschluesse[1];
  const q = ordneNetzZu(p, ids['SPS 1'], a.id, '');
  assert.deepEqual([geraetVon(q, 'SPS 1').anschluesse[1].netz, geraetVon(q, 'SPS 1').anschluesse[1].zone], [undefined, 'Maschine 1']);
});
