// Automatische Anordnung der Geräte auf dem Blatt. Jede Art liefert neue Positionen; die
// Oberfläche übernimmt sie als EINEN Schritt (Strg+Z stellt die alte Anordnung wieder her).
// Datenfluss-Anordnungen rechnet dagre (geschichteter Graph: Quellen vorn, Ziele hinten).
//
// Gruppen: Geräte gleicher Zone bzw. gleichen Zwecks stehen räumlich zusammen, in einer
// frei wählbaren Reihenfolge. Der Zweck eines Geräts ist der häufigste Zweck seiner
// Verbindungen (ein- und ausgehend). Wahl und Reihenfolge stehen im Projekt
// (project.anordnung, Zusatzfeld ohne neue formatVersion) und werden mitgespeichert.
import dagre from '@dagrejs/dagre';
import { geraetRechteck, gruppiereVerbindungen, GERAET_BREITE } from './geometry.js';
import { zweckListe, zweckFarbe } from './zwecke.js';
import { zeigtBemerkung } from './darstellung.js';
import { tr } from './sprache.js';

export const ANORDNUNGEN = [
  ['fluss-lr', tr('Datenfluss links → rechts', 'Data flow left → right')],
  ['fluss-ob', tr('Datenfluss oben → unten', 'Data flow top → bottom')],
  ['spalten', tr('Spalten je Gruppe', 'Columns per group')],
  ['raster', tr('Raster (nach Typ)', 'Grid (by type)')],
  ['kreis', tr('Kreis', 'Circle')],
];

export const GRUPPIERUNGEN = [
  ['keine', tr('Ohne Gruppen', 'No groups')],
  ['zone', tr('Gruppen nach Zone', 'Groups by zone')],
  ['zweck', tr('Gruppen nach Verwendung', 'Groups by purpose')],
];

// Linienarten der Pfeile; ohne (oder mit unbekannter) Angabe gilt LINIEN_STANDARD.
export const LINIEN_ARTEN = [
  ['gerade', tr('Gerade', 'Straight')],
  ['eckig', tr('Rechtwinklig', 'Right-angled')],
  ['rund', tr('Rechtwinklig, Ecken abgerundet', 'Right-angled, rounded corners')],
  ['schwung', tr('Geschwungen', 'Curved')],
];
export const LINIEN_STANDARD = 'schwung'; // bis 0.16: 'gerade'
// Knickabstand: so weit läuft eine Linie gerade aus dem Gerät, bevor sie abbiegt. Unter 12 läge
// der Knick im Ausweichrand des eigenen Geräts (linienfuehrung.js ABSTAND). Radius: abgerundete Ecken.
export const LINIEN_WERTE = {
  knick: { standard: 24, min: 12, max: 80 },
  radius: { standard: 10, min: 2, max: 40 },
};
const linienWert = (v, k) => (Number.isInteger(v) && v >= LINIEN_WERTE[k].min && v <= LINIEN_WERTE[k].max ? v : LINIEN_WERTE[k].standard);

const RAND = 40;
const RASTER = 10;
// Einstellbare Abstände (Pixel auf dem Blatt) mit Standard und erlaubtem Bereich.
export const ABSTAENDE = {
  gruppenAbstand: { standard: 80, min: 20, max: 400 }, // zwischen zwei Gruppen
  rahmenRand: { standard: 14, min: 4, max: 80 }, // vom Gerät bis zum Gruppenrahmen
};
export const RAHMEN_TITEL = 20;
// Wirksamer Abstand zwischen Gruppen: mit Rahmen mindestens so groß, dass sich zwei Rahmen
// samt Titel nicht berühren (sonst gälte ein zu kleiner Wert und die Rahmen überlappten).
const luecke = (wahl) => Math.max(wahl.gruppenAbstand, wahl.rahmen ? 2 * wahl.rahmenRand + RAHMEN_TITEL + 20 : 0);
const abstand = (v, k) => (Number.isInteger(v) && v >= ABSTAENDE[k].min && v <= ABSTAENDE[k].max ? v : ABSTAENDE[k].standard);
const raster = (v) => Math.round(v / RASTER) * RASTER;
// Box eines Geräts, wie sie auf dem Blatt steht (mit Bemerkung, wenn die Anlage sie zeigt).
const box = (project) => (d) => geraetRechteck(d, zeigtBemerkung(project));
// Breiteste Box (Boxen wachsen mit langem Text) – Raster, Spalten und Kreis rechnen damit.
const breiteste = (project) => Math.max(GERAET_BREITE, ...project.devices.map((d) => box(project)(d).w));
const vergleich = (a, b) => String(a).localeCompare(String(b), 'de', { sensitivity: 'base', numeric: true });
const nachTypUndName = (a, b) => vergleich(a.typ, b.typ) || vergleich(a.name, b.name);
const textListe = (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string').map((x) => x.trim()))] : []);

// Wirksame Wahl: fehlende oder unbekannte Werte fallen auf den Standard zurück.
export function anordnungsWahl(project) {
  const a = project.anordnung ?? {};
  return {
    art: ANORDNUNGEN.some(([k]) => k === a.art) ? a.art : 'fluss-lr',
    gruppe: GRUPPIERUNGEN.some(([k]) => k === a.gruppe) ? a.gruppe : 'keine',
    reihenfolge: { zone: textListe(a.reihenfolge?.zone), zweck: textListe(a.reihenfolge?.zweck) },
    rahmen: a.rahmen === true,
    linien: LINIEN_ARTEN.some(([k]) => k === a.linien) ? a.linien : LINIEN_STANDARD,
    knick: linienWert(a.knick, 'knick'),
    radius: linienWert(a.radius, 'radius'),
    auffaechern: a.auffaechern === true,
    seitlich: a.seitlich !== false, // Pfeile links ein, rechts aus – auch bei Geräten mit einem Anschluss (seit 0.8.2)
    gruppenAbstand: abstand(a.gruppenAbstand, 'gruppenAbstand'),
    rahmenRand: abstand(a.rahmenRand, 'rahmenRand'),
  };
}

// Aus einer Datei lesen: nur bekannte Felder; fehlt das Feld, bleibt es weg (= Standard).
export function leseAnordnung(daten) {
  if (!daten || typeof daten !== 'object' || Array.isArray(daten)) return undefined;
  return anordnungsWahl({ anordnung: daten });
}

// Reihenfolge der Gruppen: zuerst wie gewünscht, dann übrige alphabetisch, „ohne“ ('')
// zuletzt – außer es steht ausdrücklich in der Wunschliste.
function ordneGruppen(vorhanden, wunsch) {
  const da = new Set(vorhanden);
  const vorne = wunsch.filter((g) => da.has(g));
  const rest = vorhanden.filter((g) => !vorne.includes(g)).sort((a, b) => (!a) - (!b) || vergleich(a, b));
  return [...vorne, ...rest];
}

// Häufigster Zweck je Gerät ('' ohne Zweck); bei Gleichstand gewinnt der in der Reihenfolge frühere.
export function hauptzwecke(project, wunsch = anordnungsWahl(project).reihenfolge.zweck) {
  const rang = new Map(ordneGruppen(zweckListe(project), wunsch).map((z, i) => [z, i]));
  const zaehler = new Map(project.devices.map((d) => [d.id, new Map()]));
  for (const c of project.connections) {
    const z = String(c.zweck ?? '').trim();
    if (!z) continue;
    for (const id of new Set([c.von, c.nach])) {
      const m = zaehler.get(id);
      if (m) m.set(z, (m.get(z) ?? 0) + 1);
    }
  }
  return new Map([...zaehler].map(([id, m]) => [id, [...m].sort((a, b) => b[1] - a[1] || rang.get(a[0]) - rang.get(b[0]))[0]?.[0] ?? '']));
}

// {gruppeVon: Map(id → Gruppe), gruppen: [vorhandene Gruppen in Reihenfolge]}.
export function gruppen(project, nach, wahl = anordnungsWahl(project)) {
  let gruppeVon;
  if (nach === 'zone') gruppeVon = new Map(project.devices.map((d) => [d.id, String(d.zone ?? '').trim()]));
  else if (nach === 'zweck') gruppeVon = hauptzwecke(project, wahl.reihenfolge.zweck);
  else gruppeVon = new Map(project.devices.map((d) => [d.id, '']));
  return { gruppeVon, gruppen: ordneGruppen([...new Set(gruppeVon.values())], wahl.reihenfolge[nach] ?? []) };
}

// dagre-Lauf: Mittelpunkt und Größe je Gerät.
function flussRoh(project, rankdir) {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir, nodesep: rankdir === 'LR' ? 30 : 50, ranksep: rankdir === 'LR' ? 90 : 70, edgesep: 20, marginx: RAND, marginy: RAND });
  g.setDefaultEdgeLabel(() => ({}));
  for (const d of [...project.devices].sort(nachTypUndName)) {
    const r = box(project)(d);
    g.setNode(d.id, { width: r.w, height: r.h });
  }
  for (const k of gruppiereVerbindungen(project)) {
    if (g.hasNode(k.von) && g.hasNode(k.nach)) g.setEdge(k.von, k.nach, { width: k.label.length * 6.6 + 8, height: 18, labelpos: 'c' });
  }
  dagre.layout(g);
  return Object.fromEntries(g.nodes().map((id) => [id, g.node(id)]));
}

// Datenfluss. Mit Gruppen bleiben die Stufen (Spalten bei LR, Zeilen bei TB) wie im ganzen
// Graphen; quer dazu bekommt jede Gruppe ein eigenes Band – bei LR untereinander, bei TB
// nebeneinander. So bleibt die Flussrichtung auch über Gruppengrenzen hinweg erhalten.
function fluss(project, rankdir, gr, wahl) {
  const roh = flussRoh(project, rankdir);
  if (gr.gruppen.length <= 1) {
    return Object.fromEntries(Object.entries(roh).map(([id, n]) => [id, { x: n.x - n.width / 2, y: n.y - n.height / 2 }]));
  }
  const lr = rankdir === 'LR';
  const stufe = (n) => Math.round(lr ? n.x : n.y);
  const quer = (n) => (lr ? n.y : n.x);
  const querGroesse = (n) => (lr ? n.height : n.width);
  const abstand = lr ? 30 : 50;
  const pos = {};
  let band = RAND;
  for (const gruppe of gr.gruppen) {
    const stufen = new Map();
    for (const d of project.devices) {
      if (gr.gruppeVon.get(d.id) !== gruppe) continue;
      const k = stufe(roh[d.id]);
      if (!stufen.has(k)) stufen.set(k, []);
      stufen.get(k).push(d.id);
    }
    let tiefe = 0;
    for (const [k, ids] of stufen) {
      ids.sort((a, b) => quer(roh[a]) - quer(roh[b]));
      let q = band;
      for (const id of ids) {
        const n = roh[id];
        pos[id] = lr ? { x: k - n.width / 2, y: q } : { x: q, y: k - n.height / 2 };
        q += querGroesse(n) + abstand;
      }
      tiefe = Math.max(tiefe, q - abstand - band);
    }
    band += tiefe + luecke(wahl);
  }
  return pos;
}

// Eine Spalte je Gruppe (ohne Gruppierung: je Zone), darin nach Typ und Name gestapelt.
function spalten(project, gr, wahl) {
  const g = wahl.gruppe === 'keine' ? gruppen(project, 'zone', wahl) : gr;
  const pos = {};
  g.gruppen.forEach((gruppe, i) => {
    let y = RAND;
    for (const d of project.devices.filter((x) => g.gruppeVon.get(x.id) === gruppe).sort(nachTypUndName)) {
      pos[d.id] = { x: RAND + i * (breiteste(project) + luecke(wahl) + 40), y };
      y += box(project)(d).h + 40;
    }
  });
  return pos;
}

// Raster nach Typ und Name; jede Gruppe beginnt eine neue Zeile.
function rasterAnordnung(project, gr, wahl) {
  const spaltenZahl = Math.max(1, Math.ceil(Math.sqrt(project.devices.length * 1.5)));
  const pos = {};
  let y = RAND;
  for (const gruppe of gr.gruppen) {
    const devices = project.devices.filter((d) => gr.gruppeVon.get(d.id) === gruppe).sort(nachTypUndName);
    for (let i = 0; i < devices.length; i += spaltenZahl) {
      const zeile = devices.slice(i, i + spaltenZahl);
      zeile.forEach((d, j) => { pos[d.id] = { x: RAND + j * (breiteste(project) + 80), y }; });
      y += Math.max(...zeile.map((d) => box(project)(d).h)) + 70;
    }
    y += luecke(wahl) - 50;
  }
  return pos;
}

// Kreis: Reihenfolge wie beim Datenfluss (verbundene Geräte liegen nah beieinander), mit
// Gruppen zuerst nach Gruppe – jede Gruppe bildet einen zusammenhängenden Bogen.
function kreis(project, gr) {
  const n = project.devices.length;
  if (n === 1) return { [project.devices[0].id]: { x: RAND, y: RAND } };
  const ordnung = flussRoh(project, 'LR');
  const rang = new Map(gr.gruppen.map((g, i) => [g, i]));
  const devices = [...project.devices].sort((a, b) => rang.get(gr.gruppeVon.get(a.id)) - rang.get(gr.gruppeVon.get(b.id))
    || ordnung[a.id].x - ordnung[b.id].x || ordnung[a.id].y - ordnung[b.id].y);
  const radius = Math.max(160, (n * (breiteste(project) + 50)) / (2 * Math.PI));
  const pos = {};
  devices.forEach((d, i) => {
    const w = (2 * Math.PI * i) / n - Math.PI / 2;
    const r = box(project)(d);
    pos[d.id] = { x: radius * 1.3 * Math.cos(w) - r.w / 2, y: radius * Math.sin(w) - r.h / 2 };
  });
  return pos;
}

const ARTEN = {
  'fluss-lr': (p, gr, wahl) => fluss(p, 'LR', gr, wahl),
  'fluss-ob': (p, gr, wahl) => fluss(p, 'TB', gr, wahl),
  spalten,
  raster: rasterAnordnung,
  kreis,
};

// Neue Positionen {id: {x, y}}, auf das Raster gerundet und links oben bei RAND beginnend.
// wahl: {gruppe, reihenfolge} (einzeln optional); sonst gilt die im Projekt gespeicherte.
export function berechneAnordnung(project, art, wahl = {}) {
  const fn = ARTEN[art];
  if (!fn) throw new Error(`Unbekannte Anordnung „${art}“.`);
  if (!project.devices.length) return {};
  const alt = anordnungsWahl(project);
  const voll = { ...alt, ...wahl, reihenfolge: { ...alt.reihenfolge, ...wahl.reihenfolge } };
  const pos = fn(project, gruppen(project, voll.gruppe, voll), voll);
  const x0 = Math.min(...Object.values(pos).map((p) => p.x));
  const y0 = Math.min(...Object.values(pos).map((p) => p.y));
  return Object.fromEntries(Object.entries(pos).map(([id, p]) => [id, { x: raster(p.x - x0 + RAND), y: raster(p.y - y0 + RAND) }]));
}

// Übernimmt eine geänderte Wahl (art, gruppe, reihenfolge – jeweils optional) ins Projekt
// und ordnet damit an. Gibt dasselbe Objekt zurück, wenn sich nichts ändert.
export function waehleAnordnung(project, aenderung = {}) {
  const alt = anordnungsWahl(project);
  const wahl = { ...alt, ...aenderung, reihenfolge: { ...alt.reihenfolge, ...aenderung.reihenfolge } };
  const pos = berechneAnordnung(project, wahl.art, wahl);
  const wahlGeaendert = JSON.stringify(wahl) !== JSON.stringify(project.anordnung ?? null);
  const lageGeaendert = project.devices.some((d) => pos[d.id] && (pos[d.id].x !== d.x || pos[d.id].y !== d.y));
  if (!wahlGeaendert && !lageGeaendert) return project;
  return {
    ...project,
    anordnung: wahl,
    devices: lageGeaendert ? project.devices.map((d) => (pos[d.id] ? { ...d, ...pos[d.id] } : d)) : project.devices,
  };
}

export const ordneAn = (project, art) => waehleAnordnung(project, { art });

// Rahmen mit Beschriftung um jede Gruppe (optional, project.anordnung.rahmen). Sie werden aus
// den aktuellen Positionen berechnet und wandern beim Verschieben mit; die Gruppe „ohne“
// bekommt keinen Rahmen. Platz: Die Abstände der gruppierten Anordnungen lassen Raum dafür.
export function gruppenRahmen(project) {
  const wahl = anordnungsWahl(project);
  if (!wahl.rahmen || wahl.gruppe === 'keine' || !project.devices.length) return [];
  const gr = gruppen(project, wahl.gruppe, wahl);
  return gr.gruppen.filter(Boolean).map((gruppe) => {
    const r = project.devices.filter((d) => gr.gruppeVon.get(d.id) === gruppe).map(box(project));
    const x = Math.min(...r.map((q) => q.x)) - wahl.rahmenRand;
    const y = Math.min(...r.map((q) => q.y)) - wahl.rahmenRand - RAHMEN_TITEL;
    return {
      gruppe, x, y,
      w: Math.max(...r.map((q) => q.x + q.w)) + wahl.rahmenRand - x,
      h: Math.max(...r.map((q) => q.y + q.h)) + wahl.rahmenRand - y,
      farbe: wahl.gruppe === 'zweck' ? zweckFarbe(project, gruppe) : null,
    };
  });
}

// Alles, was auf dem Blatt Platz braucht (Geräte und Rahmen) – für „einpassen“ und das Bild.
export const belegteRechtecke = (project) => [...project.devices.map(box(project)), ...gruppenRahmen(project)];

// Rahmen ein-/ausschalten, ohne neu anzuordnen.
export function setzeGruppenRahmen(project, an) {
  const wahl = anordnungsWahl(project);
  if (wahl.rahmen === an && project.anordnung) return project;
  return { ...project, anordnung: { ...wahl, rahmen: an } };
}

// Pfeile im selben Gang nebeneinander auffächern (nur bei rechtwinkligen Linien wirksam).
export function setzeAuffaechern(project, an) {
  const wahl = anordnungsWahl(project);
  if (wahl.auffaechern === an && project.anordnung) return project;
  return { ...project, anordnung: { ...wahl, auffaechern: an } };
}

// Pfeile bei allen Geräten links ankommen und rechts abgehen lassen (aus: nur bei Geräten mit
// mehreren Anschlüssen, sonst günstigste Seite).
export function setzeSeitlich(project, an) {
  const wahl = anordnungsWahl(project);
  if (wahl.seitlich === an && project.anordnung) return project;
  return { ...project, anordnung: { ...wahl, seitlich: an } };
}

// Linienführung der Pfeile: 'gerade' (auch schräg) oder 'eckig' (rechtwinklig mit Ecken).
export function setzeLinien(project, linien) {
  const wahl = anordnungsWahl(project);
  if (wahl.linien === linien && project.anordnung) return project;
  return { ...project, anordnung: { ...wahl, linien } };
}

// Alles, was die Pfeile betrifft, auf einmal (Dialog „Verbindungslinien“): linien, knick, radius,
// auffaechern, seitlich. Unverändert → dasselbe Objekt.
export function setzeLinienWahl(project, aenderung) {
  const wahl = anordnungsWahl(project);
  const neu = anordnungsWahl({ anordnung: { ...wahl, ...aenderung } });
  const gleich = ['linien', 'knick', 'radius', 'auffaechern', 'seitlich'].every((k) => neu[k] === wahl[k]);
  if (gleich && project.anordnung) return project;
  return { ...project, anordnung: neu };
}

// Auffächern wirkt nur, wo die Linien in Gängen laufen: rechtwinklig, auch mit runden Ecken.
export const faechertAuf = (wahl) => wahl.auffaechern && (wahl.linien === 'eckig' || wahl.linien === 'rund');
