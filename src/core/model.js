// Fachmodell: Projekt, Geräte, Verbindungen. Alle Funktionen sind rein – sie geben ein
// neues Projekt zurück und verändern die Eingabe nicht (Grundlage für Rückgängig).
import { newId } from './ids.js';
import { mitZweckFarben } from './zwecke.js';
import { ALT_FELDER, neuerAnschluss, anschluesseVon, mitSpiegel } from './anschluesse.js';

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
  return [...new Set(project.devices.flatMap((d) => anschluesseVon(d).map((a) => String(a.zone ?? '').trim())).filter(Boolean))]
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

// Anschlüsse: felder.anschluesse – oder die Altfelder (ip, maske, gateway, zone, ports,
// ausgangsports), die dann den einen Anschluss X1 bilden.
const normalisiereListe = (liste) => liste.map((a, i) => neuerAnschluss(a, `X${i + 1}`));
const nurAltfelder = (f) => Object.fromEntries(ALT_FELDER.filter((k) => k in f).map((k) => [k, f[k]]));

export function addDevice(project, felder) {
  const id = newId('d');
  const anschluesse = Array.isArray(felder.anschluesse) && felder.anschluesse.length
    ? normalisiereListe(felder.anschluesse) : [neuerAnschluss(nurAltfelder(felder), 'X1')];
  const geraet = mitSpiegel({
    id,
    name: felder.name ?? '',
    typ: felder.typ ?? '',
    bemerkung: felder.bemerkung ?? '',
    x: felder.x ?? 40,
    y: felder.y ?? 40,
    symbol: felder.symbol ?? '',
    anschluesse,
  });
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
  const anschluesse = anschluesseVon(d).map(({ id: _a, ...a }) => ({ ...a, ip: '' }));
  return addDevice(project, { ...rest, anschluesse, name: freierName(project.devices, basis), x: d.x + 30, y: d.y + 30 });
}

// patch.anschluesse ersetzt die Liste (Verbindungen auf entfernte Anschlüsse wandern zum ersten);
// Altfelder im patch ändern den ersten Anschluss.
export function updateDevice(project, id, patch) {
  const { id: _ignoriert, anschluesse: neueListe, ...rest } = structuredClone(patch);
  const alt = {};
  for (const k of ALT_FELDER) if (k in rest) { alt[k] = rest[k]; delete rest[k]; }
  let geaendert = null;
  const devices = project.devices.map((d) => {
    if (d.id !== id) return d;
    let liste = neueListe?.length ? normalisiereListe(neueListe) : anschluesseVon(d);
    if (Object.keys(alt).length) liste = liste.map((a, i) => (i === 0 ? { ...a, ...alt } : a));
    geaendert = mitSpiegel({ ...d, ...rest, anschluesse: liste });
    return geaendert;
  });
  if (!geaendert) return project;
  const gueltig = new Set(geaendert.anschluesse.map((a) => a.id));
  const erster = geaendert.anschluesse[0].id;
  const connections = project.connections.map((c) => {
    const neu = { ...c };
    if (c.von === id && !gueltig.has(c.vonAnschluss)) neu.vonAnschluss = erster;
    if (c.nach === id && !gueltig.has(c.nachAnschluss)) neu.nachAnschluss = erster;
    return neu;
  });
  return { ...project, devices, connections };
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
  const geraet = (id) => project.devices.find((d) => d.id === id);
  if (!geraet(v.von) || !geraet(v.nach)) return { error: FEHLER.GERAET_FEHLT };
  if (v.von === v.nach) return { error: FEHLER.SELBST };
  // Anschluss fehlt oder gehört nicht zum Gerät (z. B. nach Gerätewechsel) → erster Anschluss.
  const gueltig = (d, a) => (anschluesseVon(d).some((x) => x.id === a) ? a : anschluesseVon(d)[0].id);
  const vonAnschluss = gueltig(geraet(v.von), v.vonAnschluss);
  const nachAnschluss = gueltig(geraet(v.nach), v.nachAnschluss);
  const doppelt = project.connections.some((c) => c.id !== ignoriereId
    && c.von === v.von && c.nach === v.nach && c.port === port && c.protokoll === protokoll
    && gueltig(geraet(c.von), c.vonAnschluss) === vonAnschluss && gueltig(geraet(c.nach), c.nachAnschluss) === nachAnschluss);
  if (doppelt) return { error: FEHLER.DOPPELT };
  return { port, protokoll, vonAnschluss, nachAnschluss };
}

export function addConnection(project, felder) {
  const geprueft = pruefeVerbindung(project, felder);
  if (geprueft.error) return geprueft;
  const id = newId('c');
  const verbindung = {
    id,
    von: felder.von,
    nach: felder.nach,
    vonAnschluss: geprueft.vonAnschluss,
    nachAnschluss: geprueft.nachAnschluss,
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
  const fertig = { ...neu, port: geprueft.port, protokoll: geprueft.protokoll, vonAnschluss: geprueft.vonAnschluss, nachAnschluss: geprueft.nachAnschluss };
  return mitZweckFarben({ ...project, connections: project.connections.map((c) => (c.id === id ? fertig : c)) });
}

export function removeConnection(project, id) {
  return { ...project, connections: project.connections.filter((c) => c.id !== id) };
}

// Pfeil auf ein neues Ziel ziehen (seit 0.8): alle Verbindungen ids bekommen das Ziel nach
// (und dessen Anschluss nachAnschluss, sonst den ersten). Was dort ein Duplikat wäre oder auf die
// Quelle selbst zeigte, bleibt unverändert und zählt als übersprungen. Ein Rückgängig-Schritt.
export function verschiebeZiel(project, ids, nach, nachAnschluss) {
  let p = project;
  let verschoben = 0; let uebersprungen = 0;
  for (const id of ids) {
    const r = updateConnection(p, id, { nach, nachAnschluss });
    if (r.error) uebersprungen += 1;
    else { p = r; verschoben += 1; }
  }
  return { project: verschoben ? p : project, verschoben, uebersprungen };
}
