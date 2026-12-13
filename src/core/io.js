// Projektdatei (<Anlage>.netport.json, ältere: .netzplan.json) lesen und schreiben. Beim Lesen wird gründlich
// geprüft, damit eine falsche oder beschädigte Datei den aktuellen Stand nie überschreibt.
import { FORMAT_VERSION, createProject, normalizePort, normalizeProtokoll } from './model.js';
import { leseZweckFarben, mitZweckFarben } from './zwecke.js';
import { normalisiereSymbol } from './symbole.js';
import { leseAnordnung } from './anordnung.js';
import { leseDarstellung } from './darstellung.js';
import { praefixAusEingabe, normalisiereGateway } from './netz.js';

const KEIN_PROJEKT = 'Das ist keine gültige NetPort-Doku-Datei.';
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
    return { error: `${KEIN_PROJEKT} (Inhalt ist kein lesbares JSON.)` };
  }
  if (Array.isArray(daten) || (daten && Array.isArray(daten.typen))) {
    return { error: 'Diese Datei ist ein Gerätepool, keine Anlage. Bitte über „Pool laden“ öffnen.' };
  }
  if (!daten || typeof daten !== 'object') return { error: KEIN_PROJEKT };
  if (typeof daten.formatVersion === 'number' && daten.formatVersion > FORMAT_VERSION) {
    return { error: 'Die Datei stammt aus einer neueren Version von NetPort Doku und kann hier nicht geöffnet werden.' };
  }
  if (daten.formatVersion !== FORMAT_VERSION || !Array.isArray(daten.devices) || !Array.isArray(daten.connections)) {
    return { error: KEIN_PROJEKT };
  }
  if (!daten.devices.every((d) => d && typeof d.id === 'string' && d.id)) {
    return { error: `${KEIN_PROJEKT} (Gerät ohne Kennung.)` };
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
  const devices = daten.devices.map((d) => ({
    id: d.id,
    name: text(d.name),
    typ: text(d.typ),
    ip: text(d.ip),
    maske: maske(d.maske),
    gateway: gateway(d.gateway),
    zone: text(d.zone),
    bemerkung: text(d.bemerkung),
    x: zahl(d.x, 40),
    y: zahl(d.y, 40),
    ports: ports(d.ports),
    ausgangsports: ports(d.ausgangsports),
    symbol: normalisiereSymbol(d.symbol ?? ''),
  }));
  const ids = new Set(devices.map((d) => d.id));

  let verbindungenVerworfen = 0;
  const connections = daten.connections.flatMap((c) => {
    const port = normalizePort(c?.port);
    const protokoll = normalizeProtokoll(c?.protokoll);
    if (!c || !ids.has(c.von) || !ids.has(c.nach) || c.von === c.nach || port === null || protokoll === null) {
      verbindungenVerworfen += 1;
      return [];
    }
    return [{ id: text(c.id), von: c.von, nach: c.nach, port, protokoll, zweck: text(c.zweck), bemerkung: text(c.bemerkung) }];
  });

  const hinweise = [];
  if (verbindungenVerworfen) hinweise.push(`${verbindungenVerworfen} Verbindung(en) waren unvollständig oder zeigten auf fehlende Geräte und wurden weggelassen.`);
  if (netzVerworfen) hinweise.push(`${netzVerworfen} ungültige Subnetzmaske(n) bzw. Gateway(s) wurde(n) weggelassen.`);
  if (portsVerworfen) hinweise.push(`${portsVerworfen} ungültige(r) Port-Eintrag/Einträge an Geräten wurde(n) weggelassen.`);

  // zweckFarben ist ein Zusatzfeld (gleiche formatVersion): ältere Dateien bekommen hier Farben.
  const project = mitZweckFarben({ formatVersion: FORMAT_VERSION, meta, devices, connections, zweckFarben: leseZweckFarben(daten.zweckFarben) });
  // anordnung (Gruppierung und Reihenfolge der Gruppen) ist ebenfalls ein Zusatzfeld.
  const anordnung = leseAnordnung(daten.anordnung);
  if (anordnung) project.anordnung = anordnung;
  // darstellung (Strichstärken, seit 0.7) ebenso.
  const darstellung = leseDarstellung(daten.darstellung);
  if (darstellung) project.darstellung = darstellung;
  return hinweise.length ? { project, warnung: hinweise.join(' ') } : { project };
}

export function dateiname(project) {
  const name = text(project?.meta?.name).trim() || 'Anlage';
  return `${name.replace(/[\\/:*?"<>|]/g, '_')}.netport.json`;
}
