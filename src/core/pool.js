// Gerätepool: Gerätetypen mit vorbelegten Eingangs- und Ausgangsports (ausgehende Verbindungen).
// Der eingebaute Standard-Pool enthält nur allgemeine Typen ohne Hersteller- oder Kundennamen;
// eigene Typen kommen über die Bibliothek (Datei auf dem eigenen Rechner, nicht im Repo).
import { FORMAT_VERSION, normalizePort, normalizeProtokoll } from './model.js';
import { normalisiereSymbol, rateSymbol, istBild } from './symbole.js';
import { sicht } from './anschluesse.js';
import { tr } from './sprache.js';

export const PORT_NAMEN = {
  22: 'SSH', 80: 'HTTP', 102: 'S7', 443: 'HTTPS', 3389: 'RDP', 5631: 'pcAnywhere', 5900: 'VNC',
};

const tcp = (port) => ({ port, protokoll: 'TCP', bezeichnung: PORT_NAMEN[port] ?? '' });
const typ = (name, ports, symbol = rateSymbol(name)) => ({ name, symbol, ports: ports.map(tcp), ausgangsports: [] });

// Standard-Pool: allgemeine Typen. Ports je Typ als [Port, Bezeichnung], alle TCP;
// Ausgangsports = Verbindungen, die das Gerät selbst aufbaut.
const tcpMit = ([port, bezeichnung]) => ({ port, protokoll: 'TCP', bezeichnung });
const standardTyp = (name, symbol, ports, aus = []) => ({ name, symbol, ports: ports.map(tcpMit), ausgangsports: aus.map(tcpMit) });

export const STANDARD_POOL = Object.freeze({
  formatVersion: FORMAT_VERSION,
  typen: [
    standardTyp('Server', 'server', [[3389, 'RDP'], [445, 'SMB']]),
    standardTyp(tr('SPS', 'PLC'), 'sps', [[102, 'S7']]),
    standardTyp(tr('SPS mit Webserver', 'PLC with web server'), 'sps', [[102, 'S7'], [443, 'HTTPS']]),
    standardTyp('Router', 'router', [[80, 'HTTP'], [443, 'HTTPS']]),
    standardTyp(tr('Bedienpanel', 'Operator panel'), 'panel', [[5900, 'VNC']]),
    standardTyp('Webcam', 'kamera', [[80, 'HTTP']]),
    standardTyp(tr('Datenbank', 'Database'), 'datenbank', [[1521, 'Oracle TNS']]),
    standardTyp(tr('PC / Bediener', 'PC / operator'), 'pc', [[443, 'Browser']]),
    standardTyp(tr('Extern/Internet', 'External/Internet'), 'cloud', [[22, 'SSH']]),
  ],
  // Eigene Bilder der Bibliothek (seit 0.7): [{ name, bild }], bild = data:-URL.
  bilder: [],
});

function leseJson(text) {
  try {
    return JSON.parse(String(text).replace(/^﻿/, ''));
  } catch {
    throw new Error(tr('Die Datei ist kein gültiges JSON.', 'The file is not valid JSON.'));
  }
}

function ausAutoRules(daten) {
  const ok = Array.isArray(daten) && daten.every((r) => r && typeof r.Name === 'string'
    && Array.isArray(r.Ports) && r.Ports.every((p) => normalizePort(p) !== null));
  if (!ok) throw new Error(tr('Die Datei hat nicht den Aufbau einer PortCheck-AutoRules-Datei (Name, Ports).', 'The file does not look like a PortCheck AutoRules file (name, ports).'));
  return { formatVersion: FORMAT_VERSION, typen: daten.map((r) => typ(r.Name, r.Ports.map(normalizePort))), bilder: [] };
}

export function importAutoRules(text) {
  return ausAutoRules(leseJson(text));
}

export function parsePool(text) {
  const daten = leseJson(text);
  if (Array.isArray(daten)) return ausAutoRules(daten);
  if (daten && daten.formatVersion === FORMAT_VERSION && Array.isArray(daten.typen)) {
    const typen = [];
    for (const t of daten.typen) {
      const r = setzeTyp({ formatVersion: FORMAT_VERSION, typen }, t);
      if (r.error) throw new Error(tr(`Gerätepool fehlerhaft (${t?.name ?? '?'}): ${r.error}`, `Faulty library (${t?.name ?? '?'}): ${r.error}`));
      typen.splice(0, typen.length, ...r.typen);
    }
    // bilder fehlt in Pools von vor 0.7; ungültige Einträge fallen still weg.
    let pool = { formatVersion: FORMAT_VERSION, typen, bilder: [] };
    for (const b of Array.isArray(daten.bilder) ? daten.bilder : []) {
      if (b && typeof b === 'object') pool = bildHinzufuegen(pool, b);
    }
    return pool;
  }
  throw new Error(tr('Die Datei ist kein Gerätepool (weder NetPort-Doku-Pool noch PortCheck-AutoRules).', 'The file is not a device library (neither NetPort Doku nor PortCheck AutoRules).'));
}

// Die Datei ist für sich vollständig: Bilder, die ein Typ als Symbol nutzt, stehen auch in bilder.
export function serializePool(pool) {
  let mitTypBildern = { ...pool, bilder: pool.bilder ?? [] };
  for (const t of pool.typen) if (istBild(t.symbol)) mitTypBildern = bildHinzufuegen(mitTypBildern, { name: t.name, bild: t.symbol });
  return JSON.stringify(mitTypBildern, null, 2);
}

// Typen zur Auswahl: die der Bibliothek in ihrer Reihenfolge, danach im Projekt eingetragene,
// die dort fehlen (frei getippt oder aus einer Datei mit anderer Bibliothek).
export function typenListe(pool, project) {
  const namen = pool.typen.map((t) => t.name);
  const weitere = [...new Set(project.devices.map((d) => String(d.typ ?? '').trim()))].filter((t) => t && !namen.includes(t));
  return [...namen, ...weitere.sort((a, b) => a.localeCompare(b, 'de', { sensitivity: 'base', numeric: true }))];
}

export function symbolFuerTyp(pool, name) {
  return pool.typen.find((t) => t.name === name)?.symbol ?? '';
}

export function portsFuerTyp(pool, name) {
  return structuredClone(pool.typen.find((t) => t.name === name)?.ports ?? []);
}

export function ausgangsportsFuerTyp(pool, name) {
  return structuredClone(pool.typen.find((t) => t.name === name)?.ausgangsports ?? []);
}

// Anschlüsse eines Typs als Vorlage [{ name, ports, ausgangsports }] (ohne IP); unbekannt → [].
const typAnschluesse = (t) => t.anschluesse ?? [{ name: 'X1', ports: t.ports ?? [], ausgangsports: t.ausgangsports ?? [] }];
export function anschluesseFuerTyp(pool, name) {
  const t = pool.typen.find((x) => x.name === name);
  return t ? structuredClone(typAnschluesse(t)) : [];
}

// Port-Vorschläge für eine Verbindung Quelle → Ziel: Eingangsports des Ziels, dann
// Ausgangsports der Quelle (gleicher Port/Protokoll nur einmal, das Ziel gewinnt).
// vonAnschluss/nachAnschluss: Ports dieser Anschlüsse (fehlend → erster Anschluss).
export function portVorschlaege(quelle, ziel, vonAnschluss, nachAnschluss) {
  const liste = [
    ...(ziel ? sicht(ziel, nachAnschluss).ports ?? [] : []).map((p) => ({ ...p, herkunft: 'ziel' })),
    ...(quelle ? sicht(quelle, vonAnschluss).ausgangsports ?? [] : []).map((p) => ({ ...p, herkunft: 'quelle' })),
  ];
  const gesehen = new Set();
  return liste.filter((p) => {
    const k = `${p.port}/${p.protokoll}`;
    if (gesehen.has(k)) return false;
    gesehen.add(k);
    return true;
  });
}

// Eingangsports aus Formular oder Datei prüfen; leere Bezeichnung → bekannter Dienstname.
export function normalisierePorts(liste) {
  const ports = [];
  for (const p of liste) {
    const port = normalizePort(p?.port);
    if (port === null) return { error: tr(`Ungültiger Port „${p?.port ?? ''}“ – erlaubt sind 1 bis 65535.`, `Invalid port “${p?.port ?? ''}” – use 1 to 65535.`) };
    const protokoll = normalizeProtokoll(p.protokoll);
    if (protokoll === null) return { error: tr(`Ungültiges Protokoll „${p.protokoll}“ – erlaubt sind TCP und UDP.`, `Invalid protocol “${p.protokoll}” – use TCP or UDP.`) };
    ports.push({ port, protokoll, bezeichnung: String(p.bezeichnung || PORT_NAMEN[port] || '') });
  }
  return { ports };
}

// Dienst einer Verbindung: Bezeichnung des passenden Eingangsports am Ziel, sonst des
// Ausgangsports an der Quelle, sonst Standardname.
export function dienstName(zielPorts, port, protokoll, quellAusgaenge = []) {
  const passt = (p) => p.port === port && p.protokoll === protokoll && p.bezeichnung;
  return zielPorts.find(passt)?.bezeichnung || quellAusgaenge.find(passt)?.bezeichnung || PORT_NAMEN[port] || '';
}

export function setzeTyp(pool, eingabe, alterName) {
  const name = String(eingabe?.name ?? '').trim();
  if (!name) return { error: tr('Der Gerätetyp braucht einen Namen.', 'The device type needs a name.') };
  if (pool.typen.some((t) => t.name === name && t.name !== alterName)) {
    return { error: tr(`Einen Gerätetyp „${name}“ gibt es schon.`, `A device type “${name}” already exists.`) };
  }
  // Anschlüsse (seit 0.8) – oder die alten Felder ports/ausgangsports als X1.
  const roh = Array.isArray(eingabe.anschluesse) && eingabe.anschluesse.length
    ? eingabe.anschluesse : [{ name: 'X1', ports: eingabe.ports, ausgangsports: eingabe.ausgangsports }];
  const anschluesse = [];
  for (const [i, a] of roh.entries()) {
    const ein = normalisierePorts(a?.ports ?? []);
    if (ein.error) return ein;
    const aus = normalisierePorts(a?.ausgangsports ?? []);
    if (aus.error) return aus;
    anschluesse.push({ name: String(a?.name ?? '').trim() || `X${i + 1}`, ports: ein.ports, ausgangsports: aus.ports });
  }
  // Ohne Angabe (AutoRules, Pools von vor den Symbolen) wird das Symbol am Namen geraten.
  const symbol = eingabe.symbol === undefined ? rateSymbol(name) : normalisiereSymbol(eingabe.symbol);
  // ports/ausgangsports = X1 (für ältere Versionen und PortCheck); die Liste nur, wenn der Typ
  // mehr als den einen Standard-Anschluss X1 hat – einfache Typen bleiben wie bisher.
  const einfach = anschluesse.length === 1 && anschluesse[0].name === 'X1';
  const neu = { name, symbol, ports: anschluesse[0].ports, ausgangsports: anschluesse[0].ausgangsports, ...(einfach ? {} : { anschluesse }) };
  const vorhanden = alterName !== undefined && pool.typen.some((t) => t.name === alterName);
  const typen = vorhanden ? pool.typen.map((t) => (t.name === alterName ? neu : t)) : [...pool.typen, neu];
  return { ...pool, typen };
}

// Kopie eines Typs unter freiem Namen („SPS (Kopie)“, „SPS (Kopie 2)“ …), direkt dahinter.
export function dupliziereTyp(pool, name) {
  const i = pool.typen.findIndex((t) => t.name === name);
  if (i < 0) return pool;
  const namen = new Set(pool.typen.map((t) => t.name));
  let neuName = tr(`${name} (Kopie)`, `${name} (copy)`);
  for (let n = 2; namen.has(neuName); n += 1) neuName = tr(`${name} (Kopie ${n})`, `${name} (copy ${n})`);
  const typen = [...pool.typen];
  typen.splice(i + 1, 0, { ...structuredClone(pool.typen[i]), name: neuName });
  return { ...pool, typen };
}

export function entferneTyp(pool, name) {
  return { ...pool, typen: pool.typen.filter((t) => t.name !== name) };
}

// ---------------------------------------------------------------------------------------------
// Bibliothek (seit 0.7): eigene Bilder im Pool und Zusammenführen mit der Datei eines Kollegen.
// Bilder werden über ihren Inhalt erkannt, nicht über den Namen.

const freierName = (name, vergeben) => {
  let n = name;
  for (let i = 2; vergeben(n); i += 1) n = `${name} (${i})`;
  return n;
};

export function bildHinzufuegen(pool, { name, bild }) {
  const bilder = pool.bilder ?? [];
  if (!istBild(bild) || bilder.some((b) => b.bild === bild)) return pool;
  const basis = String(name ?? '').trim() || tr('Bild', 'Image');
  const neuerName = freierName(basis, (n) => bilder.some((b) => b.name === n));
  return { ...pool, bilder: [...bilder, { name: neuerName, bild }] };
}

export function bildUmbenennen(pool, alterName, neuerName) {
  const name = String(neuerName ?? '').trim();
  if (!name) return { error: tr('Das Bild braucht einen Namen.', 'The image needs a name.') };
  if (name !== alterName && pool.bilder.some((b) => b.name === name)) return { error: tr(`Ein Bild „${name}“ gibt es schon.`, `An image “${name}” already exists.`) };
  return { ...pool, bilder: pool.bilder.map((b) => (b.name === alterName ? { ...b, name } : b)) };
}

// Geräte und Typen, die das Bild schon nutzen, behalten es – es steht in ihnen selbst.
export function bildEntfernen(pool, name) {
  return { ...pool, bilder: pool.bilder.filter((b) => b.name !== name) };
}

const typInhalt = (t) => JSON.stringify([t.symbol, typAnschluesse(t)]);

// Fremde Typen: gleicher Name + gleicher Inhalt → übersprungen; gleicher Name, anderer Inhalt →
// „Name (2)“ (es sei denn, dort liegt er schon identisch – zweites Hinzuladen ändert nichts).
export function fuehreZusammen(eigen, fremd) {
  let pool = { ...eigen, bilder: eigen.bilder ?? [] };
  let typen = 0; let bilder = 0; let uebersprungen = 0;
  for (const t of fremd.typen) {
    for (let i = 1; ; i += 1) {
      const name = i === 1 ? t.name : `${t.name} (${i})`;
      const da = pool.typen.find((x) => x.name === name);
      if (da && typInhalt(da) === typInhalt(t)) { uebersprungen += 1; break; }
      if (!da) {
        const r = setzeTyp(pool, { ...t, name });
        if (!r.error) { pool = r; typen += 1; }
        break;
      }
    }
  }
  for (const b of fremd.bilder ?? []) {
    const neu = bildHinzufuegen(pool, b);
    if (neu === pool) uebersprungen += 1; else { pool = neu; bilder += 1; }
  }
  return { pool, typen, bilder, uebersprungen };
}

export function bilderAusProjekt(pool, project) {
  let p = pool; let anzahl = 0;
  for (const d of project.devices) {
    const neu = bildHinzufuegen(p, { name: d.name, bild: d.symbol });
    if (neu !== p) { p = neu; anzahl += 1; }
  }
  return { pool: p, anzahl };
}

export function standardTypenBehalteBilder(pool) {
  return { ...STANDARD_POOL, bilder: pool.bilder ?? [] };
}
