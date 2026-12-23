// Netze einer Anlage (seit 0.15): project.netze = [{ id, name, adresse, praefix, gateway, vlan, zone }].
// Ein Anschluss wählt sein Netz über netz (ID). Das Netz ist führend: Maske und Zone stehen am
// Anschluss nur als Kopie (gleicheNetzeAb) – so laufen alle Stellen, die nur Anschlüsse kennen,
// unverändert, und ältere Versionen zeigen die Werte weiter an. Zwei Netze dürfen denselben Bereich
// haben (baugleiche Maschinen). Eine Anlage ohne Netze hat kein Feld netze. Rein und ohne DOM.
import { newId } from './ids.js';
import { ipZahl, zahlAlsIp, maskeAusPraefix, praefixAusEingabe, normalisiereGateway, netzInfo } from './netz.js';
import { anschluesseVon, mitSpiegel } from './anschluesse.js';
import { tr } from './sprache.js';

export const FEHLER_NETZE = {
  NAME: tr('Ein Netz braucht einen Namen.', 'A network needs a name.'),
  DOPPELT: (n) => tr(`Ein Netz „${n}“ gibt es schon.`, `A network “${n}” already exists.`),
  BEREICH: tr('Ungültiger Bereich – bitte mit Präfix oder Maske eingeben, z. B. 10.10.20.0/24.', 'Invalid range – please enter it with prefix or mask, e.g. 10.10.20.0/24.'),
  GATEWAY: tr('Das Gateway liegt nicht im Bereich des Netzes.', 'The gateway is not within the network range.'),
  VLAN: tr('Ungültiges VLAN – erlaubt sind ganze Zahlen von 1 bis 4094.', 'Invalid VLAN – use a whole number from 1 to 4094.'),
};

const sauber = (s) => String(s ?? '').trim();
const klein = (s) => sauber(s).toLowerCase();
const vergleich = (a, b) => String(a).localeCompare(String(b), 'de', { sensitivity: 'base', numeric: true });

export const netzeVon = (project) => project?.netze ?? [];
export const netzVon = (project, id) => (id ? netzeVon(project).find((n) => n.id === id) : undefined);
export const netzMitNamen = (project, name) => netzeVon(project).find((n) => klein(n.name) === klein(name));
export const bereichText = (n) => `${n.adresse}/${n.praefix}`;
export const imBereich = (netz, ip) => {
  const z = ipZahl(ip);
  return z !== null && netzInfo({ ip, maske: netz.praefix }).netz === bereichText(netz);
};

// „10.10.20.5/24“ oder „10.10.20.0 255.255.255.0“ → { adresse, praefix } oder { error }.
export function leseBereich(text) {
  const m = /^([\d.]+)\s*(?:\/|\s)\s*([\d.]+)$/.exec(sauber(text));
  const z = m && ipZahl(m[1]);
  const p = m && praefixAusEingabe(m[2]);
  if (!m || z === null || p.error || !p.praefix) return { error: FEHLER_NETZE.BEREICH };
  return { adresse: zahlAlsIp((z & ipZahl(maskeAusPraefix(p.praefix))) >>> 0), praefix: p.praefix };
}

// Felder eines Netzes prüfen → fertiges Netz (ohne ID) oder { error }.
function pruefeNetz(project, f, id) {
  const name = sauber(f.name);
  if (!name) return { error: FEHLER_NETZE.NAME };
  if (netzeVon(project).some((n) => n.id !== id && klein(n.name) === klein(name))) return { error: FEHLER_NETZE.DOPPELT(name) };
  const b = leseBereich(f.bereich ?? `${f.adresse}/${f.praefix}`);
  if (b.error) return b;
  const g = normalisiereGateway(f.gateway);
  if (g.error) return g;
  if (g.gateway && !imBereich(b, g.gateway)) return { error: FEHLER_NETZE.GATEWAY };
  const vlan = sauber(f.vlan);
  if (vlan && !(/^\d+$/.test(vlan) && Number(vlan) >= 1 && Number(vlan) <= 4094)) return { error: FEHLER_NETZE.VLAN };
  return { name, ...b, gateway: g.gateway, vlan: vlan ? Number(vlan) : null, zone: sauber(f.zone) };
}

// Anschlüsse an die Netze angleichen: unbekannte Netze fallen weg, Maske und (falls das Netz eine
// hat) Zone kommen vom Netz. Unverändert → dasselbe Objekt.
export function gleicheNetzeAb(project) {
  const nach = new Map(netzeVon(project).map((n) => [n.id, n]));
  let geaendert = false;
  const devices = project.devices.map((d) => {
    let anders = false;
    const liste = anschluesseVon(d).map((a) => {
      if (!('netz' in a)) return a;
      const n = nach.get(a.netz);
      if (n && a.maske === n.praefix && (!n.zone || a.zone === n.zone)) return a;
      anders = true;
      const { netz, ...rest } = a;
      return n ? { ...a, maske: n.praefix, zone: n.zone || a.zone } : rest;
    });
    if (!anders) return d;
    geaendert = true;
    return mitSpiegel({ ...d, anschluesse: liste });
  });
  return geaendert ? { ...project, devices } : project;
}

const mitNetzliste = (project, netze) => {
  const { netze: _alt, ...rest } = project;
  return gleicheNetzeAb({ ...rest, ...(netze.length ? { netze } : {}) });
};

// felder: name, bereich (Text) oder adresse/praefix, gateway, vlan, zone.
export function neuesNetz(project, felder) {
  const n = pruefeNetz(project, felder);
  if (n.error) return n;
  const id = newId('n');
  return { project: mitNetzliste(project, [...netzeVon(project), { id, ...n }]), id };
}

// Alle Anschlüsse eines Netzes ändern: fn(anschluss, gerät) → Anschluss.
function anschluesseIn(project, netzId, fn) {
  return { ...project, devices: project.devices.map((d) => {
    if (!anschluesseVon(d).some((a) => a.netz === netzId)) return d;
    return mitSpiegel({ ...d, anschluesse: anschluesseVon(d).map((a) => (a.netz === netzId ? fn(a, d) : a)) });
  }) };
}

export function aendereNetz(project, id, patch) {
  const alt = netzVon(project, id);
  if (!alt) return project;
  const basis = 'bereich' in patch ? { ...alt, adresse: undefined } : alt;
  const n = pruefeNetz(project, { ...basis, ...patch }, id);
  if (n.error) return n;
  const neu = { id, ...n };
  if (Object.keys(neu).every((k) => neu[k] === alt[k])) return project;
  // Das Gateway darf am Anschluss abweichen: nur wer noch das alte hat, bekommt das neue.
  const p = neu.gateway !== alt.gateway && alt.gateway
    ? anschluesseIn(project, id, (a) => (a.gateway === alt.gateway ? { ...a, gateway: neu.gateway } : a)) : project;
  return mitNetzliste(p, netzeVon(p).map((x) => (x.id === id ? neu : x)));
}

export const loescheNetz = (project, id) => (netzVon(project, id) ? mitNetzliste(project, netzeVon(project).filter((n) => n.id !== id)) : project);

// Gateway beim Wechsel des Netzes: leer oder das des alten Netzes → das des neuen, sonst wie es ist.
export const gatewayBeiWechsel = (gateway, alt, neu) => (neu && (!sauber(gateway) || (alt?.gateway && sauber(gateway) === alt.gateway)) ? neu.gateway : gateway);

export function ordneNetzZu(project, geraetId, anschlussId, netzId) {
  const neu = netzVon(project, netzId);
  const devices = project.devices.map((d) => (d.id !== geraetId ? d : mitSpiegel({ ...d, anschluesse: anschluesseVon(d).map((a) => (a.id !== anschlussId ? a
    : { ...a, netz: neu?.id ?? '', gateway: gatewayBeiWechsel(a.gateway, netzVon(project, a.netz), neu) })) })));
  return gleicheNetzeAb({ ...project, devices });
}

export const anzahlImNetz = (project, id) => project.devices.reduce((n, d) => n + anschluesseVon(d).filter((a) => a.netz === id).length, 0);

// ---- Ausgaben und Vorschläge ----------------------------------------------------------------

export const INTERN = tr('intern', 'internal');

// „Server → Maschine 1“, im selben Netz „intern“, leer ohne Netzangabe auf einer Seite.
export function netzuebergang(project, von, nach) {
  const a = netzVon(project, von.netz); const b = netzVon(project, nach.netz);
  if (!a || !b) return '';
  return a.id === b.id ? INTERN : `${a.name} → ${b.name}`;
}

const haeufigstes = (werte) => {
  const n = new Map();
  for (const w of werte.filter(Boolean)) n.set(w, (n.get(w) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
};

// Netze aus den Adressen der Anschlüsse ohne Netz: je Bereich und Zone eines. Anschlüsse ohne Zone
// kommen zur Zone ihres Bereichs, wenn es genau eine gibt. Gibt es das Netz schon, wird nur zugeordnet.
// Ergebnis: [{ name, bereich, gateway, zone, vorhanden?, anschluesse: [{ geraet, anschluss }] }]
export function schlageNetzeVor(project) {
  const bereiche = new Map();
  for (const d of project.devices) {
    for (const a of anschluesseVon(d)) {
      const { netz } = netzInfo(a);
      if (a.netz || !netz || netz.endsWith('/0') || netz.endsWith('/32')) continue;
      if (!bereiche.has(netz)) bereiche.set(netz, new Map());
      const zonen = bereiche.get(netz);
      const k = klein(a.zone);
      if (!zonen.has(k)) zonen.set(k, { zone: sauber(a.zone), liste: [] });
      zonen.get(k).liste.push({ d, a });
    }
  }
  const vorschlaege = [];
  for (const [bereich, zonen] of bereiche) {
    const benannt = [...zonen.values()].filter((z) => z.zone);
    if (benannt.length === 1 && zonen.has('')) { benannt[0].liste.push(...zonen.get('').liste); zonen.delete(''); }
    for (const { zone, liste } of zonen.values()) {
      // Vorhandenes Netz: das mit derselben Zone, sonst eines ohne Widerspruch – wenn es eindeutig ist.
      const passend = netzeVon(project).filter((n) => bereichText(n) === bereich && (!zone || !n.zone || klein(n.zone) === klein(zone)));
      const da = passend.find((n) => klein(n.zone) === klein(zone)) ?? (passend.length === 1 ? passend[0] : undefined);
      vorschlaege.push({
        name: da?.name ?? (zone || bereich), bereich, zone: da?.zone ?? zone,
        gateway: haeufigstes(liste.map(({ a }) => a.gateway).filter((g) => imBereich(leseBereich(bereich), g))),
        ...(da ? { vorhanden: da.id } : {}), anschluesse: liste.map(({ d, a }) => ({ geraet: d.id, anschluss: a.id })),
      });
    }
  }
  // Eine Zone mit mehreren Bereichen: Bereich an den Namen, damit er eindeutig ist.
  const vergeben = (n, v) => vorschlaege.filter((x) => klein(x.name) === klein(n)).length > 1 || (!v.vorhanden && Boolean(netzMitNamen(project, n)));
  return vorschlaege.map((v) => (!v.vorhanden && vergeben(v.name, v) && v.name !== v.bereich ? { ...v, name: `${v.name} ${v.bereich}` } : v));
}

export function uebernehmeVorschlaege(project, liste) {
  let p = project;
  const ids = [];
  for (const v of liste) {
    if (v.vorhanden) { ids.push(v.vorhanden); continue; }
    const r = neuesNetz(p, v);
    if (r.error) return { error: `${sauber(v.name) || v.bereich}: ${r.error}` };
    p = r.project; ids.push(r.id);
  }
  for (const [i, v] of liste.entries()) for (const x of v.anschluesse) p = ordneNetzZu(p, x.geraet, x.anschluss, ids[i]);
  return p;
}

// Netze aus einer Datei: Ungültiges fällt weg. Ergebnis { netze, verworfen }.
export function leseNetze(roh) {
  let p = { devices: [], netze: [] };
  let verworfen = 0;
  const ids = new Set();
  for (const f of Array.isArray(roh) ? roh : []) {
    const n = f && typeof f === 'object' && typeof f.id === 'string' && f.id && !ids.has(f.id) ? pruefeNetz(p, f) : { error: true };
    if (n.error) { verworfen += 1; continue; }
    ids.add(f.id);
    p = { ...p, netze: [...p.netze, { id: f.id, ...n }] };
  }
  return { netze: p.netze, verworfen };
}
