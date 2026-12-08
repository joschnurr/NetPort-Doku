// Gerätepool: Gerätetypen mit vorbelegten Eingangsports. Der Standard-Pool entspricht den
// AutoRules von PortCheck (resources/AutoRules.default.json) plus „Extern/Internet“.
import { FORMAT_VERSION, normalizePort, normalizeProtokoll } from './model.js';

export const PORT_NAMEN = {
  22: 'SSH', 80: 'HTTP', 102: 'S7', 443: 'HTTPS', 3389: 'RDP', 5631: 'pcAnywhere', 5900: 'VNC', 10010: 'PNOZ',
};

const tcp = (port) => ({ port, protokoll: 'TCP', bezeichnung: PORT_NAMEN[port] ?? '' });
const typ = (name, ports) => ({ name, ports: ports.map(tcp) });

export const STANDARD_POOL = Object.freeze({
  formatVersion: FORMAT_VERSION,
  typen: [
    typ('EasyControl', [80, 102, 5900]),
    typ('Genubox', [22, 443]),
    typ('Grossenbacher', [102, 5900]),
    typ('pnoz', [10010]),
    typ('Pro / Exp Control', [102, 5900]),
    typ('Server', [3389]),
    typ('SPS', [102]),
    typ('SPS-Tia', [102, 443]),
    typ('TechnoControl', [102, 5631, 5900]),
    typ('Terminal', [5900]),
    typ('WallIE', [80, 102, 443]),
    typ('Webcam', [80]),
    typ('Router', [80, 443]),
    typ('Extern/Internet', []),
  ],
});

function leseJson(text) {
  try {
    return JSON.parse(String(text).replace(/^﻿/, ''));
  } catch {
    throw new Error('Die Datei ist kein gültiges JSON.');
  }
}

function ausAutoRules(daten) {
  const ok = Array.isArray(daten) && daten.every((r) => r && typeof r.Name === 'string'
    && Array.isArray(r.Ports) && r.Ports.every((p) => normalizePort(p) !== null));
  if (!ok) throw new Error('Die Datei hat nicht den Aufbau einer PortCheck-AutoRules-Datei (Name, Ports).');
  return { formatVersion: FORMAT_VERSION, typen: daten.map((r) => typ(r.Name, r.Ports.map(normalizePort))) };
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
      if (r.error) throw new Error(`Gerätepool fehlerhaft (${t?.name ?? '?'}): ${r.error}`);
      typen.splice(0, typen.length, ...r.typen);
    }
    return { formatVersion: FORMAT_VERSION, typen };
  }
  throw new Error('Die Datei ist kein Gerätepool (weder Netzplan-Pool noch PortCheck-AutoRules).');
}

export function serializePool(pool) {
  return JSON.stringify(pool, null, 2);
}

export function portsFuerTyp(pool, name) {
  return structuredClone(pool.typen.find((t) => t.name === name)?.ports ?? []);
}

// Eingangsports aus Formular oder Datei prüfen; leere Bezeichnung → bekannter Dienstname.
export function normalisierePorts(liste) {
  const ports = [];
  for (const p of liste) {
    const port = normalizePort(p?.port);
    if (port === null) return { error: `Ungültiger Port „${p?.port ?? ''}“ – erlaubt sind 1 bis 65535.` };
    const protokoll = normalizeProtokoll(p.protokoll);
    if (protokoll === null) return { error: `Ungültiges Protokoll „${p.protokoll}“ – erlaubt sind TCP und UDP.` };
    ports.push({ port, protokoll, bezeichnung: String(p.bezeichnung || PORT_NAMEN[port] || '') });
  }
  return { ports };
}

// Dienst einer Verbindung: Bezeichnung des passenden Eingangsports am Ziel, sonst Standardname.
export function dienstName(zielPorts, port, protokoll) {
  return zielPorts.find((p) => p.port === port && p.protokoll === protokoll)?.bezeichnung || PORT_NAMEN[port] || '';
}

export function setzeTyp(pool, eingabe, alterName) {
  const name = String(eingabe?.name ?? '').trim();
  if (!name) return { error: 'Der Gerätetyp braucht einen Namen.' };
  if (pool.typen.some((t) => t.name === name && t.name !== alterName)) {
    return { error: `Einen Gerätetyp „${name}“ gibt es schon.` };
  }
  const geprueft = normalisierePorts(eingabe.ports ?? []);
  if (geprueft.error) return geprueft;
  const neu = { name, ports: geprueft.ports };
  const vorhanden = alterName !== undefined && pool.typen.some((t) => t.name === alterName);
  const typen = vorhanden ? pool.typen.map((t) => (t.name === alterName ? neu : t)) : [...pool.typen, neu];
  return { ...pool, typen };
}

export function entferneTyp(pool, name) {
  return { ...pool, typen: pool.typen.filter((t) => t.name !== name) };
}
