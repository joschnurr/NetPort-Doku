// Geometrie fürs Blatt – rein und ohne DOM, damit sie in Node testbar bleibt.

export const GERAET_BREITE = 160;
const ZEILE = 16;
const RAND = 10;

// Ports kurz: „102, 443“, nur Nicht-TCP mit Protokoll („161/UDP“).
export const portKurz = (ports) => (ports ?? []).map((p) => (p.protokoll === 'TCP' ? p.port : `${p.port}/${p.protokoll}`)).join(', ');

// Textzeilen eines Geräts: Name, Typ, IP, Eingangsports (⇢), Ausgangsports (↗); leere entfallen.
export function geraetZeilen(d) {
  const ein = d.ports?.length ? `⇢ ${portKurz(d.ports)}` : '';
  const aus = d.ausgangsports?.length ? `↗ ${portKurz(d.ausgangsports)}` : '';
  return [d.name || '–', d.typ, d.ip, ein, aus].filter(Boolean);
}

export function geraetRechteck(d) {
  return { x: d.x, y: d.y, w: GERAET_BREITE, h: RAND * 2 + geraetZeilen(d).length * ZEILE };
}

// Eine Gruppe je geordnetem Paar (A→B und B→A getrennt); Beschriftung „102, 443/TCP“,
// bei gemischten Protokollen „102/TCP, 161/UDP“. `teile` zerlegt die Beschriftung je
// Verbindung (das Blatt macht jeden Port einzeln anklickbar), `suffix` ist das gemeinsame
// Protokoll dahinter: label === teile.map(text).join(', ') + suffix.
export function gruppiereVerbindungen(project) {
  const gruppen = new Map();
  for (const c of project.connections) {
    const k = `${c.von}\u0000${c.nach}`;
    if (!gruppen.has(k)) gruppen.set(k, { von: c.von, nach: c.nach, verbindungen: [] });
    gruppen.get(k).verbindungen.push(c);
  }
  return [...gruppen.values()].map(({ von, nach, verbindungen }) => {
    const v = [...verbindungen].sort((a, b) => a.port - b.port || a.protokoll.localeCompare(b.protokoll));
    const einProtokoll = new Set(v.map((c) => c.protokoll)).size === 1;
    const teile = v.map((c) => ({ id: c.id, text: einProtokoll ? String(c.port) : `${c.port}/${c.protokoll}` }));
    const suffix = einProtokoll ? `/${v[0].protokoll}` : '';
    const label = teile.map((t) => t.text).join(', ') + suffix;
    return { von, nach, ids: v.map((c) => c.id), label, teile, suffix };
  });
}

// Strecke von Rand zu Rand zwischen zwei Rechtecken; versatz schiebt sie senkrecht zur
// Richtung (links von der Fahrtrichtung), so liegen A→B und B→A nebeneinander.
export function kantenPunkte(a, b, versatz = 0) {
  const ax = a.x + a.w / 2; const ay = a.y + a.h / 2;
  const bx = b.x + b.w / 2; const by = b.y + b.h / 2;
  const dx = bx - ax; const dy = by - ay;
  const laenge = Math.hypot(dx, dy) || 1;
  const ox = (-dy / laenge) * versatz; const oy = (dx / laenge) * versatz;
  // Anteil der Strecke bis zum Rechteckrand (vom Mittelpunkt aus).
  const bisRand = (r) => Math.min(dx ? r.w / 2 / Math.abs(dx) : Infinity, dy ? r.h / 2 / Math.abs(dy) : Infinity);
  const ta = bisRand(a); const tb = bisRand(b);
  const r = (z) => Math.round(z * 100) / 100;
  const x1 = r(ax + ox + dx * ta); const y1 = r(ay + oy + dy * ta);
  const x2 = r(bx + ox - dx * tb); const y2 = r(by + oy - dy * tb);
  return { x1, y1, x2, y2, lx: r((x1 + x2) / 2), ly: r((y1 + y2) / 2) };
}
