// Beispielanlage mit Netzen (erfundene Werte): Server, Produktion und zwei baugleiche Maschinen mit
// gleichen internen IPs. SPS und NAT-Router haben X1 in der Produktion und X2 im Maschinennetz.
import assert from 'node:assert/strict';
import { createProject, addDevice, addConnection } from '../src/core/model.js';
import { neuesNetz } from '../src/core/netze.js';

export function halle({ mitAussen = true } = {}) {
  let p = createProject({ name: 'Halle' });
  const ids = {};
  const netz = (name, felder) => { const r = neuesNetz(p, { name, ...felder }); assert.ok(!r.error, r.error); p = r.project; ids[name] = r.id; };
  const geraet = (name, felder) => { const r = addDevice(p, { name, ...felder }); p = r.project; ids[name] = r.id; };
  const anschluss = (name, i) => p.devices.find((d) => d.id === ids[name]).anschluesse[i].id;
  const verbinde = (von, vi, nach, ni, port, zweck) => {
    const r = addConnection(p, { von: ids[von], vonAnschluss: anschluss(von, vi), nach: ids[nach], nachAnschluss: anschluss(nach, ni), port, zweck });
    assert.ok(!r.error, r.error); p = r.project;
  };
  netz('Server', { bereich: '10.10.10.0/24', gateway: '10.10.10.1', vlan: '10', zone: 'Server' });
  netz('Prod', { bereich: '10.10.20.0/24', gateway: '10.10.20.1', vlan: '20', zone: 'Produktion' });
  geraet('Leitrechner', { ip: '10.10.10.5', netz: ids.Server, gateway: '10.10.10.1' });
  for (const n of [1, 2]) {
    const m = `Maschine ${n}`;
    netz(m, { bereich: '192.168.0.0/24', zone: m, lokal: true, hinter: ids.Prod });
    geraet(`SPS ${n}`, { x: 300, y: n * 300, anschluesse: [
      { name: 'X1', ip: `10.10.20.1${n}`, netz: ids.Prod, gateway: '10.10.20.1' },
      { name: 'X2', ip: '192.168.0.1', netz: ids[m], ipAussen: mitAussen ? `10.10.20.${n}50` : '' },
    ] });
    geraet(`Panel ${n}`, { x: 600, y: n * 300, ip: '192.168.0.2', netz: ids[m] });
    geraet(`Router ${n}`, { x: 900, y: n * 300, anschluesse: [
      { name: 'WAN', ip: `10.10.20.10${n}`, netz: ids.Prod, gateway: '10.10.20.1' },
      { name: 'LAN', ip: '192.168.0.254', netz: ids[m] },
    ] });
    verbinde('Leitrechner', 0, `SPS ${n}`, 0, 102, 'Produktion');
    verbinde('Leitrechner', 0, `SPS ${n}`, 1, 102, 'Fernwartung');
    verbinde(`Panel ${n}`, 0, `SPS ${n}`, 1, 102, 'Bedienung');
  }
  return { p, ids };
}
export const geraetVon = (p, name) => p.devices.find((d) => d.name === name);
