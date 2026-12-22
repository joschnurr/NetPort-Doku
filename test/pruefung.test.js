import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProject, addDevice, addConnection } from '../src/core/model.js';
import { pruefeAnlage } from '../src/core/pruefung.js';
import { ladeSeite } from './helfer-ui.js';

// geraete: Felder je Gerät; verbindungen: [von, nach, port, zweck] als Index.
function anlage(geraete, verbindungen = []) {
  let p = createProject(); const ids = [];
  for (const g of geraete) { const r = addDevice(p, g); p = r.project; ids.push(r.id); }
  for (const [a, b, port, zweck = 'Test'] of verbindungen) p = addConnection(p, { von: ids[a], nach: ids[b], port, zweck }).project;
  return { p, ids };
}
const arten = (p, ...ohne) => pruefeAnlage(p).map((b) => b.art).filter((a) => !ohne.includes(a));

test('saubere Anlage: keine Befunde', () => {
  const { p } = anlage([{ name: 'A', ip: '192.0.2.1', maske: 24 }, { name: 'B', ip: '192.0.2.2', maske: 24 }], [[0, 1, 443]]);
  assert.deepEqual(pruefeAnlage(p), []);
  assert.deepEqual(pruefeAnlage(createProject()), []);
});

test('doppelte IP: Fehler; auch mit /24 geschrieben und über mehrere Anschlüsse; je Zone nur Hinweis', () => {
  const { p, ids } = anlage([{ name: 'A', ip: '192.0.2.1', maske: 24 }, { name: 'B', anschluesse: [{ name: 'X1', ip: '10.0.0.1', maske: 24 }, { name: 'X2', ip: '192.0.2.1/24' }] }]);
  const [b] = pruefeAnlage(p);
  assert.equal(b.stufe, 'fehler'); assert.match(b.text, /192\.0\.2\.1 .*A, B X2/); assert.equal(b.geraet, ids[1]);
  const zellen = (z1, z2) => arten(anlage([{ name: 'A', ip: '192.0.2.1', maske: 24, zone: z1 }, { name: 'B', ip: '192.0.2.1', maske: 24, zone: z2 }]).p, 'ohne-verbindung');
  assert.deepEqual(zellen('Zelle 1', 'Zelle 2'), ['ip-zonen']);
  assert.deepEqual(zellen('Zelle 1', 'zelle 1 '), ['ip-doppelt']);
  assert.deepEqual(zellen('Zelle 1', ''), ['ip-doppelt'], 'ohne Zone lässt sich das nicht trennen');
});

test('ungültige Adressen: Oktett, Netz- und Broadcast-Adresse, Gateway; /31 und /32 sind erlaubt', () => {
  const eins = (g) => arten(anlage([{ name: 'A', ...g }]).p, 'ohne-verbindung');
  assert.deepEqual(eins({ ip: '192.0.2.300', maske: 24 }), ['ip-ungueltig']);
  assert.deepEqual(eins({ ip: '192.0.2.0', maske: 24 }), ['netzadresse']);
  assert.deepEqual(eins({ ip: '192.0.2.255', maske: 24 }), ['broadcast']);
  assert.deepEqual(eins({ ip: '192.0.2.127', maske: 25 }), ['broadcast']);
  assert.deepEqual(eins({ ip: '192.0.2.0', maske: 31 }), []);
  assert.deepEqual(eins({ ip: '192.0.2.255', maske: 32 }), []);
  assert.deepEqual(eins({ ip: '192.0.2.5', maske: 24, gateway: '10.0.0.1' }), ['gateway']);
  assert.deepEqual(eins({ ip: '192.0.2.5', maske: 24, gateway: '192.0.2.5' }), ['gateway-selbst']);
  assert.deepEqual(eins({ ip: '192.0.2.5' }), ['ohne-maske']);
  assert.deepEqual(eins({ ip: 'VPN Kunde' }), [], 'Freitext bleibt erlaubt');
  assert.deepEqual(eins({ ip: 'dhcp ?' }), ['dhcp-text']);
});

test('Namen und Hostnamen: doppelt (Groß/Klein egal), ungültig', () => {
  const { p } = anlage([{ name: 'SPS', hostname: 'srv01' }, { name: 'sps', hostname: 'SRV01' }, { name: 'C', hostname: 'mein server' }]);
  assert.deepEqual(arten(p, 'ohne-verbindung'), ['name-doppelt', 'hostname-doppelt', 'hostname']);
});

test('Verbindungen: ohne Verwendung, ohne IP, DHCP ohne Hostname, anderes Netz ohne Gateway', () => {
  const g = [{ name: 'A', ip: '192.0.2.1', maske: 24 }, { name: 'B' }, { name: 'C', dhcp: true }, { name: 'D', dhcp: true, hostname: 'd1' }, { name: 'E', ip: '10.0.0.1', maske: 8 }];
  const { p } = anlage(g, [[0, 1, 80], [0, 2, 80], [0, 3, 80, ''], [0, 4, 80]]);
  assert.deepEqual(arten(p), ['ohne-ip', 'dhcp-ohne-hostname', 'ohne-verwendung', 'ohne-gateway']);
});

test('schwerste Befunde zuerst', () => {
  const { p } = anlage([{ name: 'A', ip: '192.0.2.1' }, { name: 'B', ip: '192.0.2.1' }]);
  const stufen = pruefeAnlage(p).map((b) => b.stufe);
  assert.deepEqual(stufen, [...stufen].sort((a, b) => ['fehler', 'warnung', 'hinweis'].indexOf(a) - ['fehler', 'warnung', 'hinweis'].indexOf(b)));
});

test('Oberfläche: Prüfen listet Befunde, Klick wählt das Gerät und schließt; leere Anlage ist in Ordnung', async () => {
  const s = await ladeSeite();
  s.klick(s.$('.kopf [data-aktion="pruefen"]'));
  assert.match(s.$('.dialog').textContent, /Nichts gefunden/);
  s.klick(s.$('.dialog [data-aktion="ok"]'));
  s.klick(s.$('[data-typ="Server"]')); s.klick(s.$('[data-typ="SPS"]'));
  for (const f of s.$$('.geraete-tabelle tbody [name="ip"]')) s.setze(f, '192.0.2.1');
  s.klick(s.$('.kopf [data-aktion="pruefen"]'));
  const [b] = s.$$('.pruefung [data-befund]');
  assert.match(b.textContent, /mehrfach vergeben: Server, SPS/);
  s.klick(b);
  assert.equal(s.$('.dialog'), null);
  assert.equal(s.$('#pool .geraete .ausgewaehlt .name').textContent, 'SPS');
});
