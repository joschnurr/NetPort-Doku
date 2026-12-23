// Import aus Excel (.xlsx, gelesen in xlsx.js) oder CSV: Regel-Freigabeliste (eine
// Zeile je Verbindung) oder Geräteliste (eine Zeile je Gerät). Welche es ist, ergibt sich aus
// den Spaltenköpfen – dieselben wie beim Export, dazu gängige Varianten (z. B. „Source“,
// „Ziel IP“, „Netzmaske“). Trennzeichen ; , oder Tab werden erkannt.
//
// Geräte werden über den Namen zugeordnet (Groß/Klein egal): vorhandene bekommen die nicht
// leeren Werte aus der Datei, neue werden angelegt – mit Ports und Symbol aus dem Gerätepool,
// wenn der Typ dort steht – und unter bzw. neben den vorhandenen Geräten aufgereiht. Doppelte
// Verbindungen werden übersprungen, fehlerhafte Zeilen mit Zeilennummer gemeldet.
// Rein und ohne DOM; das Ergebnis übernimmt die Oberfläche als EINEN Rückgängig-Schritt.
import { addDevice, updateDevice, addConnection, normalizePort, normalizeProtokoll, FEHLER } from './model.js';
import { anschluesseFuerTyp, symbolFuerTyp, PORT_NAMEN } from './pool.js';
import { rateSymbol } from './symbole.js';
import { praefixAusEingabe, normalisiereGateway, normalisiereHostname, IP_MAX } from './netz.js';
import { geraetRechteck, GERAET_BREITE } from './geometry.js';
import { zeigtBemerkung } from './darstellung.js';
import { anschluesseVon, neuerAnschluss, ALT_FELDER } from './anschluesse.js';
import { leseAussen, netzMitNamen, neuesNetz, aendereNetz } from './netze.js';
import { tr } from './sprache.js';

// ---- CSV lesen -------------------------------------------------------------------------

// Trennzeichen aus der Kopfzeile: das häufigste von ; , Tab außerhalb von Anführungszeichen.
function trennzeichen(text) {
  const kopf = text.split(/\r?\n/, 1)[0] ?? '';
  let inQuote = false;
  const zaehler = { ';': 0, ',': 0, '\t': 0 };
  for (const z of kopf) {
    if (z === '"') inQuote = !inQuote;
    else if (!inQuote && z in zaehler) zaehler[z] += 1;
  }
  const [bestes, anzahl] = Object.entries(zaehler).sort((a, b) => b[1] - a[1])[0];
  return anzahl ? bestes : ';';
}

// CSV nach RFC 4180 (Anführungszeichen, "" als ", Zeilenumbrüche im Feld). Ergebnis: Zeilen
// als Arrays, je mit der Zeilennummer in der Datei (für Fehlermeldungen).
export function leseCsv(eingabe) {
  const text = String(eingabe).replace(/^﻿/, '');
  const t = trennzeichen(text);
  const zeilen = [];
  let feld = ''; let zeile = []; let inQuote = false; let nr = 1; let start = 1;
  const zeileFertig = () => { zeile.push(feld); feld = ''; zeilen.push({ nr: start, felder: zeile }); zeile = []; start = nr; };
  for (let i = 0; i < text.length; i += 1) {
    const z = text[i];
    if (inQuote) {
      if (z === '"' && text[i + 1] === '"') { feld += '"'; i += 1; } else if (z === '"') inQuote = false;
      else { if (z === '\n') nr += 1; feld += z; }
    } else if (z === '"' && feld === '') inQuote = true;
    else if (z === t) { zeile.push(feld); feld = ''; } else if (z === '\r') { /* CRLF: das \n beendet die Zeile */ } else if (z === '\n') { nr += 1; zeileFertig(); } else feld += z;
  }
  if (feld !== '' || zeile.length) zeileFertig();
  return zeilen.filter((z) => z.felder.some((f) => f.trim() !== ''));
}

// ---- Spalten erkennen ------------------------------------------------------------------

const schluessel = (s) => String(s).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]/g, '');

// Feld → mögliche Spaltennamen (als schluessel()).
const VARIANTEN = {
  von: ['quelle', 'source', 'src', 'von', 'quellgeraet', 'quellname'],
  vonTyp: ['quelltyp', 'sourcetype'],
  vonHostname: ['quellhostname', 'quellhost', 'sourcehostname', 'sourcehost', 'srchost'],
  vonDhcp: ['quelldhcp', 'sourcedhcp'],
  vonAnschluss: ['quellanschluss', 'quellschnittstelle', 'sourceinterface', 'srcinterface'],
  vonIp: ['quellip', 'sourceip', 'srcip', 'quelladresse', 'quellipadresse'],
  vonMaske: ['quellsubnetzmaske', 'quellmaske', 'quellsubnet', 'quellnetzmaske', 'sourcemask', 'sourcesubnet', 'sourcesubnetmask'],
  vonGateway: ['quellgateway', 'quellgw', 'sourcegateway'],
  vonZone: ['quellzone', 'sourcezone', 'srczone'],
  nach: ['ziel', 'destination', 'dest', 'dst', 'nach', 'zielgeraet', 'zielname'],
  nachTyp: ['zieltyp', 'destinationtype'],
  nachHostname: ['zielhostname', 'zielhost', 'destinationhostname', 'destinationhost', 'dsthost'],
  nachDhcp: ['zieldhcp', 'destinationdhcp'],
  nachAnschluss: ['zielanschluss', 'zielschnittstelle', 'destinationinterface', 'dstinterface'],
  nachIp: ['zielip', 'destinationip', 'dstip', 'destip', 'zieladresse', 'zielipadresse'],
  nachMaske: ['zielsubnetzmaske', 'zielmaske', 'zielsubnet', 'zielnetzmaske', 'destinationmask', 'destinationsubnet', 'destinationsubnetmask'],
  nachGateway: ['zielgateway', 'zielgw', 'destinationgateway'],
  nachZone: ['zielzone', 'destinationzone', 'dstzone'],
  port: ['port', 'ports', 'zielport', 'dport', 'destinationport', 'dstport'],
  protokoll: ['protokoll', 'protocol', 'proto'],
  dienst: ['dienst', 'service', 'dienstname'],
  zweck: ['verwendung', 'zweck', 'purpose', 'grund', 'kategorie'],
  bemerkung: ['bemerkung', 'bemerkungen', 'kommentar', 'comment', 'notiz', 'hinweis'],
  name: ['name', 'geraet', 'geraetename', 'device', 'devicename'],
  hostname: ['hostname', 'host', 'dnsname', 'dns', 'fqdn'],
  dhcp: ['dhcp', 'ipperdhcp', 'ipviadhcp'],
  typ: ['typ', 'geraetetyp', 'type', 'devicetype'],
  anschluss: ['anschluss', 'schnittstelle', 'interface', 'netzwerkanschluss'],
  ip: ['ip', 'ipadresse', 'adresse', 'ipnetz', 'address'],
  maske: ['subnetzmaske', 'maske', 'subnetmask', 'subnet', 'netzmaske', 'netmask', 'praefix', 'prefix'],
  gateway: ['gateway', 'gw', 'standardgateway', 'defaultgateway'],
  zone: ['zone', 'netzzone', 'segment', 'vlan'],
  ports: ['eingangsports', 'ports', 'eingehend', 'inbound', 'inboundports'],
  ausgangsports: ['ausgangsports', 'ausgehend', 'outbound', 'outboundports'],
  symbol: ['symbol', 'icon'],
  netz: ['netz', 'netzname', 'network', 'networkname'],
  ipAussen: ['ipaussen', 'aeussereip', 'natip', 'externalip'],
  ipInnen: ['ipinnen', 'innereip', 'internalip'], // nur in der NAT-Liste – die ist keine Geräteliste
  // Blatt „Netze“: hier sind VLAN und Zone zwei Dinge (in Gerätelisten steht das VLAN oft als Zone).
  netzName: ['name', 'netz', 'netzname', 'network'],
  bereich: ['bereich', 'adressbereich', 'range', 'addressrange'],
  netzVlan: ['vlan', 'vlanid'],
  netzZone: ['zone'],
  lokal: ['lokal', 'local'],
  hinter: ['hinter', 'behind'],
};

// Auch umgekehrte Wortstellung: „IP Ziel“, „Netzmaske Quelle“, „Gateway Ziel“ …
for (const [f, liste] of Object.entries(VARIANTEN)) {
  for (const [seite, vorn] of [['von', 'quell'], ['nach', 'ziel']]) {
    if (!f.startsWith(seite) || f === seite) continue;
    for (const v of liste.filter((x) => x.startsWith(vorn))) liste.push(`${v.slice(vorn.length)}${vorn === 'quell' ? 'quelle' : 'ziel'}`);
  }
}

function spaltenVon(kopf, felder) {
  const index = {};
  const keys = kopf.map(schluessel);
  for (const f of felder) {
    const i = keys.findIndex((k) => VARIANTEN[f].includes(k));
    if (i >= 0) index[f] = i;
  }
  // Liste nur mit „Hostname“ (kein „Name“): Die Spalte ist der Gerätename – wie bisher auch mit
  // Umlauten und Leerzeichen („Büro-PC“), die als Hostname nicht erlaubt wären.
  if (index.name === undefined && index.hostname !== undefined) { index.name = index.hostname; delete index.hostname; }
  return index;
}

const FREIGABE_FELDER = ['von', 'vonTyp', 'vonHostname', 'vonAnschluss', 'vonIp', 'vonDhcp', 'vonMaske', 'vonGateway', 'vonZone', 'nach', 'nachTyp', 'nachHostname', 'nachAnschluss', 'nachIp', 'nachDhcp', 'nachMaske', 'nachGateway', 'nachZone', 'port', 'protokoll', 'dienst', 'zweck', 'bemerkung'];
const GERAETE_FELDER = ['name', 'typ', 'hostname', 'anschluss', 'ip', 'dhcp', 'maske', 'gateway', 'zone', 'ports', 'ausgangsports', 'bemerkung', 'symbol', 'netz', 'ipAussen'];
const NETZE_FELDER = ['netzName', 'bereich', 'gateway', 'netzVlan', 'netzZone', 'lokal', 'hinter'];

export const FEHLER_IMPORT = {
  IP: tr(`IP-Feld ist zu lang (höchstens ${IP_MAX} Zeichen) oder gekürzt – bitte in der Tabelle korrigieren.`, `IP field is too long (at most ${IP_MAX} characters) or truncated – please correct it in the table.`),
  LEER: tr('Die Datei enthält keine Zeilen.', 'The file contains no rows.'),
  SPALTEN: tr('Spalten nicht erkannt. Erwartet wird eine Regel-Freigabeliste (Spalten Quelle, Ziel, Port …) oder eine Geräteliste (Spalte Name …) – am einfachsten mit den Vorlagen bzw. dem Export von NetPort Doku.', 'Columns not recognised. Expected is a firewall rule list (columns Source, Destination, Port …) or a device list (column Name …) – easiest with the templates or an export from NetPort Doku.'),
};

// ---- Werte lesen -----------------------------------------------------------------------

// „102 S7, 443 HTTPS, 161/UDP SNMP“ → Ports; ein neuer Port beginnt nach einem Komma mit Ziffer.
export function portsAusText(text) {
  const ports = [];
  for (const teil of String(text ?? '').split(/[,;]\s*(?=\d)/).map((s) => s.trim()).filter(Boolean)) {
    const m = /^(\d+)\s*(?:\/\s*([A-Za-z]+))?\s*(.*)$/.exec(teil);
    const port = normalizePort(m?.[1] ?? '');
    const protokoll = normalizeProtokoll(m?.[2] ?? 'TCP');
    if (port === null) return { error: `${FEHLER.PORT_UNGUELTIG} („${teil}“)` };
    if (protokoll === null) return { error: `${FEHLER.PROTOKOLL_UNGUELTIG} („${teil}“)` };
    if (!ports.some((p) => p.port === port && p.protokoll === protokoll)) ports.push({ port, protokoll, bezeichnung: m[3].trim() || PORT_NAMEN[port] || '' });
  }
  return { ports };
}

// Port-Spalte einer Freigabe: eine Zahl oder mehrere („102, 443“) → je eine Verbindung.
function portListe(text) {
  const teile = String(text ?? '').split(/[,;\s]+/).filter(Boolean);
  if (!teile.length) return { error: FEHLER.PORT_UNGUELTIG };
  const ports = teile.map(normalizePort);
  return ports.includes(null) ? { error: `${FEHLER.PORT_UNGUELTIG} („${text}“)` } : { ports };
}

const JA = /^(ja|j|yes|y|x|1|true|wahr|dhcp)$/i;

// Netzfelder eines Geräts aus der Zeile; Fehler mit Spaltenhinweis.
function netzfelder(werte) {
  const aus = {};
  // Zu lang = versehentlich eingefügter Text; „…“ am Ende = im Export gekürzt. Beides ist keine IP.
  if (werte.ip && ([...werte.ip].length > IP_MAX || werte.ip.endsWith('…'))) return { error: FEHLER_IMPORT.IP };
  if (werte.maske) {
    const m = praefixAusEingabe(werte.maske);
    if (m.error) return { error: m.error };
    aus.maske = m.praefix;
  }
  if (werte.gateway) {
    const g = normalisiereGateway(werte.gateway);
    if (g.error) return { error: g.error };
    aus.gateway = g.gateway;
  }
  if (werte.ipAussen) {
    const x = leseAussen(werte.ipAussen);
    if (x.error) return { error: x.error };
    aus.ipAussen = x.ipAussen;
  }
  // Leer = keine Angabe; „ja“, „yes“, „x“, „1“ … = DHCP, „nein“, „no“, „0“ … = feste IP.
  if (JA.test(werte.dhcp ?? '')) aus.dhcp = true;
  else if (/^(nein|n|no|0|false|falsch|-)$/i.test(werte.dhcp ?? '')) aus.dhcp = false;
  return { felder: aus };
}

// ---- Import ----------------------------------------------------------------------------

// project, text, pool → { project, bericht } oder { error }.
// bericht: { art: 'freigabe' | 'geraete', geraeteNeu, geraeteGeaendert, verbindungenNeu, doppelt, fehler: [{ zeile, text }] }
export const importiereCsv = (project, text, pool) => importiereZeilen(project, leseCsv(text), pool);

// Arbeitsmappe (Blätter aus leseXlsx): alle Blätter mit erkannten Spalten übernehmen – Gerätelisten
// zuerst, damit die Verbindungen ihre Geräte schon vorfinden. Andere Blätter werden ignoriert.
// Wie importiereCsv; art ist 'beide', wenn beide Listen dabei waren, Fehler nennen ihr Blatt.
// Gibt es eine Geräteliste, ist sie für die Gerätedaten führend: Aus der Regel-Freigabeliste
// zählen dann nur Name und Anschluss von Quelle und Ziel – deren Typ-, IP-, Masken-, Gateway- und
// Zonenspalten (in unserem Export Formeln auf die Geräteliste) werden nicht übernommen. So kann
// eine veraltete Kopie dort nichts überschreiben, und niemand muss Gerätedaten doppelt pflegen.
//
// Ein Blatt „Netze“ kommt vor allen anderen, damit Geräte ihr Netz schon vorfinden.
export function importiereMappe(project, blaetter, pool) {
  const voll = blaetter.filter((b) => b.zeilen.length);
  if (!voll.length) return { error: FEHLER_IMPORT.LEER };
  const listen = ['netze', 'geraete', 'freigabe'].flatMap((art) => voll.filter((b) => artVon(b.zeilen[0].felder) === art));
  if (!listen.length) return { error: FEHLER_IMPORT.SPALTEN };
  const mitGeraeteliste = listen.some((b) => artVon(b.zeilen[0].felder) === 'geraete');
  let p = project;
  let gesamt = null;
  for (const b of listen) {
    const r = importiereZeilen(p, b.zeilen, pool, { nurNamen: mitGeraeteliste });
    p = r.project;
    const fehler = r.bericht.fehler.map((f) => (listen.length > 1 ? { ...f, blatt: b.name } : f));
    if (!gesamt) { gesamt = { ...r.bericht, fehler }; continue; }
    if (gesamt.art === 'netze') gesamt.art = r.bericht.art;
    else if (gesamt.art !== r.bericht.art) gesamt.art = 'beide';
    if (r.bericht.hinweise) gesamt.hinweise = [...new Set([...(gesamt.hinweise ?? []), ...r.bericht.hinweise])];
    for (const k of ['geraeteNeu', 'geraeteGeaendert', 'verbindungenNeu', 'doppelt']) gesamt[k] += r.bericht[k];
    gesamt.fehler.push(...fehler);
  }
  return { project: p, bericht: gesamt };
}

// Welche Liste ist es? Nach den Spaltenköpfen: 'netze', 'freigabe', 'geraete' oder null.
function artVon(kopf) {
  const ns = spaltenVon(kopf, [...NETZE_FELDER, 'ipInnen']);
  if (ns.ipInnen !== undefined) return null; // NAT-Liste
  if (ns.netzName !== undefined && ns.bereich !== undefined) return 'netze';
  const fs = spaltenVon(kopf, FREIGABE_FELDER);
  if (fs.von !== undefined && fs.nach !== undefined && fs.port !== undefined) return 'freigabe';
  return spaltenVon(kopf, GERAETE_FELDER).name !== undefined ? 'geraete' : null;
}

// Blatt „Netze“: über den Namen ändern oder anlegen; leere Felder bleiben, wie sie sind.
function importiereNetze(project, zeilen) {
  const bericht = { art: 'netze', geraeteNeu: 0, geraeteGeaendert: 0, verbindungenNeu: 0, doppelt: 0, netzeNeu: 0, netzeGeaendert: 0, fehler: [] };
  const spalten = spaltenVon(zeilen[0].felder, NETZE_FELDER);
  let p = project;
  const gelesen = zeilen.slice(1).map(({ nr, felder }) => ({ nr, w: Object.fromEntries(NETZE_FELDER.map((f) => [f, spalten[f] === undefined ? '' : String(felder[spalten[f]] ?? '').trim()])) }));
  const geaendert = new Set(); const neu = new Set();
  const versuche = (nr, w, felder) => {
    const da = netzMitNamen(p, w.netzName);
    const r = da ? aendereNetz(p, da.id, felder) : neuesNetz(p, { name: w.netzName, ...felder });
    if (r.error) { bericht.fehler.push({ zeile: nr, text: r.error }); return false; }
    if (!da) { p = r.project; neu.add(r.id); } else if (r !== p) { p = r; if (!neu.has(da.id)) geaendert.add(da.id); }
    return true;
  };
  // „hinter“ erst im zweiten Durchgang, wenn alle Netze da sind.
  const gut = gelesen.filter(({ nr, w }) => versuche(nr, w, {
    ...(w.bereich ? { bereich: w.bereich } : {}), ...(w.gateway ? { gateway: w.gateway } : {}), ...(w.netzVlan ? { vlan: w.netzVlan } : {}), ...(w.netzZone ? { zone: w.netzZone } : {}),
    ...(JA.test(w.lokal) ? { lokal: true } : /^(nein|n|no|0|false|falsch|-)$/i.test(w.lokal) ? { lokal: false } : {}),
  }));
  for (const { nr, w } of gut) if (w.hinter) versuche(nr, w, { hinter: netzMitNamen(p, w.hinter)?.id ?? '-' });
  bericht.netzeNeu = neu.size; bericht.netzeGeaendert = geaendert.size;
  return { project: p, bericht };
}

function importiereZeilen(project, zeilen, pool, { nurNamen = false } = {}) {
  if (!zeilen.length) return { error: FEHLER_IMPORT.LEER };
  const kopf = zeilen[0].felder;
  const fs = spaltenVon(kopf, FREIGABE_FELDER);
  const gs = spaltenVon(kopf, GERAETE_FELDER);
  const art = artVon(kopf);
  if (!art) return { error: FEHLER_IMPORT.SPALTEN };
  if (art === 'netze') return importiereNetze(project, zeilen);

  const bericht = { art, geraeteNeu: 0, geraeteGeaendert: 0, verbindungenNeu: 0, doppelt: 0, fehler: [] };
  let p = project;
  const neueIds = [];
  const geaendert = new Set();
  const finde = (name) => p.devices.find((d) => d.name.trim().toLowerCase() === name.trim().toLowerCase());

  // Gerät holen oder anlegen; nicht leere Werte aus der Datei übernehmen. Netzwerte und Ports
  // gehören zu einem Anschluss: über werte.anschluss (fehlt er am Gerät, wird er angelegt), sonst
  // über die IP, sonst der erste. Ergebnis { id, anschluss } oder { error }.
  const geraet = (zeilenwerte) => {
    // „DHCP“ in der IP-Spalte ist keine Adresse, sondern der DHCP-Haken.
    const werte = /^dhcp$/i.test(zeilenwerte.ip ?? '') ? { ...zeilenwerte, ip: '', dhcp: 'ja' } : zeilenwerte;
    const netz = netzfelder(werte);
    if (netz.error) return netz;
    const felder = { ...netz.felder };
    for (const k of ['typ', 'ip', 'zone', 'bemerkung']) if (werte[k]) felder[k] = werte[k];
    if (werte.hostname) {
      const h = normalisiereHostname(werte.hostname);
      if (h.error) return h;
      felder.hostname = h.hostname;
    }
    if (werte.netz) {
      const n = netzMitNamen(p, werte.netz);
      if (n) felder.netz = n.id;
      else bericht.hinweise = [...new Set([...(bericht.hinweise ?? []), tr(`Netz „${werte.netz}“ gibt es in der Anlage nicht – Geräte ohne Netz übernommen.`, `Network “${werte.netz}” does not exist in the plant – devices imported without a network.`)])];
    }
    for (const k of ['ports', 'ausgangsports']) {
      if (!werte[k]) continue;
      const r = portsAusText(werte[k]);
      if (r.error) return r;
      felder[k] = r.ports;
    }
    const netzwerte = Object.fromEntries(ALT_FELDER.filter((k) => k in felder).map((k) => [k, felder[k]]));
    const geraetewerte = Object.fromEntries(['typ', 'hostname', 'bemerkung'].filter((k) => k in felder).map((k) => [k, felder[k]]));
    const anschlussName = (werte.anschluss ?? '').trim();
    const gleich = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

    const vorhanden = finde(werte.name);
    if (vorhanden) {
      const liste = anschluesseVon(vorhanden);
      let ziel = anschlussName ? liste.find((a) => gleich(a.name, anschlussName))
        : (felder.ip && liste.find((a) => a.ip === felder.ip)) || liste[0];
      let neueListe = liste;
      if (!ziel) { // genannter Anschluss fehlt → anlegen
        ziel = neuerAnschluss({ name: anschlussName }, anschlussName);
        neueListe = [...liste, ziel];
      }
      const aenderungA = Object.fromEntries(Object.entries(netzwerte).filter(([k, v]) => JSON.stringify(ziel[k]) !== JSON.stringify(v)));
      const aenderungG = Object.fromEntries(Object.entries(geraetewerte).filter(([k, v]) => JSON.stringify(vorhanden[k]) !== JSON.stringify(v)));
      if (neueListe !== liste || Object.keys(aenderungA).length || Object.keys(aenderungG).length) {
        neueListe = neueListe.map((a) => (a.id === ziel.id ? { ...a, ...aenderungA } : a));
        p = updateDevice(p, vorhanden.id, { ...aenderungG, anschluesse: neueListe });
        if (!neueIds.includes(vorhanden.id)) geaendert.add(vorhanden.id);
      }
      return { id: vorhanden.id, anschluss: ziel.id };
    }
    const typ = felder.typ ?? '';
    // Anschlüsse aus dem Gerätetyp (sonst X1); die Werte der Zeile gehen an den genannten
    // Anschluss (fehlt er in der Vorlage: neu) bzw. an den ersten.
    let liste = anschluesseFuerTyp(pool, typ);
    if (!liste.length) liste = [{ name: anschlussName || 'X1', ports: [], ausgangsports: [] }];
    let i = anschlussName ? liste.findIndex((a) => gleich(a.name, anschlussName)) : 0;
    if (i < 0) { liste = [...liste, { name: anschlussName, ports: [], ausgangsports: [] }]; i = liste.length - 1; }
    liste = liste.map((a, j) => (j === i ? { ...a, ...netzwerte } : a));
    const r = addDevice(p, {
      name: werte.name.trim(),
      symbol: symbolFuerTyp(pool, typ) || rateSymbol(typ || werte.name),
      ...geraetewerte,
      anschluesse: liste,
    });
    p = r.project;
    neueIds.push(r.id);
    return { id: r.id, anschluss: p.devices.find((d) => d.id === r.id).anschluesse[i].id };
  };

  // Dienstname am Ziel-Anschluss hinterlegen, wenn der Port dort noch fehlt.
  const portAmZiel = (id, anschlussId, port, protokoll, dienst) => {
    const d = p.devices.find((x) => x.id === id);
    const liste = anschluesseVon(d);
    const a = liste.find((x) => x.id === anschlussId) ?? liste[0];
    if (a.ports.some((q) => q.port === port && q.protokoll === protokoll)) return;
    const ports = [...a.ports, { port, protokoll, bezeichnung: dienst || PORT_NAMEN[port] || '' }];
    p = updateDevice(p, id, { anschluesse: liste.map((x) => (x.id === a.id ? { ...x, ports } : x)) });
    if (!neueIds.includes(id)) geaendert.add(id);
  };

  for (const { nr, felder } of zeilen.slice(1)) {
    const fehler = (text2) => bericht.fehler.push({ zeile: nr, text: text2 });
    const lies = (index, f) => (index[f] === undefined ? '' : String(felder[index[f]] ?? '').trim());
    if (art === 'geraete') {
      const name = lies(gs, 'name');
      if (!name) { fehler(tr('Name fehlt.', 'Name is missing.')); continue; }
      const werte = Object.fromEntries(GERAETE_FELDER.map((f) => [f, lies(gs, f)]));
      const r = geraet(werte);
      if (r.error) fehler(r.error);
      continue;
    }
    const vonName = lies(fs, 'von'); const nachName = lies(fs, 'nach');
    if (!vonName || !nachName) { fehler(tr('Quelle oder Ziel fehlt.', 'Source or destination is missing.')); continue; }
    const pl = portListe(lies(fs, 'port'));
    if (pl.error) { fehler(pl.error); continue; }
    const protokoll = normalizeProtokoll(lies(fs, 'protokoll') || 'TCP');
    if (protokoll === null) { fehler(FEHLER.PROTOKOLL_UNGUELTIG); continue; }
    const seite = (prefix) => ({
      name: prefix === 'von' ? vonName : nachName, anschluss: lies(fs, `${prefix}Anschluss`),
      ...(nurNamen ? {} : {
        typ: lies(fs, `${prefix}Typ`), hostname: lies(fs, `${prefix}Hostname`), dhcp: lies(fs, `${prefix}Dhcp`), ip: lies(fs, `${prefix}Ip`), maske: lies(fs, `${prefix}Maske`),
        gateway: lies(fs, `${prefix}Gateway`), zone: lies(fs, `${prefix}Zone`),
      }),
    });
    const von = geraet(seite('von'));
    if (von.error) { fehler(tr(`Quelle: ${von.error}`, `Source: ${von.error}`)); continue; }
    const nach = geraet(seite('nach'));
    if (nach.error) { fehler(tr(`Ziel: ${nach.error}`, `Destination: ${nach.error}`)); continue; }
    for (const port of pl.ports) {
      const r = addConnection(p, { von: von.id, nach: nach.id, vonAnschluss: von.anschluss, nachAnschluss: nach.anschluss, port, protokoll, zweck: lies(fs, 'zweck'), bemerkung: lies(fs, 'bemerkung') });
      if (r.error === FEHLER.DOPPELT) { bericht.doppelt += 1; continue; }
      if (r.error) { fehler(r.error); continue; }
      p = r.project;
      bericht.verbindungenNeu += 1;
      portAmZiel(nach.id, nach.anschluss, port, protokoll, lies(fs, 'dienst'));
    }
  }

  p = reiheNeueAuf(p, project, neueIds);
  bericht.geraeteNeu = neueIds.length;
  bericht.geraeteGeaendert = geaendert.size;
  return { project: p, bericht };
}

// Neue Geräte in einem Raster unter den vorhandenen aufreihen (danach hilft „Anordnen“).
function reiheNeueAuf(p, vorher, neueIds) {
  if (!neueIds.length) return p;
  const box = (d) => geraetRechteck(d, zeigtBemerkung(p));
  const alte = vorher.devices.map(box);
  const y0 = alte.length ? Math.max(...alte.map((r) => r.y + r.h)) + 80 : 40;
  const spalten = Math.max(1, Math.ceil(Math.sqrt(neueIds.length * 1.5)));
  const pos = new Map();
  let y = y0;
  for (let i = 0; i < neueIds.length; i += spalten) {
    const ids = neueIds.slice(i, i + spalten);
    const hoehe = Math.max(...ids.map((id) => box(p.devices.find((d) => d.id === id)).h));
    ids.forEach((id, j) => pos.set(id, { x: 40 + j * (GERAET_BREITE + 120), y }));
    y += hoehe + 70;
  }
  return { ...p, devices: p.devices.map((d) => (pos.has(d.id) ? { ...d, ...pos.get(d.id) } : d)) };
}
