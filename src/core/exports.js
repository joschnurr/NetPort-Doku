// Ausgaben als Tabelle: Regel-Freigabeliste (eine Zeile je Verbindung, so wie die Kunden-IT
// sie für die Firewall braucht) und Geräteliste (alle Geräte, auch ohne Verbindung). Beide
// lassen sich auch wieder importieren (csvimport.js) – die Spaltennamen sind die Schnittstelle.
import { dienstName } from './pool.js';
import { maskeAusPraefix, ipMitPraefix, ipKurz, IP_MAX } from './netz.js';
import { sicht, anschluesseVon, hatMehrere } from './anschluesse.js';

// CSV: vollständig (für Excel und Import).
export const SPALTEN = [
  'Nr.', 'Quelle', 'Quell-Typ', 'Quell-Anschluss', 'Quell-IP', 'Quell-Subnetzmaske', 'Quell-Gateway', 'Quell-Zone',
  'Ziel', 'Ziel-Typ', 'Ziel-Anschluss', 'Ziel-IP', 'Ziel-Subnetzmaske', 'Ziel-Gateway', 'Ziel-Zone',
  'Port', 'Protokoll', 'Dienst', 'Verwendung', 'Bemerkung',
];

// Druck: kompakt für A4 quer – IP mit /Präfix, ohne Typ, Maske und Gateway.
export const DRUCK_SPALTEN = ['Nr.', 'Quelle', 'Quell-IP', 'Quell-Zone', 'Ziel', 'Ziel-IP', 'Ziel-Zone', 'Port', 'Protokoll', 'Dienst', 'Verwendung', 'Bemerkung'];

export const GERAETE_SPALTEN = ['Name', 'Typ', 'Anschluss', 'IP', 'Subnetzmaske', 'Gateway', 'Zone', 'Eingangsports', 'Ausgangsports', 'Bemerkung'];

const vergleich = (a, b) => a.localeCompare(b, 'de', { sensitivity: 'base', numeric: true });
const maske = (d) => (Number.isInteger(d.maske) ? maskeAusPraefix(d.maske) : '');

function verbindungen(project) {
  const geraete = new Map(project.devices.map((d) => [d.id, d]));
  return project.connections
    .filter((c) => geraete.get(c.von) && geraete.get(c.nach))
    // Je Verbindung die Sicht ihrer Anschlüsse: IP, Netz, Zone und Ports von dort.
    .map((c) => ({ c, von: sicht(geraete.get(c.von), c.vonAnschluss), nach: sicht(geraete.get(c.nach), c.nachAnschluss), mehrere: { von: hatMehrere(geraete.get(c.von)), nach: hatMehrere(geraete.get(c.nach)) } }))
    .sort((x, y) => vergleich(x.von.name, y.von.name) || vergleich(x.nach.name, y.nach.name)
      || x.c.port - y.c.port || vergleich(x.c.protokoll, y.c.protokoll))
    .map((z) => ({ ...z, dienst: dienstName(z.nach.ports, z.c.port, z.c.protokoll, z.von.ausgangsports) }));
}

export function freigabeZeilen(project) {
  return verbindungen(project).map(({ c, von, nach, dienst }, i) => [
    String(i + 1),
    von.name, von.typ, von.anschluss, ipKurz(von.ip), maske(von), von.gateway ?? '', von.zone,
    nach.name, nach.typ, nach.anschluss, ipKurz(nach.ip), maske(nach), nach.gateway ?? '', nach.zone,
    String(c.port), c.protokoll, dienst, c.zweck, c.bemerkung,
  ]);
}

export function druckZeilen(project) {
  // Bei Geräten mit mehreren Anschlüssen steht der Anschluss vor der IP („X2 192.168.125.2/24“).
  const ip = (s, mehrere) => (mehrere ? `${s.anschluss} ${ipKurz(ipMitPraefix(s))}`.trim() : ipKurz(ipMitPraefix(s)));
  return verbindungen(project).map(({ c, von, nach, dienst, mehrere }, i) => [
    String(i + 1), von.name, ip(von, mehrere.von), von.zone, nach.name, ip(nach, mehrere.nach), nach.zone,
    String(c.port), c.protokoll, dienst, c.zweck, c.bemerkung,
  ]);
}

// Ports als Text: „102 S7, 443 HTTPS, 161/UDP SNMP“ (TCP ohne Angabe) – so liest der Import sie auch.
export const portsAlsText = (ports) => (ports ?? [])
  .map((p) => `${p.port}${p.protokoll === 'TCP' ? '' : `/${p.protokoll}`}${p.bezeichnung ? ` ${p.bezeichnung}` : ''}`).join(', ');

export function geraeteZeilen(project) {
  // Eine Zeile je Anschluss; Name, Typ und Bemerkung stehen in jeder Zeile (Import fügt sie zusammen).
  return [...project.devices].sort((a, b) => vergleich(a.name, b.name)).flatMap((d) => anschluesseVon(d).map((a) => [
    d.name, d.typ, a.name, ipKurz(a.ip), maske(a), a.gateway ?? '', a.zone, portsAlsText(a.ports), portsAlsText(a.ausgangsports), d.bemerkung,
  ]));
}

// Anschlüsse, deren IP in den Ausgaben gekürzt wird („Profinet (X1)“) – fast immer ein Eingabefehler.
export const zuLangeIps = (project) => project.devices
  .flatMap((d) => anschluesseVon(d).filter((a) => [...(a.ip ?? '')].length > IP_MAX).map((a) => `${d.name} (${a.name})`));

// Blätter der Excel-Arbeitsmappe; als Vorlage nur die Spaltenköpfe (ohne „Nr.“).
export const mappe = (project) => [
  { name: 'Regel-Freigaben', kopf: SPALTEN, zeilen: freigabeZeilen(project) },
  { name: 'Geräteliste', kopf: GERAETE_SPALTEN, zeilen: geraeteZeilen(project) },
];
export const mappeVorlage = () => [
  { name: 'Regel-Freigaben', kopf: SPALTEN.slice(1), zeilen: [] },
  { name: 'Geräteliste', kopf: GERAETE_SPALTEN, zeilen: [] },
];

const feld = (wert) => {
  const s = String(wert ?? '');
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(kopf, zeilen) {
  return '﻿' + [kopf, ...zeilen].map((z) => z.map(feld).join(';') + '\r\n').join('');
}
