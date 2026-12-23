import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProject, addDevice, updateDevice } from '../src/core/model.js';
import { parseProject, serializeProject } from '../src/core/io.js';
import { sicht } from '../src/core/anschluesse.js';
import { geraetZeilen } from '../src/core/geometry.js';
import { netzeVon, netzVon, leseBereich, bereichText, neuesNetz, aendereNetz, loescheNetz, ordneNetzZu, regelIp, netzuebergang, schlageNetzeVor, uebernehmeVorschlaege, natListe } from '../src/core/netze.js';
import { halle, geraetVon } from './helfer-netze.js';

test('Bereich lesen: Hostadresse wird zur Netzadresse, Maske in beiden Schreibweisen', () => {
  assert.deepEqual(leseBereich('10.10.20.5/24'), { adresse: '10.10.20.0', praefix: 24 });
  assert.deepEqual(leseBereich('10.10.20.0 255.255.254.0'), { adresse: '10.10.20.0', praefix: 23 });
  for (const x of ['', '10.10.20.0', '10.10.20.0/33', '10.10.300.0/24', 'Prod', '10.10.20.0/0']) assert.ok(leseBereich(x).error, x);
  assert.equal(bereichText({ adresse: '10.0.0.0', praefix: 8 }), '10.0.0.0/8');
});

test('Netz anlegen und ändern: Name eindeutig, Gateway im Bereich, VLAN 1–4094, lokal nur hinter normalem Netz', () => {
  const { p, ids } = halle();
  const fehler = (f) => neuesNetz(p, { name: 'Neu', bereich: '172.16.0.0/24', ...f }).error;
  assert.equal(fehler({}), undefined);
  assert.ok(fehler({ name: ' ' })); assert.ok(fehler({ name: 'PROD' }));
  assert.ok(fehler({ gateway: '10.1.1.1' })); assert.ok(fehler({ gateway: 'abc' }));
  assert.ok(fehler({ vlan: '0' })); assert.ok(fehler({ vlan: '4095' })); assert.ok(fehler({ vlan: 'x' }));
  assert.ok(fehler({ lokal: true, hinter: ids['Maschine 1'] }));
  assert.equal(netzVon(neuesNetz(p, { name: 'Neu', bereich: '172.16.0.0/24', hinter: ids.Prod }).project, 'x'), undefined);
  // Nicht lokal → kein „hinter“; wird Prod lokal, verlieren die Maschinen es.
  const q = aendereNetz(p, ids.Prod, { lokal: true });
  assert.deepEqual(netzeVon(q).map((n) => n.hinter), ['', '', '', '']);
  assert.equal(geraetVon(q, 'SPS 1').anschluesse[1].ipAussen, undefined, 'ohne „hinter“ keine äußere IP');
  assert.equal(aendereNetz(p, ids.Prod, { vlan: '20' }), p, 'unverändert → dasselbe Objekt');
});

test('Netz ist führend: Maske und Zone kommen von dort, Gateway nur wo es noch das alte ist', () => {
  let { p, ids } = halle();
  assert.deepEqual([geraetVon(p, 'SPS 1').maske, geraetVon(p, 'SPS 1').zone, geraetVon(p, 'SPS 1').anschluesse[1].zone], [24, 'Produktion', 'Maschine 1']);
  p = updateDevice(p, ids['SPS 2'], { gateway: '10.10.20.9', maske: 16, zone: 'anders' });
  assert.deepEqual([geraetVon(p, 'SPS 2').maske, geraetVon(p, 'SPS 2').zone], [24, 'Produktion']);
  p = aendereNetz(p, ids.Prod, { bereich: '10.10.20.0/23', gateway: '10.10.20.254', zone: 'Halle' });
  assert.deepEqual(['SPS 1', 'SPS 2'].map((n) => [geraetVon(p, n).maske, geraetVon(p, n).gateway, geraetVon(p, n).zone]), [[23, '10.10.20.254', 'Halle'], [23, '10.10.20.9', 'Halle']]);
  // Netz ohne Zone: Zone bleibt am Anschluss frei.
  p = aendereNetz(p, ids.Prod, { zone: '' });
  p = updateDevice(p, ids['SPS 1'], { zone: 'eigene' });
  assert.equal(geraetVon(p, 'SPS 1').zone, 'eigene');
});

test('Zuordnen belegt das Gateway vor, ein abweichendes bleibt; Löschen lässt Maske, Gateway und Zone stehen', () => {
  let { p, ids } = halle();
  const neu = addDevice(p, { name: 'Neu', ip: '10.10.20.77' }); p = neu.project;
  const a = () => geraetVon(p, 'Neu').anschluesse[0];
  p = ordneNetzZu(p, neu.id, a().id, ids.Prod);
  assert.deepEqual([a().maske, a().gateway, a().zone, a().netz, geraetVon(p, 'Neu').netz], [24, '10.10.20.1', 'Produktion', ids.Prod, ids.Prod]);
  p = ordneNetzZu(p, neu.id, a().id, ids.Server);
  assert.equal(a().gateway, '10.10.10.1');
  p = loescheNetz(p, ids.Server);
  assert.deepEqual([a().maske, a().gateway, a().zone, a().netz], [24, '10.10.10.1', 'Server', undefined]);
  p = loescheNetz(p, ids.Prod);
  assert.equal(netzVon(p, ids['Maschine 1']).hinter, '');
  assert.equal(geraetVon(p, 'SPS 1').anschluesse[1].ipAussen, undefined);
});

test('Regel-Adresse: äußere IP nur, wenn das Ziel lokal ist und die Quelle außerhalb steht', () => {
  const { p } = halle();
  const s = (n, i) => sicht(geraetVon(p, n), geraetVon(p, n).anschluesse[i].id);
  assert.deepEqual(regelIp(p, s('Leitrechner', 0), s('SPS 1', 0)), { ip: '10.10.20.11', nat: false, fehlt: false });
  assert.deepEqual(regelIp(p, s('Leitrechner', 0), s('SPS 1', 1)), { ip: '10.10.20.150', nat: true, fehlt: false });
  assert.deepEqual(regelIp(p, s('Panel 1', 0), s('SPS 1', 1)), { ip: '192.168.0.1', nat: false, fehlt: false });
  assert.deepEqual(regelIp(p, s('Panel 2', 0), s('SPS 1', 1)), { ip: '10.10.20.150', nat: true, fehlt: false }, 'gleicher Bereich, andere Maschine');
  assert.deepEqual(regelIp(p, s('Leitrechner', 0), s('Panel 1', 0)), { ip: '', nat: true, fehlt: true });
  assert.deepEqual(regelIp(p, s('Panel 1', 0), s('Leitrechner', 0)), { ip: '10.10.10.5', nat: false, fehlt: false });
  assert.equal(netzuebergang(p, s('Leitrechner', 0), s('SPS 1', 1)), 'Server → Maschine 1');
  assert.equal(netzuebergang(p, s('Panel 1', 0), s('SPS 1', 1)), 'intern');
  assert.equal(netzuebergang(p, { ip: '1.1.1.1' }, s('SPS 1', 1)), '');
});

test('Datei: Netze und äußere IPs überstehen Speichern und Öffnen; ohne Netze kommt kein Feld dazu', () => {
  const { p } = halle();
  assert.deepEqual(parseProject(serializeProject(p)).project, p);
  const ohne = addDevice(createProject(), { name: 'A', ip: '10.0.0.1' }).project;
  assert.doesNotMatch(serializeProject(ohne), /netz|ipAussen/);
  assert.equal('netze' in parseProject(serializeProject(ohne)).project, false);
});

test('Datei mit kaputten Netzen: Ungültiges fällt mit Hinweis weg, das Netz bleibt führend', () => {
  const { p, ids } = halle();
  const roh = JSON.parse(serializeProject(p));
  roh.netze.push({ id: 'n-x', name: 'Prod', adresse: '1.1.1.0', praefix: 24 }, { id: 'n-y', name: 'Kaputt', adresse: 'x', praefix: 24 }, null);
  roh.netze[2].hinter = 'gibtsnicht';
  roh.devices[1].anschluesse[0].maske = 8;
  roh.devices[2].anschluesse[0].netz = 'gibtsnicht';
  const r = parseProject(JSON.stringify(roh));
  assert.equal(r.project.netze.length, 4);
  assert.match(r.warnung, /3 .*Netz/);
  assert.equal(netzVon(r.project, ids['Maschine 1']).hinter, '');
  assert.equal(r.project.devices[1].anschluesse[0].maske, 24);
  assert.equal(r.project.devices[2].anschluesse[0].netz, undefined);
});

test('Vorschläge aus vorhandenen Adressen: gleicher Bereich in mehreren Zonen → lokal, ohne Maske außen vor', () => {
  let p = createProject();
  const g = (name, ip, zone, gateway = '', maske = 24) => { p = addDevice(p, { name, ip, zone, gateway, maske }).project; };
  g('S1', '10.0.0.5', 'Büro', '10.0.0.1'); g('S2', '10.0.0.6', '', '10.0.0.1');
  g('M1', '192.168.0.1', 'Zelle 1'); g('M2', '192.168.0.1', 'Zelle 2'); g('Ohne', '10.0.0.9', '', '', null); g('Text', 'dhcp ?', '');
  const v = schlageNetzeVor(p);
  assert.deepEqual(v.map((x) => [x.name, x.bereich, x.gateway, x.zone, x.lokal, x.anschluesse.length]),
    [['Büro', '10.0.0.0/24', '10.0.0.1', 'Büro', false, 2], ['Zelle 1', '192.168.0.0/24', '', 'Zelle 1', true, 1], ['Zelle 2', '192.168.0.0/24', '', 'Zelle 2', true, 1]]);
  const r = uebernehmeVorschlaege(p, v);
  assert.equal(r.netze.length, 3);
  assert.equal(geraetVon(r, 'S2').zone, 'Büro');
  assert.equal(geraetVon(r, 'Ohne').netz, undefined);
  assert.deepEqual(schlageNetzeVor(r), []);
  assert.ok(uebernehmeVorschlaege(p, v.map((x) => ({ ...x, name: 'gleich' }))).error);
  // Bereich gibt es schon als normales Netz → Zuordnung statt neuem Netz.
  const q = addDevice(r, { name: 'S3', ip: '10.0.0.7', maske: 24 }).project;
  assert.deepEqual(schlageNetzeVor(q).map((x) => [x.name, x.vorhanden]), [['Büro', geraetVon(r, 'S1').netz]]);
  assert.equal(geraetVon(uebernehmeVorschlaege(q, schlageNetzeVor(q)), 'S3').netz, geraetVon(r, 'S1').netz);
});

test('NAT-Liste und Kasten auf dem Blatt', () => {
  const { p } = halle();
  assert.deepEqual(natListe(p).map((z) => [z.netz.name, z.geraet.name, z.anschluss.name, z.anschluss.ipAussen ?? '', z.anschluss.ip, z.hinter.name]).slice(0, 3),
    [['Maschine 1', 'Panel 1', 'X1', '', '192.168.0.2', 'Prod'], ['Maschine 1', 'Router 1', 'LAN', '', '192.168.0.254', 'Prod'], ['Maschine 1', 'SPS 1', 'X2', '10.10.20.150', '192.168.0.1', 'Prod']]);
  assert.ok(geraetZeilen(geraetVon(p, 'SPS 1')).includes('außen 10.10.20.150'));
});
