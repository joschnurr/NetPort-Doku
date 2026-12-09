// Automatische Anordnung der Geräte auf dem Blatt. Jede Art liefert neue Positionen; die
// Oberfläche übernimmt sie als EINEN Schritt (Strg+Z stellt die alte Anordnung wieder her).
// Datenfluss-Anordnungen rechnet dagre (geschichteter Graph: Quellen vorn, Ziele hinten).
import dagre from '@dagrejs/dagre';
import { geraetRechteck, gruppiereVerbindungen, GERAET_BREITE } from './geometry.js';

export const ANORDNUNGEN = [
  ['fluss-lr', 'Datenfluss links → rechts'],
  ['fluss-ob', 'Datenfluss oben → unten'],
  ['zonen', 'Nach Zonen (Spalten)'],
  ['raster', 'Raster (nach Typ)'],
  ['kreis', 'Kreis'],
];

const RAND = 40;
const RASTER = 10;
const raster = (v) => Math.round(v / RASTER) * RASTER;
const vergleich = (a, b) => String(a).localeCompare(String(b), 'de', { sensitivity: 'base', numeric: true });
const nachTypUndName = (a, b) => vergleich(a.typ, b.typ) || vergleich(a.name, b.name);

// Datenfluss: je Gerätepaar und Richtung eine Kante; die Beschriftungsbreite fließt als
// Kantenlabel ein, damit zwischen den Schichten Platz für „102, 443/TCP“ bleibt.
function fluss(project, rankdir) {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir, nodesep: rankdir === 'LR' ? 30 : 50, ranksep: rankdir === 'LR' ? 90 : 70, edgesep: 20, marginx: RAND, marginy: RAND });
  g.setDefaultEdgeLabel(() => ({}));
  for (const d of [...project.devices].sort(nachTypUndName)) {
    const r = geraetRechteck(d);
    g.setNode(d.id, { width: r.w, height: r.h });
  }
  for (const k of gruppiereVerbindungen(project)) {
    if (g.hasNode(k.von) && g.hasNode(k.nach)) g.setEdge(k.von, k.nach, { width: k.label.length * 6.6 + 8, height: 18, labelpos: 'c' });
  }
  dagre.layout(g);
  return Object.fromEntries(g.nodes().map((id) => {
    const n = g.node(id);
    return [id, { x: n.x - n.width / 2, y: n.y - n.height / 2 }];
  }));
}

// Spalten je Zone (alphabetisch, „ohne Zone“ zuletzt), darin nach Typ und Name gestapelt.
function zonen(project) {
  const spalten = new Map();
  for (const d of project.devices) {
    const z = d.zone.trim();
    if (!spalten.has(z)) spalten.set(z, []);
    spalten.get(z).push(d);
  }
  const reihenfolge = [...spalten.keys()].sort((a, b) => (!a) - (!b) || vergleich(a, b));
  const pos = {};
  reihenfolge.forEach((z, i) => {
    let y = RAND;
    for (const d of spalten.get(z).sort(nachTypUndName)) {
      pos[d.id] = { x: RAND + i * (GERAET_BREITE + 120), y };
      y += geraetRechteck(d).h + 40;
    }
  });
  return pos;
}

function rasterAnordnung(project) {
  const devices = [...project.devices].sort(nachTypUndName);
  const spalten = Math.max(1, Math.ceil(Math.sqrt(devices.length * 1.5)));
  const pos = {};
  let y = RAND;
  for (let i = 0; i < devices.length; i += spalten) {
    const zeile = devices.slice(i, i + spalten);
    zeile.forEach((d, j) => { pos[d.id] = { x: RAND + j * (GERAET_BREITE + 80), y }; });
    y += Math.max(...zeile.map((d) => geraetRechteck(d).h)) + 70;
  }
  return pos;
}

// Kreis: Reihenfolge wie beim Datenfluss (verbundene Geräte liegen nah beieinander),
// Umfang so groß, dass sich die Kästen nicht berühren.
function kreis(project) {
  const n = project.devices.length;
  if (n === 1) return { [project.devices[0].id]: { x: RAND, y: RAND } };
  const ordnung = fluss(project, 'LR');
  const devices = [...project.devices].sort((a, b) => ordnung[a.id].x - ordnung[b.id].x || ordnung[a.id].y - ordnung[b.id].y);
  const radius = Math.max(160, (n * (GERAET_BREITE + 50)) / (2 * Math.PI));
  const pos = {};
  devices.forEach((d, i) => {
    const w = (2 * Math.PI * i) / n - Math.PI / 2;
    const r = geraetRechteck(d);
    pos[d.id] = { x: radius * 1.3 * Math.cos(w) - r.w / 2, y: radius * Math.sin(w) - r.h / 2 };
  });
  return pos;
}

const ARTEN = { 'fluss-lr': (p) => fluss(p, 'LR'), 'fluss-ob': (p) => fluss(p, 'TB'), zonen, raster: rasterAnordnung, kreis };

// Neue Positionen {id: {x, y}}, auf das Raster gerundet und links oben bei RAND beginnend.
export function berechneAnordnung(project, art) {
  const fn = ARTEN[art];
  if (!fn) throw new Error(`Unbekannte Anordnung „${art}“.`);
  if (!project.devices.length) return {};
  const pos = fn(project);
  const x0 = Math.min(...Object.values(pos).map((p) => p.x));
  const y0 = Math.min(...Object.values(pos).map((p) => p.y));
  return Object.fromEntries(Object.entries(pos).map(([id, p]) => [id, { x: raster(p.x - x0 + RAND), y: raster(p.y - y0 + RAND) }]));
}

export function ordneAn(project, art) {
  const pos = berechneAnordnung(project, art);
  const geaendert = project.devices.some((d) => pos[d.id] && (pos[d.id].x !== d.x || pos[d.id].y !== d.y));
  if (!geaendert) return project;
  return { ...project, devices: project.devices.map((d) => (pos[d.id] ? { ...d, ...pos[d.id] } : d)) };
}
