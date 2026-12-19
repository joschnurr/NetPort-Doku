// Ausgaben als Tabelle: Regel-Freigabeliste (eine Zeile je Verbindung, so wie die Kunden-IT
// sie für die Firewall braucht) und Geräteliste (alle Geräte, auch ohne Verbindung). Beide
// lassen sich auch wieder importieren (csvimport.js) – die Spaltennamen sind die Schnittstelle.
import { dienstName } from './pool.js';
import { maskeAusPraefix, ipMitPraefix, ipKurz, IP_MAX } from './netz.js';
import { sicht, anschluesseVon, hatMehrere } from './anschluesse.js';
import { spalte as spalteBuchstabe, AUSWAHL_BIS } from './xlsx.js';
import { PROTOKOLLE } from './model.js';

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

// ---- Excel-Arbeitsmappe -----------------------------------------------------------------
// Gerätedaten stehen nur EINMAL in der Mappe: im Blatt „Geräteliste“. Im Blatt „Regel-Freigaben“
// werden Quelle und Ziel aus einer Auswahlliste der Gerätenamen gewählt; Typ, IP, Maske, Gateway
// und Zone holt dort eine Formel aus der Geräteliste (passend zum Anschluss) – eine IP wird also
// nur an einer Stelle geändert. Der Import nimmt die Gerätedaten entsprechend nur aus der
// Geräteliste (csvimport.js, importiereMappe).
const GL = "'Geräteliste'";
const glSpalte = (name) => spalteBuchstabe(GERAETE_SPALTEN.indexOf(name));
const fSpalte = (name) => spalteBuchstabe(SPALTEN.indexOf(name));
const BIS = AUSWAHL_BIS;

// Formel: Wert der Spalte `feld` der Geräteliste für das Gerät in Zelle `nameZelle`, und zwar aus
// der Zeile seines Anschlusses (`anschlussZelle`); ohne Anschluss die erste Zeile des Geräts.
// INDEX(…;0) wertet die Bedingung als Matrix aus, ohne dass Excel eine Matrixformel braucht.
// „""&“ macht aus einer leeren Zelle "" statt 0.
export function geraeteFormel(feld, nameZelle, anschlussZelle) {
  const ziel = `${GL}!$${glSpalte(feld)}:$${glSpalte(feld)}`;
  const namen = `${GL}!$A$1:$A$${BIS}`;
  const anschluesse = `${GL}!$${glSpalte('Anschluss')}$1:$${glSpalte('Anschluss')}$${BIS}`;
  const nurName = `MATCH(${nameZelle},${GL}!$A:$A,0)`;
  if (!anschlussZelle) return `IFERROR(""&INDEX(${ziel},${nurName}),"")`;
  const mitAnschluss = `MATCH(1,INDEX((${namen}=${nameZelle})*(${anschluesse}=${anschlussZelle}),0),0)`;
  return `IFERROR(""&INDEX(${ziel},IF(${anschlussZelle}="",${nurName},${mitAnschluss})),"")`;
}

// Spalten der Regel-Freigaben, die per Formel aus der Geräteliste kommen: [Freigabe-Spalte, Geräteliste-Spalte].
const ABGELEITET = [['Typ', 'Typ'], ['IP', 'IP'], ['Subnetzmaske', 'Subnetzmaske'], ['Gateway', 'Gateway'], ['Zone', 'Zone']];
const SEITEN = [['Quell', 'Quelle'], ['Ziel', 'Ziel']];

function mitFormeln(zeile, r) {
  const z = [...zeile];
  for (const [vorsilbe, namensSpalte] of SEITEN) {
    const name = `$${fSpalte(namensSpalte)}${r}`;
    const anschluss = `$${fSpalte(`${vorsilbe}-Anschluss`)}${r}`;
    for (const [teil, feld] of ABGELEITET) {
      const c = SPALTEN.indexOf(`${vorsilbe}-${teil}`);
      // Typ gehört zum Gerät, nicht zum Anschluss.
      z[c] = { formel: geraeteFormel(feld, name, teil === 'Typ' ? null : anschluss), wert: zeile[c] };
    }
  }
  return z;
}

const HINWEIS_NAME = { titel: 'Gerät wählen', text: 'Name aus dem Blatt „Geräteliste“. IP, Zone usw. stehen nur dort.' };
const auswahlFuer = (kopf) => [
  ...['Quelle', 'Ziel'].map((k) => ({ spalte: kopf.indexOf(k), bezug: `${GL}!$A$2:$A$${BIS}`, hinweis: HINWEIS_NAME })),
  { spalte: kopf.indexOf('Protokoll'), werte: PROTOKOLLE, streng: true },
];

export const mappe = (project) => [
  { name: 'Regel-Freigaben', kopf: SPALTEN, zeilen: freigabeZeilen(project).map((z, i) => mitFormeln(z, i + 2)), auswahl: auswahlFuer(SPALTEN) },
  { name: 'Geräteliste', kopf: GERAETE_SPALTEN, zeilen: geraeteZeilen(project), auswahl: [] },
];

// Vorlage: zuerst die Geräte (einmal), dann die Freigaben nur mit Namen und Anschluss.
export const VORLAGE_FREIGABE_SPALTEN = ['Quelle', 'Quell-Anschluss', 'Ziel', 'Ziel-Anschluss', 'Port', 'Protokoll', 'Dienst', 'Verwendung', 'Bemerkung'];
export const mappeVorlage = () => [
  { name: 'Geräteliste', kopf: GERAETE_SPALTEN, zeilen: [] },
  { name: 'Regel-Freigaben', kopf: VORLAGE_FREIGABE_SPALTEN, zeilen: [], auswahl: auswahlFuer(VORLAGE_FREIGABE_SPALTEN) },
];

const feld = (wert) => {
  const s = String(wert ?? '');
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(kopf, zeilen) {
  return '﻿' + [kopf, ...zeilen].map((z) => z.map(feld).join(';') + '\r\n').join('');
}
