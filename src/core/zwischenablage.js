// Geräte mit ihren Verbindungen kopieren und einfügen (seit 0.9) – in dieselbe oder eine andere
// Anlage, auch aus einem anderen Browserfenster. Die Kopie ist JSON (kopiere); beim Einfügen
// (leseKopie) wird sie wie eine Anlage-Datei geprüft, die Oberfläche trägt sie über die
// Zwischenablage. Rein und ohne DOM.
//
// Regeln beim Einfügen:
// - Verbindungen zwischen kopierten Geräten kommen immer mit.
// - Verbindungen zu einem Gerät außerhalb der Kopie („Partner“) hängen an diesem Gerät, wenn es
//   die Anlage hat (dieselbe Anlage: dasselbe Gerät; andere Anlage: Gerät gleichen Namens);
//   sonst fallen sie weg und werden gezählt.
// - Ein vergebener Name wird nummeriert („Roboter 2“), eine schon vergebene IP (und ein
//   vergebener Hostname) geleert – doppelt wäre das in der Freigabeliste ein stiller Fehler.
// - Netze (netze.js): Sind alle Anschlüsse eines lokalen Netzes kopiert (ganze Maschine), bekommt die
//   Kopie ein eigenes lokales Netz und behält ihre internen IPs; ein Teil bleibt im Netz. In einer
//   anderen Anlage wird ein normales Netz über Name und Bereich wiedererkannt, sonst mitgebracht,
//   ein lokales kommt immer als eigenes dazu. Vergeben ist eine IP je lokalem Netz bzw. über alle
//   normalen Netze (samt äußeren IPs) hinweg.
import { FORMAT_VERSION, addConnection, freierName } from './model.js';
import { parseProject, NEUERE_VERSION } from './io.js';
import { ipMitPraefix } from './netz.js';
import { newId } from './ids.js';
import { anschluesseVon, mitSpiegel } from './anschluesse.js';
import { geraetRechteck } from './geometry.js';
import { zeigtBemerkung } from './darstellung.js';
import { netzeVon, netzVon, netzMitNamen, bereichText, gleicheNetzeAb } from './netze.js';
import { tr } from './sprache.js';

export const KENNUNG = 'netport-doku-auswahl';
const VERSATZ = 30;
const KEINE_KOPIE = tr('Die Zwischenablage enthält keine kopierten NetPort-Doku-Geräte.', 'The clipboard does not contain copied NetPort Doku devices.');

const schluessel = (z) => String(z ?? '').trim();

// „Roboter“ → „Roboter 2“; „SPS 1“ → nächste freie Nummer („SPS 3“), nicht das nummernlose „SPS“.
function neuerName(devices, d) {
  const nummeriert = / \d+$/.test(d.name);
  const basis = d.name.replace(/ \d+$/, '') || d.typ || tr('Gerät', 'Device');
  return freierName(nummeriert ? [...devices, { name: basis }] : devices, basis);
}

export function kopiere(project, ids) {
  const gewaehlt = new Set(ids);
  const devices = project.devices.filter((d) => gewaehlt.has(d.id));
  if (!devices.length) return null;
  const connections = project.connections.filter((c) => gewaehlt.has(c.von) || gewaehlt.has(c.nach));
  const partnerIds = new Set(connections.flatMap((c) => [c.von, c.nach]).filter((id) => !gewaehlt.has(id)));
  const partner = project.devices.filter((d) => partnerIds.has(d.id))
    .map((d) => ({ id: d.id, name: d.name, anschluesse: anschluesseVon(d).map((a) => ({ id: a.id, name: a.name })) }));
  const zwecke = new Set(connections.map((c) => schluessel(c.zweck)));
  const zweckFarben = Object.fromEntries(Object.entries(project.zweckFarben ?? {}).filter(([z]) => zwecke.has(z)));
  // Benutzte Netze samt dem normalen Netz dahinter; ganz: lokale Netze, die vollständig dabei sind.
  const benutzt = new Set(devices.flatMap((d) => anschluesseVon(d).map((a) => a.netz)).filter(Boolean));
  for (const n of netzeVon(project)) if (benutzt.has(n.id) && n.hinter) benutzt.add(n.hinter);
  const netze = netzeVon(project).filter((n) => benutzt.has(n.id));
  const uebrig = new Set(project.devices.filter((d) => !gewaehlt.has(d.id)).flatMap((d) => anschluesseVon(d).map((a) => a.netz)));
  const ganz = netze.filter((n) => n.lokal && !uebrig.has(n.id)).map((n) => n.id);
  return { kennung: KENNUNG, formatVersion: FORMAT_VERSION, devices, partner, connections, zweckFarben, ...(netze.length ? { netze, ganz } : {}) };
}

// Text aus der Zwischenablage → { devices, partner, connections, zweckFarben } oder { error }.
// Geprüft wie eine Anlage-Datei; Partner sind dabei Platzhalter-Geräte.
export function leseKopie(text) {
  let daten;
  try { daten = JSON.parse(String(text)); } catch { return { error: KEINE_KOPIE }; }
  if (daten?.kennung !== KENNUNG || !Array.isArray(daten.devices) || !daten.devices.length) return { error: KEINE_KOPIE };
  const partner = (Array.isArray(daten.partner) ? daten.partner : []).filter((d) => d && typeof d.id === 'string');
  const r = parseProject(JSON.stringify({
    formatVersion: daten.formatVersion, meta: {}, devices: [...daten.devices, ...partner],
    connections: Array.isArray(daten.connections) ? daten.connections : [], zweckFarben: daten.zweckFarben, netze: daten.netze,
  }));
  if (r.error) return { error: r.error === NEUERE_VERSION ? r.error : KEINE_KOPIE };
  const n = daten.devices.length;
  return { devices: r.project.devices.slice(0, n), partner: r.project.devices.slice(n), connections: r.project.connections, zweckFarben: r.project.zweckFarben,
    netze: netzeVon(r.project), ganz: Array.isArray(daten.ganz) ? daten.ganz : [] };
}

// Versatz der eingefügten Geräte: dieselbe Anlage → 30 px schräg daneben (weiter, bis kein Gerät
// genau dort steht – mehrfaches Einfügen stapelt nicht); andere Anlage → unter die vorhandenen.
function versatz(project, devices, gleicheAnlage) {
  if (!project.devices.length) return { dx: 0, dy: 0 };
  if (gleicheAnlage) {
    const belegt = new Set(project.devices.map((d) => `${d.x},${d.y}`));
    let k = VERSATZ;
    while (devices.some((d) => belegt.has(`${d.x + k},${d.y + k}`))) k += VERSATZ;
    return { dx: k, dy: k };
  }
  const mit = zeigtBemerkung(project);
  const unten = Math.max(...project.devices.map((d) => { const r = geraetRechteck(d, mit); return r.y + r.h; }));
  return { dx: 40 - Math.min(...devices.map((d) => d.x)), dy: Math.round((unten + 80 - Math.min(...devices.map((d) => d.y))) / 10) * 10 };
}

// Netze der Kopie in der Anlage finden oder anlegen → { project, nach: Map alt → ID, neu: [Name] }.
function uebernehmeNetze(project, kopie, gleicheAnlage) {
  const nach = new Map(); const neu = [];
  let netze = netzeVon(project);
  const freierNetzname = (name) => {
    const da = (n) => netzMitNamen({ netze }, n);
    if (!da(name)) return name;
    const basis = name.replace(/ \d+$/, '');
    let n = 2;
    while (da(`${basis} ${n}`)) n += 1;
    return `${basis} ${n}`;
  };
  // Normale Netze zuerst, damit „hinter“ der lokalen schon bekannt ist.
  for (const n of [...(kopie.netze ?? [])].sort((a, b) => a.lokal - b.lokal)) {
    const da = netzVon(project, n.id);
    const gleich = netzMitNamen(project, n.name);
    if (da && (!n.lokal || (gleicheAnlage && !kopie.ganz.includes(n.id)))) { nach.set(n.id, da.id); continue; }
    if (!n.lokal && gleich && !gleich.lokal && bereichText(gleich) === bereichText(n)) { nach.set(n.id, gleich.id); continue; }
    const id = newId('n'); const name = freierNetzname(n.name);
    nach.set(n.id, id); neu.push(name);
    netze = [...netze, { ...n, id, name, zone: schluessel(n.zone).toLowerCase() === n.name.toLowerCase() ? name : n.zone, hinter: nach.get(n.hinter) ?? '' }];
  }
  return { project: neu.length ? { ...project, netze } : project, nach, neu };
}

// Kopie in die Anlage einfügen. Ergebnis { project, ids (neue Geräte), bericht } oder { error }.
export function fuegeEin(anlage, kopie) {
  if (kopie?.error) return { error: kopie.error };
  const vorhanden = new Map(anlage.devices.map((d) => [d.id, d]));
  const gleicheAnlage = kopie.devices.some((d) => vorhanden.has(d.id));
  const { project, nach: netzNach, neu: netzeNeu } = uebernehmeNetze(anlage, kopie, gleicheAnlage);
  // Belegte Adressen: je lokalem Netz für sich, sonst gemeinsam (auch die äußeren IPs).
  const raum = (netz) => (netzVon(project, netz)?.lokal ? netz : '');
  const adresse = (netz, ip) => (schluessel(ip) ? `${raum(netz)}|${schluessel(ip)}` : '');
  const { dx, dy } = versatz(project, kopie.devices, gleicheAnlage);
  const ips = new Set(project.devices.flatMap((d) => anschluesseVon(d).flatMap((a) => [adresse(a.netz, a.ip), adresse('', a.ipAussen)])).filter(Boolean));
  const bericht = { geraete: 0, verbindungen: 0, weggelassen: 0, ipsGeleert: 0, hostnamenGeleert: 0, ...(netzeNeu.length ? { netzeNeu } : {}) };
  const hostnamen = new Set(project.devices.map((d) => schluessel(d.hostname).toLowerCase()).filter(Boolean));

  // Geräte mit neuen IDs (auch für die Anschlüsse); Zuordnung alt → neu.
  const neuesGeraet = new Map(); const neuerAnschluss = new Map();
  let devices = project.devices;
  for (const d of kopie.devices) {
    const id = newId('d');
    const anschluesse = anschluesseVon(d).map((a) => {
      const neu = newId('a');
      neuerAnschluss.set(a.id, neu);
      const netz = netzNach.get(a.netz);
      const frei = (raumNetz, ip) => {
        const k = adresse(raumNetz, ip);
        if (k && ips.has(k)) { bericht.ipsGeleert += 1; return ''; }
        if (k) ips.add(k);
        return ip;
      };
      const kopiert = { ...a, id: neu, ip: frei(netz, a.ip) };
      if (a.netz) kopiert.netz = netz;
      if (a.ipAussen) kopiert.ipAussen = frei('', a.ipAussen);
      return kopiert;
    });
    const host = schluessel(d.hostname).toLowerCase();
    const hostname = host && hostnamen.has(host) ? '' : (d.hostname ?? '');
    if (host && !hostname) bericht.hostnamenGeleert += 1; else if (host) hostnamen.add(host);
    const name = devices.some((x) => x.name === d.name) ? neuerName(devices, d) : d.name;
    devices = [...devices, mitSpiegel({ ...d, id, name, hostname, x: d.x + dx, y: d.y + dy, anschluesse })];
    neuesGeraet.set(d.id, id);
    bericht.geraete += 1;
  }

  // Partner: dasselbe Gerät (gleiche ID) oder eines gleichen Namens; Anschluss gleicher ID, sonst
  // gleicher Bezeichnung, sonst der erste.
  const partnerZiel = new Map();
  for (const pd of kopie.partner) {
    const ziel = vorhanden.get(pd.id) ?? project.devices.find((d) => d.name === pd.name);
    if (!ziel) continue;
    const liste = anschluesseVon(ziel);
    const anschluss = (a) => (liste.some((x) => x.id === a) ? a
      : (liste.find((x) => x.name === anschluesseVon(pd).find((y) => y.id === a)?.name) ?? liste[0]).id);
    partnerZiel.set(pd.id, { id: ziel.id, anschluss });
  }
  const ende = (id, anschluss) => {
    if (neuesGeraet.has(id)) return { id: neuesGeraet.get(id), anschluss: neuerAnschluss.get(anschluss) };
    const p = partnerZiel.get(id);
    return p ? { id: p.id, anschluss: p.anschluss(anschluss) } : null;
  };

  // Farben der Verwendungen, die die Anlage noch nicht kennt, mitnehmen.
  let p = gleicheNetzeAb({ ...project, devices, zweckFarben: { ...kopie.zweckFarben, ...project.zweckFarben } });
  for (const c of kopie.connections) {
    const von = ende(c.von, c.vonAnschluss); const nach = ende(c.nach, c.nachAnschluss);
    const r = von && nach ? addConnection(p, { von: von.id, nach: nach.id, vonAnschluss: von.anschluss, nachAnschluss: nach.anschluss, port: c.port, protokoll: c.protokoll, zweck: c.zweck, bemerkung: c.bemerkung }) : null;
    if (!r || r.error) { bericht.weggelassen += 1; continue; }
    p = r.project;
    bericht.verbindungen += 1;
  }
  // Nur Farben behalten, deren Verwendung es jetzt in der Anlage gibt.
  const genutzt = new Set(p.connections.map((c) => schluessel(c.zweck)));
  p = { ...p, zweckFarben: Object.fromEntries(Object.entries(p.zweckFarben).filter(([z]) => genutzt.has(z) || z in (project.zweckFarben ?? {}))) };
  return { project: p, ids: [...neuesGeraet.values()], bericht };
}

// Duplizieren = kopieren und sofort einfügen (gleiche Regeln, ein Schritt).
export const dupliziere = (project, ids) => {
  const kopie = kopiere(project, ids);
  return kopie ? fuegeEin(project, leseKopie(JSON.stringify(kopie))) : { error: tr('Das Gerät gibt es nicht mehr.', 'The device no longer exists.') };
};

// Kurzer lesbarer Text derselben Geräte – für Excel, Editor, Mail (Tab-getrennt).
export function alsText(kopie) {
  const zeilen = [tr(['Name', 'Typ', 'Hostname', 'Anschluss', 'IP', 'Zone', 'Bemerkung'], ['Name', 'Type', 'Host name', 'Interface', 'IP', 'Zone', 'Comment'])];
  for (const d of kopie.devices) for (const a of anschluesseVon(d)) zeilen.push([d.name, d.typ, d.hostname, a.name, ipMitPraefix({ ...a, maske: null }), a.zone, d.bemerkung]);
  return zeilen.map((z) => z.map((f) => String(f ?? '').replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\r\n');
}
