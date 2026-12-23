// Ausgaben als Tabelle: Regel-Freigabeliste (eine Zeile je Verbindung, so wie die Kunden-IT
// sie für die Firewall braucht) und Geräteliste (alle Geräte, auch ohne Verbindung). Beide
// lassen sich auch wieder importieren (csvimport.js) – die Spaltennamen sind die Schnittstelle.
import { dienstName } from './pool.js';
import { maskeAusPraefix, ipMitPraefix, ipKurz, IP_MAX } from './netz.js';
import { sicht, anschluesseVon, hatMehrere } from './anschluesse.js';
import { spalte as spalteBuchstabe, AUSWAHL_BIS } from './xlsx.js';
import { PROTOKOLLE } from './model.js';
import { netzeVon, netzVon, bereichText, regelIp, netzuebergang, natListe, NAT_FEHLT, INTERN } from './netze.js';
import { tr } from './sprache.js';

// Spalten als Schlüssel; der Name daneben gilt für die aktive Sprache. Der Import kennt beide.
const NAMEN = {
  nr: tr('Nr.', 'No.'), port: 'Port', protokoll: tr('Protokoll', 'Protocol'), dienst: tr('Dienst', 'Service'), zweck: tr('Verwendung', 'Purpose'), bemerkung: tr('Bemerkung', 'Comment'),
  name: 'Name', typ: tr('Typ', 'Type'), hostname: tr('Hostname', 'Host name'), anschluss: tr('Anschluss', 'Interface'), ip: 'IP', dhcp: 'DHCP', maske: tr('Subnetzmaske', 'Subnet mask'),
  gateway: 'Gateway', zone: 'Zone', ports: tr('Eingangsports', 'Inbound ports'), ausgangsports: tr('Ausgangsports', 'Outbound ports'),
  // Netze (seit 0.15): nur in Anlagen mit Netzen
  netz: tr('Netz', 'Network'), ipAussen: tr('IP außen', 'External IP'), uebergang: tr('Netzübergang', 'Network path'), regelIp: tr('Ziel-IP für Regel', 'Destination IP for rule'),
  bereich: tr('Bereich', 'Range'), vlan: 'VLAN', lokal: tr('Lokal', 'Local'), hinter: tr('Hinter', 'Behind'),
  lokalesNetz: tr('Lokales Netz', 'Local network'), geraet: tr('Gerät', 'Device'), ipInnen: tr('IP innen', 'Internal IP'), netzAussen: tr('Netz außen', 'External network'),
};
const SEITENFELDER = ['typ', 'hostname', 'anschluss', 'ip', 'dhcp', 'maske', 'gateway', 'zone'];
const SEITEN = ['von', 'nach'];
const seitenKey = (seite, feld) => `${seite}-${feld}`;
NAMEN.von = tr('Quelle', 'Source'); NAMEN.nach = tr('Ziel', 'Destination');
for (const f of SEITENFELDER) {
  NAMEN[seitenKey('von', f)] = tr(`Quell-${NAMEN[f]}`, `Source ${kleinNachSprache(NAMEN[f])}`);
  NAMEN[seitenKey('nach', f)] = tr(`Ziel-${NAMEN[f]}`, `Destination ${kleinNachSprache(NAMEN[f])}`);
}
// „Source type“, aber „Source IP“ und „Source DHCP“.
function kleinNachSprache(n) { return /^[A-Z]{2}/.test(n) ? n : n.toLowerCase(); }
const namen = (keys) => keys.map((k) => NAMEN[k]);

// CSV und Excel: vollständig (auch für den Import).
const FREIGABE_KEYS = ['nr', ...SEITEN.flatMap((s) => [s, ...SEITENFELDER.map((f) => seitenKey(s, f))]), 'port', 'protokoll', 'dienst', 'zweck', 'bemerkung'];
export const SPALTEN = namen(FREIGABE_KEYS);
// Mit Netzen: Übergang und die Adresse für die Firewall-Regel vorn. Die IP-Spalten nennen weiter die
// IP am Gerät – sonst überschriebe ein Rückimport die innere IP mit der äußeren.
const FREIGABE_KEYS_NETZE = ['nr', 'uebergang', 'regelIp', ...FREIGABE_KEYS.slice(1)];
const freigabeKeys = (project) => (netzeVon(project).length ? FREIGABE_KEYS_NETZE : FREIGABE_KEYS);
export const freigabeSpalten = (project) => (netzeVon(project).length ? namen(FREIGABE_KEYS_NETZE) : SPALTEN);

// Druck: kompakt für A4 quer – IP mit /Präfix und Hostname in einer Spalte, ohne Typ, Maske, Gateway.
export const DRUCK_SPALTEN = namen(['nr', 'von', 'von-ip', 'von-zone', 'nach', 'nach-ip', 'nach-zone', 'port', 'protokoll', 'dienst', 'zweck', 'bemerkung']);

const GERAETE_KEYS = ['name', 'typ', 'hostname', 'anschluss', 'ip', 'dhcp', 'maske', 'gateway', 'zone', 'ports', 'ausgangsports', 'bemerkung'];
export const GERAETE_SPALTEN = namen(GERAETE_KEYS);
const mitLokalen = (project) => netzeVon(project).some((n) => n.lokal);
const geraeteKeys = (project) => (netzeVon(project).length
  ? GERAETE_KEYS.flatMap((k) => (k === 'ip' ? ['netz', 'ip', ...(mitLokalen(project) ? ['ipAussen'] : [])] : [k])) : GERAETE_KEYS);
export const geraeteSpalten = (project) => (netzeVon(project).length ? namen(geraeteKeys(project)) : GERAETE_SPALTEN);
const dhcpText = (a) => (a.dhcp ? tr('ja', 'yes') : '');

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

const regelText = (project, von, nach) => { const r = regelIp(project, von, nach); return r.fehlt ? NAT_FEHLT : ipKurz(r.ip); };

export function freigabeZeilen(project) {
  const mitNetzen = netzeVon(project).length > 0;
  return verbindungen(project).map(({ c, von, nach, dienst }, i) => [
    String(i + 1), ...(mitNetzen ? [netzuebergang(project, von, nach), regelText(project, von, nach)] : []),
    von.name, von.typ, von.hostname ?? '', von.anschluss, ipKurz(von.ip), dhcpText(von), maske(von), von.gateway ?? '', von.zone,
    nach.name, nach.typ, nach.hostname ?? '', nach.anschluss, ipKurz(nach.ip), dhcpText(nach), maske(nach), nach.gateway ?? '', nach.zone,
    String(c.port), c.protokoll, dienst, c.zweck, c.bemerkung,
  ]);
}

export function druckZeilen(project) {
  // Bei Geräten mit mehreren Anschlüssen steht der Anschluss vor der IP („X2 192.168.125.2/24“).
  // Der Hostname folgt dahinter – bei DHCP ist er die einzige feste Angabe für die Regel.
  const ip = (s, mehrere) => [`${mehrere ? `${s.anschluss} ` : ''}${ipKurz(ipMitPraefix(s))}`.trim(), s.hostname].filter(Boolean).join(' · ');
  // Ziel hinter NAT: die Adresse für die Regel, die innere nur zur Info.
  const zielIp = (von, nach, mehrere) => (regelIp(project, von, nach).nat
    ? [`${mehrere ? `${nach.anschluss} ` : ''}${regelText(project, von, nach)}${nach.ip ? ` (${tr('innen', 'internal')} ${ipKurz(nach.ip)})` : ''}`, nach.hostname].filter(Boolean).join(' · ') : ip(nach, mehrere));
  return verbindungen(project).map(({ c, von, nach, dienst, mehrere }, i) => [
    String(i + 1), von.name, ip(von, mehrere.von), von.zone, nach.name, zielIp(von, nach, mehrere.nach), nach.zone,
    String(c.port), c.protokoll, dienst, c.zweck, c.bemerkung,
  ]);
}

// Ports als Text: „102 S7, 443 HTTPS, 161/UDP SNMP“ (TCP ohne Angabe) – so liest der Import sie auch.
export const portsAlsText = (ports) => (ports ?? [])
  .map((p) => `${p.port}${p.protokoll === 'TCP' ? '' : `/${p.protokoll}`}${p.bezeichnung ? ` ${p.bezeichnung}` : ''}`).join(', ');

export function geraeteZeilen(project) {
  // Eine Zeile je Anschluss; Name, Typ und Bemerkung stehen in jeder Zeile (Import fügt sie zusammen).
  return [...project.devices].sort((a, b) => vergleich(a.name, b.name)).flatMap((d) => anschluesseVon(d).map((a) => [
    d.name, d.typ, d.hostname ?? '', a.name, ...(netzeVon(project).length ? [netzVon(project, a.netz)?.name ?? ''] : []), ipKurz(a.ip), ...(mitLokalen(project) ? [a.ipAussen ?? ''] : []),
    dhcpText(a), maske(a), a.gateway ?? '', a.zone, portsAlsText(a.ports), portsAlsText(a.ausgangsports), d.bemerkung,
  ]));
}

// Netze: eine Zeile je Netz, normale vor lokalen. Wird auch wieder eingelesen.
const NETZE_KEYS = ['name', 'bereich', 'gateway', 'vlan', 'zone', 'lokal', 'hinter'];
export const NETZE_SPALTEN = namen(NETZE_KEYS);
export const netzeZeilen = (project) => [...netzeVon(project)].sort((a, b) => a.lokal - b.lokal || vergleich(a.name, b.name))
  .map((n) => [n.name, bereichText(n), n.gateway, n.vlan === null ? '' : String(n.vlan), n.zone, n.lokal ? tr('ja', 'yes') : '', netzVon(project, n.hinter)?.name ?? '']);

// NAT-Liste „außen → innen“ zum Einrichten der NAT-Router (nur Ausgabe).
export const NAT_SPALTEN = namen(['lokalesNetz', 'geraet', 'anschluss', 'ipAussen', 'ipInnen', 'netzAussen', 'vlan']);
export const natZeilen = (project) => natListe(project).filter((z) => z.anschluss.ipAussen)
  .map((z) => [z.netz.name, z.geraet.name, z.anschluss.name, z.anschluss.ipAussen, ipKurz(z.anschluss.ip), z.hinter.name, z.hinter.vlan === null ? '' : String(z.hinter.vlan)]);

// Anschlüsse, deren IP in den Ausgaben gekürzt wird („Profinet (X1)“) – fast immer ein Eingabefehler.
export const zuLangeIps = (project) => project.devices
  .flatMap((d) => anschluesseVon(d).filter((a) => [...(a.ip ?? '')].length > IP_MAX).map((a) => `${d.name} (${a.name})`));

// ---- Excel-Arbeitsmappe -----------------------------------------------------------------
// Gerätedaten stehen nur EINMAL in der Mappe: im Blatt „Geräteliste“. Im Blatt „Regel-Freigaben“
// werden Quelle und Ziel aus einer Auswahlliste der Gerätenamen gewählt; Typ, IP, Maske, Gateway
// und Zone holt dort eine Formel aus der Geräteliste (passend zum Anschluss) – eine IP wird also
// nur an einer Stelle geändert. Der Import nimmt die Gerätedaten entsprechend nur aus der
// Geräteliste (csvimport.js, importiereMappe).
const BLATT = { geraete: tr('Geräteliste', 'Devices'), freigaben: tr('Regel-Freigaben', 'Rules'), netze: tr('Netze', 'Networks'), nat: tr('NAT-Liste', 'NAT list') };
const GL = `'${BLATT.geraete}'`;
const BIS = AUSWAHL_BIS;

// Formel: Wert der Spalte `feld` der Geräteliste für das Gerät in Zelle `nameZelle`, und zwar aus
// der Zeile seines Anschlusses (`anschlussZelle`); ohne Anschluss die erste Zeile des Geräts.
// INDEX(…;0) wertet die Bedingung als Matrix aus, ohne dass Excel eine Matrixformel braucht.
// „""&“ macht aus einer leeren Zelle "" statt 0.
export function geraeteFormel(feld, nameZelle, anschlussZelle, keys = GERAETE_KEYS) {
  const glSpalte = (key) => spalteBuchstabe(keys.indexOf(key));
  const ziel = `${GL}!$${glSpalte(feld)}:$${glSpalte(feld)}`;
  const namenBereich = `${GL}!$A$1:$A$${BIS}`;
  const anschluesse = `${GL}!$${glSpalte('anschluss')}$1:$${glSpalte('anschluss')}$${BIS}`;
  const nurName = `MATCH(${nameZelle},${GL}!$A:$A,0)`;
  if (!anschlussZelle) return `IFERROR(""&INDEX(${ziel},${nurName}),"")`;
  const mitAnschluss = `MATCH(1,INDEX((${namenBereich}=${nameZelle})*(${anschluesse}=${anschlussZelle}),0),0)`;
  return `IFERROR(""&INDEX(${ziel},IF(${anschlussZelle}="",${nurName},${mitAnschluss})),"")`;
}

// Aus der Geräteliste abgeleitet ist alles außer dem Anschluss. Typ und Hostname gehören zum Gerät,
// nicht zum Anschluss.
function mitFormeln(zeile, r, keys, gKeys) {
  const z = [...zeile];
  const fSpalte = (key) => spalteBuchstabe(keys.indexOf(key));
  for (const seite of SEITEN) {
    const name = `$${fSpalte(seite)}${r}`;
    const anschluss = `$${fSpalte(seitenKey(seite, 'anschluss'))}${r}`;
    for (const feld of SEITENFELDER.filter((f) => f !== 'anschluss')) {
      const c = keys.indexOf(seitenKey(seite, feld));
      z[c] = { formel: geraeteFormel(feld, name, ['typ', 'hostname'].includes(feld) ? null : anschluss, gKeys), wert: zeile[c] };
    }
  }
  if (keys.includes('regelIp')) {
    const hole = (feld, seite) => geraeteFormel(feld, `$${fSpalte(seite)}${r}`, `$${fSpalte(seitenKey(seite, 'anschluss'))}${r}`, gKeys);
    const [a, b, ip] = [hole('netz', 'von'), hole('netz', 'nach'), hole('ip', 'nach')];
    const setze = (key, formel) => { const c = keys.indexOf(key); z[c] = { formel, wert: zeile[c] }; };
    setze('uebergang', `IF(OR(${a}="",${b}=""),"",IF(${a}=${b},"${INTERN}",${a}&" → "&${b}))`);
    // Wie regelIp in netze.js: lokales Ziel, Quelle in einem anderen (oder keinem) Netz → äußere IP.
    const netzSpalte = (key) => `'${BLATT.netze}'!$${spalteBuchstabe(NETZE_KEYS.indexOf(key))}:$${spalteBuchstabe(NETZE_KEYS.indexOf(key))}`;
    const lokal = `IFERROR(INDEX(${netzSpalte('lokal')},MATCH(${b},${netzSpalte('name')},0)),"")="${tr('ja', 'yes')}"`;
    const aussen = gKeys.includes('ipAussen') ? hole('ipAussen', 'nach') : null;
    setze('regelIp', aussen ? `IF(AND(${lokal},${a}<>${b}),IF(${aussen}="","${NAT_FEHLT}",${aussen}),${ip})` : ip);
  }
  return z;
}

const HINWEIS_NAME = { titel: tr('Gerät wählen', 'Choose device'), text: tr('Name aus dem Blatt „Geräteliste“. IP, Zone usw. stehen nur dort.', 'Name from the sheet “Devices”. IP, zone etc. are only entered there.') };
const auswahlFuer = (keys) => [
  ...SEITEN.map((k) => ({ spalte: keys.indexOf(k), bezug: `${GL}!$A$2:$A$${BIS}`, hinweis: HINWEIS_NAME })),
  { spalte: keys.indexOf('protokoll'), werte: PROTOKOLLE, streng: true },
];
const auswahlDhcp = [{ spalte: GERAETE_KEYS.indexOf('dhcp'), werte: [tr('ja', 'yes'), tr('nein', 'no')] }];

export function mappe(project) {
  const keys = freigabeKeys(project); const gKeys = geraeteKeys(project);
  const jaNein = { werte: [tr('ja', 'yes'), tr('nein', 'no')] };
  const netzName = { bezug: `'${BLATT.netze}'!$A$2:$A$${BIS}` };
  const mitNetzen = netzeVon(project).length > 0;
  return [
    { name: BLATT.freigaben, kopf: freigabeSpalten(project), zeilen: freigabeZeilen(project).map((z, i) => mitFormeln(z, i + 2, keys, gKeys)), auswahl: auswahlFuer(keys) },
    { name: BLATT.geraete, kopf: geraeteSpalten(project), zeilen: geraeteZeilen(project), auswahl: [{ spalte: gKeys.indexOf('dhcp'), ...jaNein }, ...(mitNetzen ? [{ spalte: gKeys.indexOf('netz'), ...netzName }] : [])] },
    ...(mitNetzen ? [{ name: BLATT.netze, kopf: NETZE_SPALTEN, zeilen: netzeZeilen(project), auswahl: [{ spalte: NETZE_KEYS.indexOf('lokal'), ...jaNein }, { spalte: NETZE_KEYS.indexOf('hinter'), ...netzName }] }] : []),
    ...(mitLokalen(project) ? [{ name: BLATT.nat, kopf: NAT_SPALTEN, zeilen: natZeilen(project) }] : []),
  ];
}

// Vorlage: zuerst die Geräte (einmal), dann die Freigaben nur mit Namen und Anschluss.
const VORLAGE_KEYS = ['von', 'von-anschluss', 'nach', 'nach-anschluss', 'port', 'protokoll', 'dienst', 'zweck', 'bemerkung'];
export const VORLAGE_FREIGABE_SPALTEN = namen(VORLAGE_KEYS);
export const mappeVorlage = () => [
  { name: BLATT.geraete, kopf: GERAETE_SPALTEN, zeilen: [], auswahl: auswahlDhcp },
  { name: BLATT.freigaben, kopf: VORLAGE_FREIGABE_SPALTEN, zeilen: [], auswahl: auswahlFuer(VORLAGE_KEYS) },
];

// Trennzeichen passend zum Excel der jeweiligen Sprache: Semikolon, im Englischen Komma.
export const CSV_TRENNER = tr(';', ',');
const feld = (wert) => {
  const s = String(wert ?? '');
  return [CSV_TRENNER, '"', '\r', '\n'].some((z) => s.includes(z)) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(kopf, zeilen) {
  return '﻿' + [kopf, ...zeilen].map((z) => z.map(feld).join(CSV_TRENNER) + '\r\n').join('');
}
