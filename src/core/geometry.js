// Geometrie fürs Blatt – rein und ohne DOM, damit sie in Node testbar bleibt.
import { ipMitPraefix } from './netz.js';
import { anschluesseVon, hatMehrere } from './anschluesse.js';

export const GERAET_BREITE = 160;
const ZEILE = 16;
const RAND = 10;

// Ports kurz: „102, 443“, nur Nicht-TCP mit Protokoll („161/UDP“).
export const portKurz = (ports) => (ports ?? []).map((p) => (p.protokoll === 'TCP' ? p.port : `${p.port}/${p.protokoll}`)).join(', ');

// Textzeilen eines Geräts mit Art und Anschluss: Name, Typ, dann je Anschluss IP (mit /Präfix),
// Gateway, Eingangsports (⇢), Ausgangsports (↗); leere entfallen. Bei mehreren Anschlüssen beginnt
// jeder Block mit „X2 192.168.125.2/24“ (Art 'anschluss') – die Pfeile setzen dort an.
function zeilenMitAnschluss(d) {
  const mehrere = hatMehrere(d);
  const kopf = [{ text: d.name || '–', art: 'name' }, ...(d.typ ? [{ text: d.typ, art: 'zeile' }] : [])];
  const bloecke = anschluesseVon(d).flatMap((a) => {
    const ip = ipMitPraefix(a);
    const zeilen = [
      mehrere ? { text: `${a.name} ${ip}`.trim(), art: 'anschluss' } : (ip ? { text: ip, art: 'zeile' } : null),
      a.gateway ? { text: `GW ${a.gateway}`, art: 'zeile' } : null,
      a.ports?.length ? { text: `⇢ ${portKurz(a.ports)}`, art: 'zeile' } : null,
      a.ausgangsports?.length ? { text: `↗ ${portKurz(a.ausgangsports)}`, art: 'zeile' } : null,
    ];
    return zeilen.filter(Boolean).map((z) => ({ ...z, anschluss: a.id }));
  });
  return [...kopf, ...bloecke];
}

export const geraetZeilen = (d) => zeilenMitAnschluss(d).map((z) => z.text);

// Breite wächst mit dem längsten Text (ohne DOM geschätzt: Zeichen × mittlere Breite der
// Schrift) von GERAET_BREITE bis GERAET_MAX; was dann nicht passt, wird umgebrochen – Ports
// nach dem Komma, Namen am Leerzeichen, sonst mitten im Wort.
export const GERAET_MAX = 260;
export const SYMBOL_EINZUG = 38; // Symbol 22 px + Ränder; ohne Symbol 10 px
const RECHTS = 14; // Platz für den Anschlusskreis am rechten Rand
const ZEICHEN = { name: 8, zeile: 7, anschluss: 7.5 };
const textBreite = (t, art) => [...t].length * ZEICHEN[art];
const einzug = (d) => (d.symbol ? SYMBOL_EINZUG : 10);

function umbrechen(text, art, platz) {
  if (textBreite(text, art) <= platz) return [text];
  const teile = text.includes(', ') ? text.split(/(?<=, )/) : text.split(/(?<= )/);
  const zeilen = [];
  let aktuell = '';
  for (let teil of teile) {
    while (textBreite(teil, art) > platz) { // einzelnes Wort zu lang: hart trennen
      if (aktuell) { zeilen.push(aktuell.trimEnd()); aktuell = ''; }
      const n = Math.max(1, Math.floor(platz / ZEICHEN[art]));
      zeilen.push([...teil].slice(0, n).join(''));
      teil = [...teil].slice(n).join('');
    }
    if (aktuell && textBreite(aktuell + teil.trimEnd(), art) > platz) { zeilen.push(aktuell.trimEnd()); aktuell = ''; }
    aktuell += teil;
  }
  if (aktuell.trim()) zeilen.push(aktuell.trimEnd());
  return zeilen;
}

// Breite und fertig umbrochene Zeilen [{text, art: 'name' | 'zeile'}] eines Geräts.
export function geraetLayout(d) {
  const roh = zeilenMitAnschluss(d);
  const rand = einzug(d) + RECHTS;
  const natuerlich = Math.max(...roh.map((z) => textBreite(z.text, z.art))) + rand;
  const w = Math.min(GERAET_MAX, Math.max(GERAET_BREITE, Math.ceil(natuerlich / 10) * 10));
  const zeilen = roh.flatMap((z) => umbrechen(z.text, z.art, w - rand).map((text) => ({ text, art: z.art, anschluss: z.anschluss })));
  return { w, zeilen, einzug: einzug(d) };
}

export function geraetRechteck(d) {
  const { w, zeilen } = geraetLayout(d);
  return { x: d.x, y: d.y, w, h: RAND * 2 + zeilen.length * ZEILE };
}

// Streifen eines Anschlusses im Kasten (seine Zeilen über die ganze Breite) – Pfeile setzen dort
// an. Ein Anschluss oder Anschluss ohne Zeilen: der ganze Kasten.
export function anschlussRechteck(d, id) {
  const ganz = geraetRechteck(d);
  if (!hatMehrere(d)) return ganz;
  const zeilen = geraetLayout(d).zeilen;
  const erste = zeilen.findIndex((z) => z.anschluss === id);
  if (erste < 0) return ganz;
  const letzte = zeilen.findLastIndex((z) => z.anschluss === id);
  return { x: ganz.x, y: ganz.y + RAND + erste * ZEILE, w: ganz.w, h: (letzte - erste + 1) * ZEILE };
}

// Eine Gruppe je geordnetem Paar (A→B und B→A getrennt); Beschriftung „102, 443/TCP“,
// bei gemischten Protokollen „102/TCP, 161/UDP“. `teile` zerlegt die Beschriftung je
// Verbindung (das Blatt macht jeden Port einzeln anklickbar), `suffix` ist das gemeinsame
// Protokoll dahinter: label === teile.map(text).join(', ') + suffix.
export function gruppiereVerbindungen(project) {
  const gruppen = new Map();
  for (const c of project.connections) {
    // Ein Pfeil je Paar Quelle+Anschluss → Ziel+Anschluss.
    const k = `${c.von}\u0000${c.vonAnschluss ?? ''}\u0000${c.nach}\u0000${c.nachAnschluss ?? ''}`;
    if (!gruppen.has(k)) gruppen.set(k, { von: c.von, nach: c.nach, vonAnschluss: c.vonAnschluss, nachAnschluss: c.nachAnschluss, verbindungen: [] });
    gruppen.get(k).verbindungen.push(c);
  }
  return [...gruppen.values()].map(({ von, nach, vonAnschluss, nachAnschluss, verbindungen }) => {
    const v = [...verbindungen].sort((a, b) => a.port - b.port || a.protokoll.localeCompare(b.protokoll));
    const einProtokoll = new Set(v.map((c) => c.protokoll)).size === 1;
    const teile = v.map((c) => ({ id: c.id, text: einProtokoll ? String(c.port) : `${c.port}/${c.protokoll}` }));
    const suffix = einProtokoll ? `/${v[0].protokoll}` : '';
    const label = teile.map((t) => t.text).join(', ') + suffix;
    return { von, nach, vonAnschluss, nachAnschluss, ids: v.map((c) => c.id), label, teile, suffix };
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

// Rechtwinklige Linie (nur waagerechte und senkrechte Stücke) von Rand zu Rand.
// Liegen die Kästen nebeneinander, geht sie seitlich heraus, knickt in der Mitte der Lücke
// senkrecht ab und läuft waagerecht ins Ziel (höchstens zwei Ecken); überlappen sich die
// Kästen in der Höhe genug, bleibt es eine gerade waagerechte Linie. Übereinander genauso,
// um 90° gedreht. versatz trennt A→B und B→A wie bei kantenPunkte. Überlappen sich die
// Kästen selbst, gibt es keine sinnvolle Lücke – dann die gerade Linie.
// Ergebnis: {punkte: [[x, y], …], lx, ly} – Beschriftung mitten auf dem Mittelstück.
const MIN_UEBERLAPPUNG = 16;
export function eckigePunkte(a, b, versatz = 0) {
  const r = (z) => Math.round(z * 100) / 100;
  const lueckeX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
  const lueckeY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
  if (lueckeX <= 0 && lueckeY <= 0) {
    const k = kantenPunkte(a, b, versatz);
    return { punkte: [[k.x1, k.y1], [k.x2, k.y2]], lx: k.lx, ly: k.ly };
  }
  const waagerecht = lueckeX >= lueckeY;
  // Achsen tauschen, damit beide Fälle dieselbe Rechnung nutzen: h = Laufrichtung, q = quer.
  const h = waagerecht ? (q) => ({ p: q.x, l: q.w, qp: q.y, ql: q.h }) : (q) => ({ p: q.y, l: q.h, qp: q.x, ql: q.w });
  const A = h(a); const B = h(b);
  const richtung = B.p + B.l / 2 >= A.p + A.l / 2 ? 1 : -1;
  const o = (waagerecht ? richtung : -richtung) * versatz; // „links von der Fahrtrichtung“
  const p1 = richtung > 0 ? A.p + A.l : A.p;
  const p2 = richtung > 0 ? B.p : B.p + B.l;
  const von = Math.max(A.qp, B.qp); const bis = Math.min(A.qp + A.ql, B.qp + B.ql);
  let roh;
  if (bis - von >= MIN_UEBERLAPPUNG + 2 * Math.abs(versatz)) {
    const q = (von + bis) / 2 + o;
    roh = [[p1, q], [p2, q]];
  } else {
    const q1 = A.qp + A.ql / 2 + o; const q2 = B.qp + B.ql / 2 + o;
    const mitte = (p1 + p2) / 2 + o; // Gegenrichtung knickt auf der anderen Seite ab
    roh = [[p1, q1], [mitte, q1], [mitte, q2], [p2, q2]];
  }
  const punkte = roh.map(([p, q]) => (waagerecht ? [r(p), r(q)] : [r(q), r(p)]));
  const m = punkte.length === 2 ? [punkte[0], punkte[1]] : [punkte[1], punkte[2]];
  return { punkte, lx: r((m[0][0] + m[1][0]) / 2), ly: r((m[0][1] + m[1][1]) / 2) };
}
