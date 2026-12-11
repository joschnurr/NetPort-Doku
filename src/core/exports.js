// Ausgaben als Tabelle: Regel-Freigabeliste (eine Zeile je Verbindung, so wie die Kunden-IT
// sie für die Firewall braucht) und Geräteliste (alle Geräte, auch ohne Verbindung). Beide
// lassen sich auch wieder importieren (csvimport.js) – die Spaltennamen sind die Schnittstelle.
import { dienstName } from './pool.js';
import { maskeAusPraefix, ipMitPraefix } from './netz.js';

// CSV: vollständig (für Excel und Import).
export const SPALTEN = [
  'Nr.', 'Quelle', 'Quell-Typ', 'Quell-IP', 'Quell-Subnetzmaske', 'Quell-Gateway', 'Quell-Zone',
  'Ziel', 'Ziel-Typ', 'Ziel-IP', 'Ziel-Subnetzmaske', 'Ziel-Gateway', 'Ziel-Zone',
  'Port', 'Protokoll', 'Dienst', 'Verwendung', 'Bemerkung',
];

// Druck: kompakt für A4 quer – IP mit /Präfix, ohne Typ, Maske und Gateway.
export const DRUCK_SPALTEN = ['Nr.', 'Quelle', 'Quell-IP', 'Quell-Zone', 'Ziel', 'Ziel-IP', 'Ziel-Zone', 'Port', 'Protokoll', 'Dienst', 'Verwendung', 'Bemerkung'];

export const GERAETE_SPALTEN = ['Name', 'Typ', 'IP', 'Subnetzmaske', 'Gateway', 'Zone', 'Eingangsports', 'Ausgangsports', 'Bemerkung'];

const vergleich = (a, b) => a.localeCompare(b, 'de', { sensitivity: 'base', numeric: true });
const maske = (d) => (Number.isInteger(d.maske) ? maskeAusPraefix(d.maske) : '');

function verbindungen(project) {
  const geraete = new Map(project.devices.map((d) => [d.id, d]));
  return project.connections
    .map((c) => ({ c, von: geraete.get(c.von), nach: geraete.get(c.nach) }))
    .filter((z) => z.von && z.nach)
    .sort((x, y) => vergleich(x.von.name, y.von.name) || vergleich(x.nach.name, y.nach.name)
      || x.c.port - y.c.port || vergleich(x.c.protokoll, y.c.protokoll))
    .map((z) => ({ ...z, dienst: dienstName(z.nach.ports, z.c.port, z.c.protokoll, z.von.ausgangsports) }));
}

export function freigabeZeilen(project) {
  return verbindungen(project).map(({ c, von, nach, dienst }, i) => [
    String(i + 1),
    von.name, von.typ, von.ip, maske(von), von.gateway ?? '', von.zone,
    nach.name, nach.typ, nach.ip, maske(nach), nach.gateway ?? '', nach.zone,
    String(c.port), c.protokoll, dienst, c.zweck, c.bemerkung,
  ]);
}

export function druckZeilen(project) {
  return verbindungen(project).map(({ c, von, nach, dienst }, i) => [
    String(i + 1), von.name, ipMitPraefix(von), von.zone, nach.name, ipMitPraefix(nach), nach.zone,
    String(c.port), c.protokoll, dienst, c.zweck, c.bemerkung,
  ]);
}

// Ports als Text: „102 S7, 443 HTTPS, 161/UDP SNMP“ (TCP ohne Angabe) – so liest der Import sie auch.
export const portsAlsText = (ports) => (ports ?? [])
  .map((p) => `${p.port}${p.protokoll === 'TCP' ? '' : `/${p.protokoll}`}${p.bezeichnung ? ` ${p.bezeichnung}` : ''}`).join(', ');

export function geraeteZeilen(project) {
  return [...project.devices].sort((a, b) => vergleich(a.name, b.name)).map((d) => [
    d.name, d.typ, d.ip, maske(d), d.gateway ?? '', d.zone, portsAlsText(d.ports), portsAlsText(d.ausgangsports), d.bemerkung,
  ]);
}

const feld = (wert) => {
  const s = String(wert ?? '');
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(kopf, zeilen) {
  return '﻿' + [kopf, ...zeilen].map((z) => z.map(feld).join(';') + '\r\n').join('');
}
