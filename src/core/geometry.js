// Geometrie fürs Blatt – rein und ohne DOM, damit sie in Node testbar bleibt.
import { ipMitPraefix } from './netz.js';
import { anschluesseVon, anschlussVon, hatMehrere } from './anschluesse.js';
import { zweckFarbe } from './zwecke.js';
import { tr } from './sprache.js';

export const GERAET_BREITE = 160;
const ZEILE = 16;
const RAND = 10;

// Ports kurz: „102, 443“, nur Nicht-TCP mit Protokoll („161/UDP“).
export const portKurz = (ports) => (ports ?? []).map((p) => (p.protokoll === 'TCP' ? p.port : `${p.port}/${p.protokoll}`)).join(', ');

// Textzeilen eines Geräts mit Art und Anschluss: Name, Typ, Hostname, auf Wunsch die Bemerkung, dann je Anschluss IP (mit /Präfix),
// Gateway, Eingangsports (⇢), Ausgangsports (↗); leere entfallen. Bei mehreren Anschlüssen beginnt
// jeder Block mit „X2 192.168.125.2/24“ (Art 'anschluss') – die Pfeile setzen dort an.
function zeilenMitAnschluss(d, mitBemerkung) {
  const mehrere = hatMehrere(d);
  const bemerkung = mitBemerkung ? String(d.bemerkung ?? '').replace(/\s+/g, ' ').trim() : '';
  const kopf = [{ text: d.name || '–', art: 'name' }, ...(d.typ ? [{ text: d.typ, art: 'zeile' }] : []), ...(d.hostname ? [{ text: d.hostname, art: 'zeile' }] : []),
    ...(bemerkung ? [{ text: bemerkung, art: 'bemerkung' }] : [])];
  const bloecke = anschluesseVon(d).flatMap((a) => {
    const ip = ipMitPraefix(a);
    const zeilen = [
      mehrere ? { text: `${a.name} ${ip}`.trim(), art: 'anschluss' } : (ip ? { text: ip, art: 'zeile' } : null),
      a.ipAussen ? { text: `${tr('außen', 'external')} ${a.ipAussen}`, art: 'zeile' } : null, // 1:1-NAT, siehe netze.js
      a.gateway ? { text: `GW ${a.gateway}`, art: 'zeile' } : null,
      a.ports?.length ? { text: `⇢ ${portKurz(a.ports)}`, art: 'zeile', ports: 'ein' } : null,
      a.ausgangsports?.length ? { text: `↗ ${portKurz(a.ausgangsports)}`, art: 'zeile', ports: 'aus' } : null,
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
const ZEICHEN = { name: 8, zeile: 7, anschluss: 7.5, bemerkung: 7 };
const textBreite = (t, art) => [...t].length * ZEICHEN[art];
const einzug = (d) => (d.symbol ? SYMBOL_EINZUG : 10);

function umbrechen(text, art, platz) {
  if (textBreite(text, art) <= platz) return [text];
  const teile = art !== 'bemerkung' && text.includes(', ') ? text.split(/(?<=, )/) : text.split(/(?<= )/);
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

// Breite und fertig umbrochene Zeilen eines Geräts: [{text, art, anschluss, ports, y}], y = Oberkante
// der Zeile relativ zum Kasten (Grundlinie bei y + 12). Bei mehreren Anschlüssen steht vor jedem
// Anschlussblock ein Abstand TRENN mit einer Trennlinie in der Mitte (trenner: deren y).
export const TRENN = 10;
// Höchstens so viele umbrochene Zeilen je Text (außer Portlisten); der Rest wird mit „…“
// abgeschnitten, der volle Text steht dann in voll (Tooltip). So sprengt z. B. versehentlich
// in ein Feld eingefügter Seitentext nicht den Plan.
export const MAX_UMBRUCH = 3;
function kuerzen(stuecke, art, platz) {
  if (stuecke.length <= MAX_UMBRUCH) return stuecke;
  const n = Math.max(1, Math.floor(platz / ZEICHEN[art]) - 1);
  const letzte = [...stuecke[MAX_UMBRUCH - 1]].slice(0, n).join('').trimEnd();
  return [...stuecke.slice(0, MAX_UMBRUCH - 1), `${letzte}…`];
}
// mitBemerkung: Wahl der Anlage (zeigtBemerkung in darstellung.js) – die Box wird dadurch höher, also
// müssen alle, die mit Boxgrößen rechnen, denselben Wert mitgeben.
export function geraetLayout(d, mitBemerkung = false) {
  const roh = zeilenMitAnschluss(d, mitBemerkung);
  const rand = einzug(d) + RECHTS;
  const natuerlich = Math.max(...roh.map((z) => textBreite(z.text, z.art))) + rand;
  const w = Math.min(GERAET_MAX, Math.max(GERAET_BREITE, Math.ceil(natuerlich / 10) * 10));
  const mehrere = hatMehrere(d);
  const zeilen = []; const trenner = [];
  let y = RAND;
  for (const z of roh) {
    if (mehrere && z.art === 'anschluss') { trenner.push(y + TRENN / 2); y += TRENN; }
    const alle = umbrechen(z.text, z.art, w - rand);
    const stuecke = z.ports ? alle : kuerzen(alle, z.art, w - rand);
    const voll = stuecke.length < alle.length ? { voll: z.text } : {};
    for (const text of stuecke) {
      zeilen.push({ text, art: z.art, anschluss: z.anschluss, ...(z.ports ? { ports: z.ports } : {}), ...voll, y });
      y += ZEILE;
    }
  }
  return { w, h: y + RAND, zeilen, trenner, einzug: einzug(d) };
}

export function geraetRechteck(d, mitBemerkung = false) {
  const { w, h } = geraetLayout(d, mitBemerkung);
  return { x: d.x, y: d.y, w, h };
}

// Streifen eines Anschlusses im Kasten (seine Zeilen über die ganze Breite) – Pfeile setzen dort
// an. Ein Anschluss oder Anschluss ohne Zeilen: der ganze Kasten.
export function anschlussRechteck(d, id, mitBemerkung = false) {
  const ganz = geraetRechteck(d, mitBemerkung);
  if (!hatMehrere(d)) return ganz;
  const zeilen = geraetLayout(d, mitBemerkung).zeilen.filter((z) => z.anschluss === id);
  if (!zeilen.length) return ganz;
  return { x: ganz.x, y: ganz.y + zeilen[0].y, w: ganz.w, h: zeilen.at(-1).y + ZEILE - zeilen[0].y };
}

// Andockpunkte: Pfeile kommen links an (eingehend) und gehen rechts ab (ausgehend) – bei Geräten
// mit mehreren Anschlüssen am Streifen ihres Anschlusses (so sieht man, zu welchem Anschluss eine
// Verbindung gehört), bei einem Anschluss am ganzen Kasten (seit 0.8.2). Mehrere Pfeile an derselben
// Stelle verteilen sich über die Höhe, geordnet nach der Lage des anderen Endes (weniger Kreuzungen).
// gruppen: aus gruppiereVerbindungen; geraete: Map id → Gerät (mit aktueller Lage).
// Ergebnis je Gruppe { von, nach }: { x, y, richtung } (richtung 0 = nach rechts, 2 = nach links) oder null.
const ANDOCK_ABSTAND = 8;
// gleich(g): Schlüssel für „identische“ Pfeile (z. B. Ports + Verwendung). Pfeile mit gleichem
// Schlüssel am selben Anschluss teilen sich einen Andockplatz und laufen dort zusammen.
export function andockPunkte(gruppen, geraete, gleich = (g) => g.label, { alle = true, mitBemerkung = false } = {}) {
  const ergebnis = gruppen.map(() => ({ von: null, nach: null }));
  const stellen = new Map();
  const mitte = (d) => { const r = geraetRechteck(d, mitBemerkung); return r.y + r.h / 2; };
  gruppen.forEach((g, n) => {
    for (const [ende, id, anschluss, andere] of [['von', g.von, g.vonAnschluss, g.nach], ['nach', g.nach, g.nachAnschluss, g.von]]) {
      const d = geraete.get(id);
      if (!d || !geraete.has(andere) || id === andere || (!alle && !hatMehrere(d))) continue;
      const a = anschlussVon(d, anschluss).id;
      const k = `${id}\u0000${a}\u0000${ende}`;
      if (!stellen.has(k)) stellen.set(k, { d, a, ende, plaetze: new Map() });
      const plaetze = stellen.get(k).plaetze;
      const schluessel = gleich(g);
      if (!plaetze.has(schluessel)) plaetze.set(schluessel, { n, gegen: [], mitglieder: [] });
      const platz = plaetze.get(schluessel);
      platz.gegen.push(mitte(geraete.get(andere)));
      platz.mitglieder.push(n);
    }
  });
  for (const { d, a, ende, plaetze } of stellen.values()) {
    const s = anschlussRechteck(d, a, mitBemerkung);
    const liste = [...plaetze.values()].map((p) => ({ ...p, gegen: p.gegen.reduce((x, y) => x + y, 0) / p.gegen.length }));
    const schritt = liste.length > 1 ? Math.min(ANDOCK_ABSTAND, (s.h - 6) / (liste.length - 1)) : 0;
    liste.sort((p, q) => p.gegen - q.gegen || p.n - q.n);
    liste.forEach(({ mitglieder }, k) => {
      const y = Math.round((s.y + s.h / 2 + (k - (liste.length - 1) / 2) * schritt) * 100) / 100;
      for (const n of mitglieder) ergebnis[n][ende] = ende === 'von' ? { x: s.x + s.w, y, richtung: 0 } : { x: s.x, y, richtung: 2 };
    });
  }
  return ergebnis;
}

// Farben der Ports im Gerätekasten: ein Port bekommt die Farbe der Verwendung der Verbindung, die
// an diesem Anschluss auf ihm ankommt (Eingangsports ⇢) bzw. von hier mit ihm abgeht (Ausgangs-
// ports ↗) – dieselbe Farbe wie am Pfeil. Schlüssel `${anschlussId}|ein|102/TCP` → Farbe.
export function portFarben(project, d) {
  const farben = new Map();
  for (const c of project.connections) {
    const f = zweckFarbe(project, c.zweck);
    if (!f) continue;
    const port = `${c.port}/${c.protokoll}`;
    if (c.nach === d.id) {
      const k = `${anschlussVon(d, c.nachAnschluss).id}|ein|${port}`;
      if (!farben.has(k)) farben.set(k, f);
    }
    if (c.von === d.id) {
      const k = `${anschlussVon(d, c.vonAnschluss).id}|aus|${port}`;
      if (!farben.has(k)) farben.set(k, f);
    }
  }
  return farben;
}

// Eine Portzeile („⇢ 102, 161/UDP“ oder ihr umbrochener Rest) in Stücke zerlegen: Ports als
// { port: '161/UDP', text } (TCP ohne Zusatz), dazwischen Text als { text }.
export function portStuecke(text) {
  const stuecke = [];
  let rest = 0;
  for (const m of text.matchAll(/(\d+)(?:\/([A-Za-z]+))?/g)) {
    if (m.index > rest) stuecke.push({ text: text.slice(rest, m.index) });
    stuecke.push({ text: m[0], port: `${m[1]}/${m[2] ?? 'TCP'}` });
    rest = m.index + m[0].length;
  }
  if (rest < text.length) stuecke.push({ text: text.slice(rest) });
  return stuecke;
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

// Gerade Linie, wenn ein Ende an einem Anschluss andockt (siehe andockPunkte): kurzer waagerechter
// Stummel aus der Geräteseite, dann gerade zum anderen Ende. Liegt das andere Ende auf der
// Gegenseite des Kastens, läuft die Linie erst ober- bzw. unterhalb um den Kasten herum, statt ihn
// zu kreuzen. a, b: Geräterechtecke, optional mit andock { x, y, richtung }. Ohne Andockpunkt wie
// kantenPunkte.
export const STUMMEL = 14;
const mittelpunkt = (q) => (q.andock ? [q.andock.x, q.andock.y] : [q.x + q.w / 2, q.y + q.h / 2]);
function wegAus(q, gegen, stummel = STUMMEL) {
  const { x, y, richtung } = q.andock;
  const rechts = richtung === 0;
  const sx = x + (rechts ? stummel : -stummel);
  const weg = [[x, y], [sx, y]];
  const hinten = rechts ? gegen[0] < q.x + q.w : gegen[0] > q.x;
  if (hinten) {
    const yAus = gegen[1] >= q.y + q.h / 2 ? q.y + q.h + stummel : q.y - stummel;
    weg.push([sx, yAus]);
    const ganzDrueben = rechts ? gegen[0] < q.x : gegen[0] > q.x + q.w;
    if (ganzDrueben) weg.push([rechts ? q.x - stummel : q.x + q.w + stummel, yAus]);
  }
  return weg;
}
export function geradePunkte(a, b, versatz = 0, stummel = STUMMEL) {
  if (!a.andock && !b.andock) {
    const k = kantenPunkte(a, b, versatz);
    return { punkte: [[k.x1, k.y1], [k.x2, k.y2]], lx: k.lx, ly: k.ly };
  }
  const wa = a.andock ? wegAus(a, mittelpunkt(b), stummel) : null;
  const wb = b.andock ? wegAus(b, mittelpunkt(a), stummel).reverse() : null;
  const punkt = (p) => ({ x: p[0], y: p[1], w: 0, h: 0 });
  const k = kantenPunkte(wa ? punkt(wa.at(-1)) : a, wb ? punkt(wb[0]) : b);
  const mitte = Number.isFinite(k.x1) ? [[k.x1, k.y1], [k.x2, k.y2]] : [];
  const punkte = [...(wa ?? []), ...mitte, ...(wb ?? [])].filter((p, i, l) => !i || p[0] !== l[i - 1][0] || p[1] !== l[i - 1][1]);
  const [lx, ly] = mitte.length ? [k.lx, k.ly] : punkte[Math.floor(punkte.length / 2)];
  return { punkte, lx, ly };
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
