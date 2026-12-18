import { test } from 'node:test';
import assert from 'node:assert/strict';
import { praefixAusEingabe, maskeAusPraefix, maskeText, normalisiereGateway, netzInfo, ipMitPraefix } from '../src/core/netz.js';
import { createProject, addDevice } from '../src/core/model.js';
import { parseProject, serializeProject } from '../src/core/io.js';
import { geraetZeilen } from '../src/core/geometry.js';
import { dupliziere } from '../src/core/zwischenablage.js';
// Ein Gerät duplizieren (seit 0.9 über Kopieren/Einfügen, mit Verbindungen).
const dupliziereGeraet = (p, id) => { const r = dupliziere(p, [id]); return r.error ? r : { project: r.project, id: r.ids[0] }; };

test('Subnetzmaske: /24, 24 und 255.255.255.0 ergeben dasselbe; Anzeige in beiden Schreibweisen', () => {
  for (const e of ['/24', '24', ' / 24 ', '255.255.255.0', '255.255.255.0 /24', '255.255.255.0/24']) assert.deepEqual(praefixAusEingabe(e), { praefix: 24 }, e);
  assert.equal(maskeAusPraefix(24), '255.255.255.0');
  assert.equal(maskeText(24), '255.255.255.0 /24');
  assert.equal(maskeText(null), '');
  assert.deepEqual(praefixAusEingabe(''), { praefix: null });
});

test('Subnetzmaske: Randfälle und krumme Präfixe', () => {
  assert.equal(maskeAusPraefix(0), '0.0.0.0');
  assert.equal(maskeAusPraefix(32), '255.255.255.255');
  assert.equal(maskeAusPraefix(27), '255.255.255.224');
  assert.equal(maskeAusPraefix(16), '255.255.0.0');
  assert.equal(maskeAusPraefix(9), '255.128.0.0');
  assert.deepEqual(praefixAusEingabe('255.255.255.252'), { praefix: 30 });
  assert.deepEqual(praefixAusEingabe('0.0.0.0'), { praefix: 0 });
  assert.deepEqual(praefixAusEingabe('255.255.255.255'), { praefix: 32 });
  for (let p = 0; p <= 32; p += 1) assert.deepEqual(praefixAusEingabe(maskeAusPraefix(p)), { praefix: p }, `/${p}`);
});

test('Subnetzmaske: Ungültiges wird mit verständlicher Meldung abgelehnt', () => {
  assert.match(praefixAusEingabe('/33').error, /Ungültige Subnetzmaske/);
  assert.match(praefixAusEingabe('255.0.255.0').error, /zusammenhängen/);
  assert.match(praefixAusEingabe('255.255.255.0 /16').error, /passen nicht/);
  assert.match(praefixAusEingabe('256.0.0.0').error, /Ungültige/);
  assert.match(praefixAusEingabe('abc').error, /Ungültige/);
});

test('Gateway: IPv4 wird geprüft und vereinheitlicht', () => {
  assert.deepEqual(normalisiereGateway(' 192.168.001.1 '), { gateway: '192.168.1.1' });
  assert.deepEqual(normalisiereGateway(''), { gateway: '' });
  assert.match(normalisiereGateway('192.168.1').error, /Gateway/);
  assert.match(normalisiereGateway('192.168.1.300').error, /Gateway/);
});

test('Netzinfo: Netzadresse und ob das Gateway im Netz liegt', () => {
  assert.deepEqual(netzInfo({ ip: '192.168.1.10', maske: 24, gateway: '192.168.1.1' }), { netz: '192.168.1.0/24', gatewayImNetz: true });
  assert.deepEqual(netzInfo({ ip: '192.168.1.10', maske: 24, gateway: '192.168.2.1' }), { netz: '192.168.1.0/24', gatewayImNetz: false });
  assert.deepEqual(netzInfo({ ip: '10.1.2.3/16', maske: null, gateway: '' }), { netz: '10.1.0.0/16', gatewayImNetz: null });
  assert.deepEqual(netzInfo({ ip: 'DHCP', maske: 24, gateway: '' }), { netz: '', gatewayImNetz: null });
});

test('Gerät: Maske und Gateway im Modell, in der Box, beim Duplizieren und in der Datei', () => {
  const a = addDevice(createProject(), { name: 'SPS', ip: '192.168.1.10', maske: 24, gateway: '192.168.1.1' });
  const d = a.project.devices[0];
  assert.equal(ipMitPraefix(d), '192.168.1.10/24');
  assert.deepEqual(geraetZeilen(d), ['SPS', '192.168.1.10/24', 'GW 192.168.1.1']);
  assert.equal(ipMitPraefix({ ip: '10.0.0.0/8', maske: 24 }), '10.0.0.0/8', 'vorhandenes Präfix bleibt');
  const kopie = dupliziereGeraet(a.project, a.id).project.devices[1];
  assert.deepEqual([kopie.ip, kopie.maske, kopie.gateway], ['', 24, '192.168.1.1']);
  const gelesen = parseProject(serializeProject(a.project)).project.devices[0];
  assert.deepEqual([gelesen.maske, gelesen.gateway], [24, '192.168.1.1']);
  const roh = JSON.parse(serializeProject(a.project));
  const x1 = roh.devices[0].anschluesse[0]; // seit 0.8 zählt die Anschlussliste
  x1.maske = '255.255.0.0';
  assert.equal(parseProject(JSON.stringify(roh)).project.devices[0].maske, 16, 'Maske als Text wird umgerechnet');
  x1.maske = '255.0.255.0';
  x1.gateway = 'kaputt';
  const r = parseProject(JSON.stringify(roh));
  assert.deepEqual([r.project.devices[0].maske, r.project.devices[0].gateway], [null, '']);
  assert.match(r.warnung, /2 ungültige Subnetzmaske/);
  delete x1.maske; delete x1.gateway;
  const alt = parseProject(JSON.stringify(roh)).project.devices[0];
  assert.deepEqual([alt.maske, alt.gateway], [null, ''], 'ältere Dateien ohne die Felder');
});
