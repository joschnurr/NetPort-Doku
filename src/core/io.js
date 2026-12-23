// Projektdatei (<Anlage>.netport.json, ältere: .netzplan.json) lesen und schreiben. Beim Lesen wird gründlich
// geprüft, damit eine falsche oder beschädigte Datei den aktuellen Stand nie überschreibt.
import { FORMAT_VERSION, createProject, normalizePort, normalizeProtokoll } from './model.js';
import { leseZweckFarben, mitZweckFarben } from './zwecke.js';
import { normalisiereSymbol } from './symbole.js';
import { leseAnordnung } from './anordnung.js';
import { leseDarstellung } from './darstellung.js';
import { praefixAusEingabe, normalisiereGateway } from './netz.js';
import { leseNetze, gleicheNetzeAb } from './netze.js';
import { neuerAnschluss, mitSpiegel } from './anschluesse.js';
import { tr } from './sprache.js';

const KEIN_PROJEKT = tr('Das ist keine gültige NetPort-Doku-Datei.', 'This is not a valid NetPort Doku file.');
export const NEUERE_VERSION = tr('Die Datei stammt aus einer neueren Version von NetPort Doku und kann hier nicht geöffnet werden.', 'The file was made with a newer version of NetPort Doku and cannot be opened here.');
const text = (v) => (v === undefined || v === null ? '' : String(v));
const zahl = (v, standard) => (Number.isFinite(Number(v)) ? Number(v) : standard);

export function serializeProject(project) {
  return JSON.stringify(project, null, 2);
}

export function parseProject(eingabe) {
  let daten;
  try {
    daten = JSON.parse(String(eingabe).replace(/^﻿/, ''));
  } catch {
    return { error: tr(`${KEIN_PROJEKT} (Inhalt ist kein lesbares JSON.)`, `${KEIN_PROJEKT} (The content is not readable JSON.)`) };
  }
  if (Array.isArray(daten) || (daten && Array.isArray(daten.typen))) {
    return { error: tr('Diese Datei ist ein Gerätepool, keine Anlage. Bitte über „Pool laden“ öffnen.', 'This file is a device library, not a plant. Please open it via the “Library” menu.') };
  }
  if (!daten || typeof daten !== 'object') return { error: KEIN_PROJEKT };
  if (typeof daten.formatVersion === 'number' && daten.formatVersion > FORMAT_VERSION) {
    return { error: NEUERE_VERSION };
  }
  if (daten.formatVersion !== FORMAT_VERSION || !Array.isArray(daten.devices) || !Array.isArray(daten.connections)) {
    return { error: KEIN_PROJEKT };
  }
  if (!daten.devices.every((d) => d && typeof d.id === 'string' && d.id)) {
    return { error: tr(`${KEIN_PROJEKT} (Gerät ohne Kennung.)`, `${KEIN_PROJEKT} (Device without an ID.)`) };
  }

  let portsVerworfen = 0;
  const ports = (liste) => (Array.isArray(liste) ? liste : []).flatMap((p) => {
    const port = normalizePort(p?.port);
    const protokoll = normalizeProtokoll(p?.protokoll);
    if (port === null || protokoll === null) { portsVerworfen += 1; return []; }
    return [{ port, protokoll, bezeichnung: text(p.bezeichnung) }];
  });

  const basis = createProject();
  const meta = { ...basis.meta };
  for (const k of Object.keys(meta)) if (daten.meta && k in daten.meta) meta[k] = text(daten.meta[k]);

  // Maske und Gateway sind Zusatzfelder; Ungültiges fällt mit Hinweis weg.
  let netzVerworfen = 0;
  const maske = (v) => {
    const r = praefixAusEingabe(v === null || v === undefined ? '' : String(v));
    if (r.error) { netzVerworfen += 1; return null; }
    return r.praefix;
  };
  const gateway = (v) => {
    const r = normalisiereGateway(text(v));
    if (r.error) { netzVerworfen += 1; return ''; }
    return r.gateway;
  };
  // Anschlüsse (seit 0.8): aus der Liste – oder, bei älteren Dateien, aus den Gerätefeldern als X1.
  // Die Gerätefelder selbst sind ab 0.8 nur ein Spiegel des ersten Anschlusses (mitSpiegel).
  const anschluss = (a, name) => neuerAnschluss({
    id: typeof a.id === 'string' ? a.id : undefined, name: text(a.name), ip: text(a.ip), dhcp: a.dhcp === true, maske: maske(a.maske),
    gateway: gateway(a.gateway), zone: text(a.zone), ports: ports(a.ports), ausgangsports: ports(a.ausgangsports),
    netz: text(a.netz),
  }, name);
  const anschluesse = (d) => {
    const roh = Array.isArray(d.anschluesse) ? d.anschluesse.filter((a) => a && typeof a === 'object') : [];
    // Alte Datei: Gerätefelder → X1 (der Gerätename ist kein Anschlussname, daher name: '').
    const liste = roh.length ? roh.map((a, i) => anschluss(a, `X${i + 1}`)) : [anschluss({ ...d, id: undefined, name: '' }, 'X1')];
    // Doppelte IDs (von Hand bearbeitete Datei) bekommen eine neue.
    const gesehen = new Set();
    return liste.map((a) => {
      const eindeutig = gesehen.has(a.id) ? { ...a, id: neuerAnschluss().id } : a;
      gesehen.add(eindeutig.id);
      return eindeutig;
    });
  };
  const devices = daten.devices.map((d) => mitSpiegel({
    id: d.id,
    name: text(d.name),
    typ: text(d.typ),
    hostname: text(d.hostname).trim(),
    bemerkung: text(d.bemerkung),
    x: zahl(d.x, 40),
    y: zahl(d.y, 40),
    symbol: normalisiereSymbol(d.symbol ?? ''),
    anschluesse: anschluesse(d),
  }));
  const ids = new Set(devices.map((d) => d.id));
  const geraet = new Map(devices.map((d) => [d.id, d]));
  const gueltigerAnschluss = (id, a) => (geraet.get(id).anschluesse.some((x) => x.id === a) ? a : geraet.get(id).anschluesse[0].id);

  let verbindungenVerworfen = 0;
  const connections = daten.connections.flatMap((c) => {
    const port = normalizePort(c?.port);
    const protokoll = normalizeProtokoll(c?.protokoll);
    if (!c || !ids.has(c.von) || !ids.has(c.nach) || c.von === c.nach || port === null || protokoll === null) {
      verbindungenVerworfen += 1;
      return [];
    }
    return [{
      id: text(c.id), von: c.von, nach: c.nach, vonAnschluss: gueltigerAnschluss(c.von, c.vonAnschluss), nachAnschluss: gueltigerAnschluss(c.nach, c.nachAnschluss),
      port, protokoll, zweck: text(c.zweck), bemerkung: text(c.bemerkung),
    }];
  });

  const hinweise = [];
  if (verbindungenVerworfen) hinweise.push(tr(`${verbindungenVerworfen} Verbindung(en) waren unvollständig oder zeigten auf fehlende Geräte und wurden weggelassen.`, `${verbindungenVerworfen} connection(s) were incomplete or pointed to missing devices and were left out.`));
  if (netzVerworfen) hinweise.push(tr(`${netzVerworfen} ungültige Subnetzmaske(n) bzw. Gateway(s) wurde(n) weggelassen.`, `${netzVerworfen} invalid subnet mask(s) or gateway(s) were left out.`));
  if (portsVerworfen) hinweise.push(tr(`${portsVerworfen} ungültige(r) Port-Eintrag/Einträge an Geräten wurde(n) weggelassen.`, `${portsVerworfen} invalid port entries of devices were left out.`));

  // zweckFarben ist ein Zusatzfeld (gleiche formatVersion): ältere Dateien bekommen hier Farben.
  // netze (seit 0.15) ebenso; das Netz ist führend, Maske und Zone der Anschlüsse folgen ihm.
  const { netze, verworfen: netzeVerworfen } = leseNetze(daten.netze);
  if (netzeVerworfen) hinweise.push(tr(`${netzeVerworfen} ungültige(s) Netz(e) wurde(n) weggelassen.`, `${netzeVerworfen} invalid network(s) were left out.`));
  // Version 0.15 kannte NAT (IP außen am Anschluss) – entfällt, aber nicht stillschweigend.
  const ipsAussen = daten.devices.flatMap((d) => (Array.isArray(d?.anschluesse) ? d.anschluesse : [])).filter((a) => text(a?.ipAussen)).length;
  if (ipsAussen) hinweise.push(tr(`NAT gibt es nicht mehr: ${ipsAussen} IP(s) außen aus Version 0.15 wurde(n) weggelassen.`, `NAT is no longer supported: ${ipsAussen} external IP(s) from version 0.15 were left out.`));
  const project = gleicheNetzeAb(mitZweckFarben({ formatVersion: FORMAT_VERSION, meta, devices, connections, zweckFarben: leseZweckFarben(daten.zweckFarben), ...(netze.length ? { netze } : {}) }));
  // anordnung (Gruppierung und Reihenfolge der Gruppen) ist ebenfalls ein Zusatzfeld.
  const anordnung = leseAnordnung(daten.anordnung);
  if (anordnung) project.anordnung = anordnung;
  // darstellung (Strichstärken, seit 0.7) ebenso.
  const darstellung = leseDarstellung(daten.darstellung);
  if (darstellung) project.darstellung = darstellung;
  return hinweise.length ? { project, warnung: hinweise.join(' ') } : { project };
}

export function dateiname(project) {
  const name = text(project?.meta?.name).trim() || tr('Anlage', 'Plant');
  return `${name.replace(/[\\/:*?"<>|]/g, '_')}.netport.json`;
}
