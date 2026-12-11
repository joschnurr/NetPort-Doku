// Fachmodell: Projekt, Geräte, Verbindungen. Alle Funktionen sind rein – sie geben ein
// neues Projekt zurück und verändern die Eingabe nicht (Grundlage für Rückgängig).
import { newId } from './ids.js';
import { mitZweckFarben } from './zwecke.js';

export const FORMAT_VERSION = 1;
export const PROTOKOLLE = ['TCP', 'UDP'];

export const FEHLER = {
  PORT_UNGUELTIG: 'Ungültiger Port – erlaubt sind ganze Zahlen von 1 bis 65535.',
  PROTOKOLL_UNGUELTIG: 'Ungültiges Protokoll – erlaubt sind TCP und UDP.',
  DOPPELT: 'Diese Verbindung gibt es schon (gleiche Quelle, gleiches Ziel, gleicher Port und gleiches Protokoll).',
  GERAET_FEHLT: 'Quelle oder Ziel ist kein Gerät dieser Anlage.',
  SELBST: 'Quelle und Ziel dürfen nicht dasselbe Gerät sein.',
};

const heute = () => new Date().toISOString().slice(0, 10);

export function createProject(meta = {}) {
  return {
    formatVersion: FORMAT_VERSION,
    meta: { name: '', kunde: '', bearbeiter: '', datum: heute(), ...meta },
    devices: [],
    connections: [],
    zweckFarben: {},
  };
}

// Alle verwendeten Zonen (ohne leere, ohne Doppelte) als Vorschlagsliste – wie bei den Zwecken.
export function zonenListe(project) {
  return [...new Set(project.devices.map((d) => String(d.zone ?? '').trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'de', { sensitivity: 'base', numeric: true }));
}

export function normalizePort(p) {
  if (typeof p === 'string') p = p.trim() === '' ? NaN : Number(p);
  return Number.isInteger(p) && p >= 1 && p <= 65535 ? p : null;
}

export function normalizeProtokoll(p) {
  const wert = String(p ?? 'TCP').trim().toUpperCase() || 'TCP';
  return PROTOKOLLE.includes(wert) ? wert : null;
}

export function addDevice(project, felder) {
  const id = newId('d');
  const geraet = {
    id,
    name: felder.name ?? '',
    typ: felder.typ ?? '',
    ip: felder.ip ?? '',
    maske: Number.isInteger(felder.maske) ? felder.maske : null, // Präfixlänge, siehe netz.js
    gateway: felder.gateway ?? '',
    zone: felder.zone ?? '',
    bemerkung: felder.bemerkung ?? '',
    x: felder.x ?? 40,
    y: felder.y ?? 40,
    ports: structuredClone(felder.ports ?? []),
    ausgangsports: structuredClone(felder.ausgangsports ?? []),
    symbol: felder.symbol ?? '',
  };
  return { project: { ...project, devices: [...project.devices, geraet] }, id };
}

// „Server“, „Server 2“, „Server 3“ … – Namen bleiben in der Freigabeliste unterscheidbar.
export function freierName(devices, basis) {
  const namen = new Set(devices.map((d) => d.name));
  if (!namen.has(basis)) return basis;
  let n = 2;
  while (namen.has(`${basis} ${n}`)) n += 1;
  return `${basis} ${n}`;
}

// Kopie eines Geräts (Typ, Ports, Symbol …) leicht versetzt, ohne Verbindungen und ohne IP –
// eine doppelte IP wäre in der Freigabeliste ein stiller Fehler.
export function dupliziereGeraet(project, id) {
  const d = project.devices.find((x) => x.id === id);
  if (!d) return { error: 'Das Gerät gibt es nicht mehr.' };
  const basis = d.name.replace(/ \d+$/, '') || d.typ || 'Gerät';
  const { id: _alt, ...rest } = d;
  return addDevice(project, { ...rest, name: freierName(project.devices, basis), ip: '', x: d.x + 30, y: d.y + 30 });
}

export function updateDevice(project, id, patch) {
  const { id: _ignoriert, ...rest } = patch;
  return {
    ...project,
    devices: project.devices.map((d) => (d.id === id ? { ...d, ...structuredClone(rest) } : d)),
  };
}

export function removeDevice(project, id) {
  return {
    ...project,
    devices: project.devices.filter((d) => d.id !== id),
    connections: project.connections.filter((c) => c.von !== id && c.nach !== id),
  };
}

// Prüft eine (neue oder geänderte) Verbindung gegen das Projekt; ignoriereId = die
// Verbindung selbst beim Ändern, damit sie nicht als ihr eigenes Duplikat gilt.
function pruefeVerbindung(project, v, ignoriereId) {
  const port = normalizePort(v.port);
  if (port === null) return { error: FEHLER.PORT_UNGUELTIG };
  const protokoll = normalizeProtokoll(v.protokoll);
  if (protokoll === null) return { error: FEHLER.PROTOKOLL_UNGUELTIG };
  const ids = new Set(project.devices.map((d) => d.id));
  if (!ids.has(v.von) || !ids.has(v.nach)) return { error: FEHLER.GERAET_FEHLT };
  if (v.von === v.nach) return { error: FEHLER.SELBST };
  const doppelt = project.connections.some((c) => c.id !== ignoriereId
    && c.von === v.von && c.nach === v.nach && c.port === port && c.protokoll === protokoll);
  if (doppelt) return { error: FEHLER.DOPPELT };
  return { port, protokoll };
}

export function addConnection(project, felder) {
  const geprueft = pruefeVerbindung(project, felder);
  if (geprueft.error) return geprueft;
  const id = newId('c');
  const verbindung = {
    id,
    von: felder.von,
    nach: felder.nach,
    port: geprueft.port,
    protokoll: geprueft.protokoll,
    zweck: felder.zweck ?? '',
    bemerkung: felder.bemerkung ?? '',
  };
  return { project: mitZweckFarben({ ...project, connections: [...project.connections, verbindung] }), id };
}

export function updateConnection(project, id, patch) {
  const alt = project.connections.find((c) => c.id === id);
  if (!alt) return project;
  const { id: _ignoriert, ...rest } = patch;
  const neu = { ...alt, ...rest };
  const geprueft = pruefeVerbindung(project, neu, id);
  if (geprueft.error) return geprueft;
  const fertig = { ...neu, port: geprueft.port, protokoll: geprueft.protokoll };
  return mitZweckFarben({ ...project, connections: project.connections.map((c) => (c.id === id ? fertig : c)) });
}

export function removeConnection(project, id) {
  return { ...project, connections: project.connections.filter((c) => c.id !== id) };
}
