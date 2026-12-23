// Anschlüsse eines Geräts (seit 0.8): ein Gerät hat 1…n Netzwerkanschlüsse (X1, X2 …), jeder mit
// eigener IP, Maske, Gateway, Zone und eigenen Eingangs-/Ausgangsports. Verbindungen merken sich,
// über welchen Anschluss sie an Quelle und Ziel laufen.
//
// Die alten Gerätefelder (ip, maske, gateway, zone, ports, ausgangsports) bleiben als Spiegel des
// ERSTEN Anschlusses am Gerät stehen – nur das Modell schreibt sie (mitSpiegel). So laufen alle
// Stellen, die ein Gerät mit einem Anschluss lesen, unverändert, und ältere Versionen öffnen
// neue Dateien (zeigen dann X1). Rein und ohne DOM.
import { newId } from './ids.js';
import { ipZahl } from './netz.js';

export const ALT_FELDER = ['ip', 'dhcp', 'maske', 'gateway', 'zone', 'ports', 'ausgangsports', 'netz', 'ipAussen'];
// Netz und äußere IP (seit 0.15, siehe netze.js) stehen nur da, wenn sie gefüllt sind.
const vorhandene = (a) => ALT_FELDER.filter((k) => a[k] !== undefined);

export function neuerAnschluss(felder = {}, name = 'X1') {
  return {
    id: typeof felder.id === 'string' && felder.id ? felder.id : newId('a'),
    name: String(felder.name ?? '').trim() || name,
    ip: felder.ip ?? '',
    dhcp: felder.dhcp === true, // IP kommt vom DHCP-Server; eine reservierte darf trotzdem dastehen
    maske: Number.isInteger(felder.maske) ? felder.maske : null, // Präfixlänge, siehe netz.js
    gateway: felder.gateway ?? '',
    zone: felder.zone ?? '',
    ports: structuredClone(felder.ports ?? []),
    ausgangsports: structuredClone(felder.ausgangsports ?? []),
    ...(felder.netz ? { netz: felder.netz } : {}),
    ...(felder.ipAussen ? { ipAussen: felder.ipAussen } : {}),
  };
}

// Immer mindestens ein Anschluss. Ein Gerät ohne Liste (alt, von Hand gebaut) liefert X1 aus
// seinen Altfeldern – mit fester ID, damit wiederholte Aufrufe dieselbe ID sehen.
export function anschluesseVon(d) {
  if (Array.isArray(d?.anschluesse) && d.anschluesse.length) return d.anschluesse;
  return [neuerAnschluss({ ...d, id: `a-${d?.id ?? 'x'}`, name: 'X1' })];
}

export function anschlussVon(d, id) {
  const liste = anschluesseVon(d);
  return liste.find((a) => a.id === id) ?? liste[0];
}

// Gerät, wie es ein bestimmter Anschluss sieht: Name/Typ vom Gerät, IP/Netz/Ports vom Anschluss.
export function sicht(d, id) {
  const a = anschlussVon(d, id);
  const { netz, ipAussen, ...geraet } = d;
  const felder = Object.fromEntries(vorhandene(a).map((k) => [k, a[k]]));
  return { ...geraet, ...felder, anschluss: a.name, anschlussId: a.id };
}

// Gerät mit Anschlussliste und Altfeldern = Kopie des ersten Anschlusses.
export function mitSpiegel(d) {
  const anschluesse = anschluesseVon(d);
  const { netz, ipAussen, ...geraet } = d;
  const spiegel = Object.fromEntries(vorhandene(anschluesse[0]).map((k) => [k, structuredClone(anschluesse[0][k])]));
  return { ...geraet, ...spiegel, anschluesse };
}

export function naechsterName(d) {
  const namen = new Set(anschluesseVon(d).map((a) => a.name));
  let n = anschluesseVon(d).length + 1;
  while (namen.has(`X${n}`)) n += 1;
  return `X${n}`;
}

export const zoneVon = (d) => anschluesseVon(d)[0].zone ?? '';

export const hatMehrere = (d) => anschluesseVon(d).length > 1;

// Liegen zwei Anschlüsse im selben Netz? Haben beide ein Netz gewählt, zählt das (zwei Maschinen
// können denselben Bereich haben); sonst nach Adresse: Präfix aus der Maske eines der beiden (oder aus
// „/24“ in der IP); ohne Präfix oder ohne gültige IPs: nein.
function imSelbenNetz(a, b) {
  if (a.netz && b.netz) return a.netz === b.netz;
  const teile = (x) => String(x?.ip ?? '').split('/');
  const [ipA, pA] = teile(a); const [ipB, pB] = teile(b);
  const x = ipZahl(ipA); const y = ipZahl(ipB);
  if (x === null || y === null) return false;
  const praefix = [a.maske, b.maske, Number(pA), Number(pB)].find((v) => Number.isInteger(v) && v >= 0 && v <= 32);
  if (praefix === undefined) return false;
  const m = praefix === 0 ? 0 : (0xffffffff << (32 - praefix)) >>> 0;
  return ((x & m) >>> 0) === ((y & m) >>> 0);
}

// Vorschlag beim Verbinden: Ziel-Anschluss, der den Port anbietet, sonst der im Netz eines
// Quell-Anschlusses, sonst der erste; Quell-Anschluss im Netz des gewählten Ziel-Anschlusses,
// sonst der mit passendem Ausgangsport, sonst der erste.
export function schlageAnschluesseVor(quelle, ziel, { port, protokoll = 'TCP' } = {}) {
  const za = anschluesseVon(ziel); const qa = anschluesseVon(quelle);
  const bietet = (liste) => port !== undefined && port !== null && liste.some((p) => p.port === Number(port) && p.protokoll === protokoll);
  const nach = za.find((a) => bietet(a.ports)) ?? za.find((a) => qa.some((q) => imSelbenNetz(a, q))) ?? za[0];
  const von = qa.find((q) => imSelbenNetz(q, nach)) ?? qa.find((q) => bietet(q.ausgangsports)) ?? qa[0];
  return { vonAnschluss: von.id, nachAnschluss: nach.id };
}
