// Anschlüsse eines Geräts (seit 0.8): ein Gerät hat 1…n Netzwerkanschlüsse (X1, X2 …), jeder mit
// eigener IP, Maske, Gateway, Zone und eigenen Eingangs-/Ausgangsports. Verbindungen merken sich,
// über welchen Anschluss sie an Quelle und Ziel laufen.
//
// Die alten Gerätefelder (ip, maske, gateway, zone, ports, ausgangsports) bleiben als Spiegel des
// ERSTEN Anschlusses am Gerät stehen – nur das Modell schreibt sie (mitSpiegel). So laufen alle
// Stellen, die ein Gerät mit einem Anschluss lesen, unverändert, und ältere Versionen öffnen
// neue Dateien (zeigen dann X1). Rein und ohne DOM.
import { newId } from './ids.js';

export const ALT_FELDER = ['ip', 'maske', 'gateway', 'zone', 'ports', 'ausgangsports'];

export function neuerAnschluss(felder = {}, name = 'X1') {
  return {
    id: typeof felder.id === 'string' && felder.id ? felder.id : newId('a'),
    name: String(felder.name ?? '').trim() || name,
    ip: felder.ip ?? '',
    maske: Number.isInteger(felder.maske) ? felder.maske : null, // Präfixlänge, siehe netz.js
    gateway: felder.gateway ?? '',
    zone: felder.zone ?? '',
    ports: structuredClone(felder.ports ?? []),
    ausgangsports: structuredClone(felder.ausgangsports ?? []),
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
  const felder = Object.fromEntries(ALT_FELDER.map((k) => [k, a[k]]));
  return { ...d, ...felder, anschluss: a.name, anschlussId: a.id };
}

// Gerät mit Anschlussliste und Altfeldern = Kopie des ersten Anschlusses.
export function mitSpiegel(d) {
  const anschluesse = anschluesseVon(d);
  const spiegel = Object.fromEntries(ALT_FELDER.map((k) => [k, structuredClone(anschluesse[0][k])]));
  return { ...d, ...spiegel, anschluesse };
}

export function naechsterName(d) {
  const namen = new Set(anschluesseVon(d).map((a) => a.name));
  let n = anschluesseVon(d).length + 1;
  while (namen.has(`X${n}`)) n += 1;
  return `X${n}`;
}

export const zoneVon = (d) => anschluesseVon(d)[0].zone ?? '';

export const hatMehrere = (d) => anschluesseVon(d).length > 1;
