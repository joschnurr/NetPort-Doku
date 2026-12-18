// Rechtwinklige Linienführung, die anderen Geräten ausweicht.
//
// Verfahren: Jedes Gerät wird um ABSTAND vergrößert (Hindernis). Aus den Kanten aller
// Hindernisse, den Mitten der Gänge dazwischen, einem äußeren Umlauf und den Anschlusspunkten
// entsteht ein grobes Raster. Darauf sucht A* den günstigsten Weg; Kosten = Länge + ECKE je
// Richtungswechsel, so entstehen kurze Linien mit wenigen Ecken. Weil alle Hinderniskanten
// Rasterlinien sind, liegt ein Rasterstück entweder ganz innerhalb eines Hindernisses oder
// ganz außerhalb – geprüft wird nur, welche Stücke gesperrt sind.
//
// Anschlüsse: Mitte jeder Seite von Quelle und Ziel (die Quelle um +versatz, das Ziel um
// -versatz entlang der Seite verschoben, so laufen A→B und B→A getrennt). Die Linie verlässt
// die Quelle senkrecht zur Seite und läuft senkrecht in das Ziel – mindestens knick weit gerade
// (siehe stummel), erst dann darf sie abbiegen.
import { eckigePunkte, geradePunkte, STUMMEL } from './geometry.js';

// Einfache Linie ohne Ausweichen: rechtwinklig, mit festem Andockpunkt gerade mit Stummel.
export const einfachePunkte = (a, b, versatz = 0, knick = STUMMEL) => (a.andock || b.andock ? geradePunkte(a, b, versatz, knick) : eckigePunkte(a, b, versatz));

export const ABSTAND = 12;
const ECKE = 40;
const RICHTUNGEN = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // rechts, unten, links, oben
const r2 = (z) => Math.round(z * 100) / 100;

// Wie weit läuft die Linie gerade aus dem Gerät, bevor sie abbiegen darf? Wunsch: knick. Kürzer,
// wenn davor eine fremde Hülle beginnt (sonst wäre der Knickpunkt gesperrt) oder das Gegenüber
// nah gegenübersteht (dann höchstens die halbe Lücke – beide Enden knicken in der Mitte, kein
// Haken). Nie kürzer als ABSTAND: so weit reicht die eigene Hülle.
function stummel([rx, ry], richtung, knick, huellen, gegen) {
  const [dx, dy] = RICHTUNGEN[richtung];
  let l = knick;
  for (const h of huellen) {
    if (rx >= h.x0 && rx <= h.x1 && ry >= h.y0 && ry <= h.y1) continue; // eigene Hülle
    const t = dx ? (ry > h.y0 && ry < h.y1 ? (dx > 0 ? h.x0 - rx : rx - h.x1) : -1)
      : (rx > h.x0 && rx < h.x1 ? (dy > 0 ? h.y0 - ry : ry - h.y1) : -1);
    if (t > 0) l = Math.min(l, t);
  }
  if (gegen) {
    const luecke = dx > 0 ? gegen.x - rx : dx < 0 ? rx - (gegen.x + gegen.w) : dy > 0 ? gegen.y - ry : ry - (gegen.y + gegen.h);
    if (luecke > 0) l = Math.min(l, luecke / 2);
  }
  return Math.max(ABSTAND, r2(l));
}

function anschluesse(q, versatz, knick = ABSTAND, huellen = [], gegen = null) {
  const mit = (rand, richtung) => {
    const l = knick > ABSTAND ? stummel(rand, richtung, knick, huellen, gegen) : ABSTAND;
    return { rand, punkt: [rand[0] + RICHTUNGEN[richtung][0] * l, rand[1] + RICHTUNGEN[richtung][1] * l], richtung };
  };
  // Fester Andockpunkt an einem Geräte-Anschluss (siehe andockPunkte in geometry.js): nur diese Seite.
  if (q.andock) {
    const { x, y, richtung } = q.andock;
    return [mit([x, y], richtung)];
  }
  const cx = q.x + q.w / 2; const cy = q.y + q.h / 2;
  // Versatz höchstens bis kurz vor die Ecke.
  const ox = Math.max(-q.w / 2 + 4, Math.min(q.w / 2 - 4, versatz));
  const oy = Math.max(-q.h / 2 + 4, Math.min(q.h / 2 - 4, versatz));
  return [mit([q.x + q.w, cy + oy], 0), mit([cx + ox, q.y + q.h], 1), mit([q.x, cy + oy], 2), mit([cx + ox, q.y], 3)];
}

// Kleiner Binärheap nach f.
class Haufen {
  constructor() { this.a = []; }
  get leer() { return !this.a.length; }
  rein(e) {
    const a = this.a; a.push(e);
    let i = a.length - 1;
    while (i) { const p = (i - 1) >> 1; if (a[p].f <= a[i].f) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  }
  raus() {
    const a = this.a; const top = a[0]; const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1; const r = l + 1; let m = i;
        if (l < a.length && a[l].f < a[m].f) m = l;
        if (r < a.length && a[r].f < a[m].f) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]]; i = m;
      }
    }
    return top;
  }
}

const sortiertEindeutig = (werte) => [...new Set(werte.map(r2))].sort((x, y) => x - y);
function mitMitten(werte) {
  const s = sortiertEindeutig(werte);
  const mitten = [];
  for (let i = 1; i < s.length; i += 1) if (s[i] - s[i - 1] > 2 * ABSTAND) mitten.push((s[i] + s[i - 1]) / 2);
  return sortiertEindeutig([...s, ...mitten]);
}

// Punkte auf einer Geraden zusammenfassen.
function vereinfache(punkte) {
  const aus = [];
  for (const p of punkte) {
    if (aus.length && aus.at(-1)[0] === p[0] && aus.at(-1)[1] === p[1]) continue;
    if (aus.length >= 2) {
      const [a, b] = [aus.at(-2), aus.at(-1)];
      if ((a[0] === b[0] && b[0] === p[0]) || (a[1] === b[1] && b[1] === p[1])) aus.pop();
    }
    aus.push(p);
  }
  return aus;
}

// Beschriftung mitten auf dem längsten Stück.
function beschriftung(punkte) {
  let best = [punkte[0], punkte[1]]; let laenge = -1;
  for (let i = 1; i < punkte.length; i += 1) {
    const l = Math.abs(punkte[i][0] - punkte[i - 1][0]) + Math.abs(punkte[i][1] - punkte[i - 1][1]);
    if (l > laenge) { laenge = l; best = [punkte[i - 1], punkte[i]]; }
  }
  return { lx: r2((best[0][0] + best[1][0]) / 2), ly: r2((best[0][1] + best[1][1]) / 2) };
}

// a, b: Rechtecke von Quelle und Ziel; hindernisse: alle Geräte-Rechtecke (Quelle und Ziel
// dürfen dabei sein – die Linie geht dann auch nicht quer durch sie hindurch).
// Ergebnis wie eckigePunkte: {punkte, lx, ly}. Ohne Weg (z. B. überlappende Kästen) → eckigePunkte.
export function umgehePunkte(a, b, hindernisse, versatz = 0, knick = ABSTAND) {
  const huellen = hindernisse.map((q) => ({ x0: r2(q.x - ABSTAND), y0: r2(q.y - ABSTAND), x1: r2(q.x + q.w + ABSTAND), y1: r2(q.y + q.h + ABSTAND) }));
  const quellen = anschluesse(a, versatz, knick, huellen, b);
  const ziele = anschluesse(b, -versatz, knick, huellen, a);
  const alle = [...huellen, ...[a, b].map((q) => ({ x0: q.x - ABSTAND, y0: q.y - ABSTAND, x1: q.x + q.w + ABSTAND, y1: q.y + q.h + ABSTAND }))];
  const minX = Math.min(...alle.map((h) => h.x0)) - 3 * ABSTAND; const maxX = Math.max(...alle.map((h) => h.x1)) + 3 * ABSTAND;
  const minY = Math.min(...alle.map((h) => h.y0)) - 3 * ABSTAND; const maxY = Math.max(...alle.map((h) => h.y1)) + 3 * ABSTAND;
  const xs = sortiertEindeutig([...mitMitten([...huellen.flatMap((h) => [h.x0, h.x1]), minX, maxX]), ...quellen.map((p) => p.punkt[0]), ...ziele.map((p) => p.punkt[0])]);
  const ys = sortiertEindeutig([...mitMitten([...huellen.flatMap((h) => [h.y0, h.y1]), minY, maxY]), ...quellen.map((p) => p.punkt[1]), ...ziele.map((p) => p.punkt[1])]);
  const nx = xs.length; const ny = ys.length;
  const ix = new Map(xs.map((v, i) => [v, i])); const iy = new Map(ys.map((v, i) => [v, i]));
  const knoten = (i, j) => i * ny + j;

  // Gesperrt: Knoten im Inneren eines Hindernisses; Stücke (rechts bzw. unten vom Knoten) darin.
  const zu = new Uint8Array(nx * ny); const zuRechts = new Uint8Array(nx * ny); const zuUnten = new Uint8Array(nx * ny);
  for (const h of huellen) {
    const i0 = ix.get(h.x0); const i1 = ix.get(h.x1); const j0 = iy.get(h.y0); const j1 = iy.get(h.y1);
    for (let i = i0; i <= i1; i += 1) {
      for (let j = j0; j <= j1; j += 1) {
        const innenX = i > i0 && i < i1; const innenY = j > j0 && j < j1;
        if (innenX && innenY) zu[knoten(i, j)] = 1;
        if (i < i1 && innenY) zuRechts[knoten(i, j)] = 1;
        if (j < j1 && innenX) zuUnten[knoten(i, j)] = 1;
      }
    }
  }
  const frei = (i, j, d) => {
    if (d === 0) return i + 1 < nx && !zuRechts[knoten(i, j)];
    if (d === 2) return i > 0 && !zuRechts[knoten(i - 1, j)];
    if (d === 1) return j + 1 < ny && !zuUnten[knoten(i, j)];
    return j > 0 && !zuUnten[knoten(i, j - 1)];
  };

  const zielVon = new Map();
  ziele.forEach((z, k) => {
    const n = knoten(ix.get(r2(z.punkt[0])), iy.get(r2(z.punkt[1])));
    if (!zu[n]) zielVon.set(n, k);
  });
  if (!zielVon.size) return einfachePunkte(a, b, versatz, knick);
  const schaetzung = (i, j) => Math.min(...ziele.map((z) => Math.abs(xs[i] - z.punkt[0]) + Math.abs(ys[j] - z.punkt[1])));

  const kosten = new Float64Array(nx * ny * 4).fill(Infinity);
  const vorher = new Int32Array(nx * ny * 4).fill(-1);
  const haufen = new Haufen();
  quellen.forEach((q) => {
    const i = ix.get(r2(q.punkt[0])); const j = iy.get(r2(q.punkt[1]));
    const n = knoten(i, j);
    if (zu[n]) return;
    const s = n * 4 + q.richtung;
    kosten[s] = 0;
    haufen.rein({ f: schaetzung(i, j), g: 0, s });
  });

  let ende = null;
  while (!haufen.leer) {
    const { g, s, ziel } = haufen.raus();
    if (ziel !== undefined) { ende = { s, ziel }; break; }
    if (g > kosten[s]) continue;
    const n = s >> 2; const d = s & 3;
    const i = Math.floor(n / ny); const j = n % ny;
    if (zielVon.has(n)) {
      const k = zielVon.get(n);
      // Ankunft entgegen der Seitennormalen oder quer dazu (dann ist hier der Knick) – nur nicht
      // vom Gerät weg, das wäre eine Kehrtwende.
      const hinein = (ziele[k].richtung + 2) % 4;
      if (d !== ziele[k].richtung || g === 0) haufen.rein({ f: g + (d === hinein ? 0 : ECKE), g, s, ziel: k });
    }
    for (let nd = 0; nd < 4; nd += 1) {
      if (nd === (d + 2) % 4 || !frei(i, j, nd)) continue;
      const ni = i + RICHTUNGEN[nd][0]; const nj = j + RICHTUNGEN[nd][1];
      const nn = knoten(ni, nj);
      if (zu[nn]) continue;
      const ng = g + Math.abs(xs[ni] - xs[i]) + Math.abs(ys[nj] - ys[j]) + (nd === d ? 0 : ECKE);
      const ns = nn * 4 + nd;
      if (ng < kosten[ns]) {
        kosten[ns] = ng; vorher[ns] = s;
        haufen.rein({ f: ng + schaetzung(ni, nj), g: ng, s: ns });
      }
    }
  }
  if (!ende) return einfachePunkte(a, b, versatz, knick);

  const weg = [];
  for (let s = ende.s; s !== -1; s = vorher[s]) {
    const n = s >> 2;
    weg.push([xs[Math.floor(n / ny)], ys[n % ny]]);
  }
  weg.reverse();
  const start = quellen.find((q) => r2(q.punkt[0]) === weg[0][0] && r2(q.punkt[1]) === weg[0][1]);
  const punkte = vereinfache([start.rand.map(r2), ...weg, ziele[ende.ziel].rand.map(r2)]);
  return { punkte, ...beschriftung(punkte) };
}

// Auffächern: Pfeile, deren Stücke im selben Gang aufeinanderliegen (gleiche Richtung,
// gleiche Lage, überlappende Länge), werden nebeneinandergelegt – um die alte Lage herum
// zentriert, höchstens ±10 px, damit sie den Abstand zu den Geräten nicht aufbrauchen.
// Die Reihenfolge folgt der Abbiegerichtung davor und danach, das spart Kreuzungen.
// Anfangs- und Endstück rutschen dabei an der Geräteseite entlang.
export const FAECHER_ABSTAND = 8;
const FAECHER_MAX = 20;
// buendel[n] (optional): Wege mit gleichem Schlüssel gelten als ein Strang und bekommen im selben
// Gang denselben Platz (zusammengelegte, identische Pfeile).
export function faechereAuf(wege, buendel = []) {
  const stuecke = [];
  wege.forEach((w, n) => {
    for (let i = 1; i < w.punkte.length; i += 1) {
      const [a, b] = [w.punkte[i - 1], w.punkte[i]];
      const waagerecht = a[1] === b[1];
      if (waagerecht && a[0] === b[0]) continue;
      const lage = waagerecht ? a[1] : a[0];
      const [von, bis] = waagerecht ? [Math.min(a[0], b[0]), Math.max(a[0], b[0])] : [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
      // Abbiegen davor/danach: wohin (quer zum Stück) laufen die Nachbarstücke?
      const vor = w.punkte[i - 2]; const nach = w.punkte[i + 1];
      const seite = (p) => (p ? Math.sign((waagerecht ? p[1] : p[0]) - lage) : 0);
      stuecke.push({ n, i, waagerecht, lage, von, bis, seite: seite(vor) + seite(nach) });
    }
  });
  // Gruppen: gleiche Richtung und Lage, Längen überlappen (verkettet).
  const schluessel = new Map();
  for (const s of stuecke) {
    const k = `${s.waagerecht ? 'h' : 'v'}${s.lage}`;
    if (!schluessel.has(k)) schluessel.set(k, []);
    schluessel.get(k).push(s);
  }
  const verschiebung = new Map(); // `${n}:${i}` → Versatz
  for (const liste of schluessel.values()) {
    liste.sort((a, b) => a.von - b.von);
    let gruppe = []; let ende = -Infinity;
    const fertig = () => {
      if (gruppe.length > 1) {
        gruppe.sort((a, b) => a.seite - b.seite || a.n - b.n);
        const strang = (st) => buendel[st.n] ?? `#${st.n}`;
        const straenge = [...new Set(gruppe.map(strang))];
        if (straenge.length > 1) {
          const abstand = Math.min(FAECHER_ABSTAND, FAECHER_MAX / (straenge.length - 1));
          gruppe.forEach((st) => verschiebung.set(`${st.n}:${st.i}`, (straenge.indexOf(strang(st)) - (straenge.length - 1) / 2) * abstand));
        }
      }
    };
    for (const s of liste) {
      if (s.von < ende - 1) { gruppe.push(s); ende = Math.max(ende, s.bis); } else { fertig(); gruppe = [s]; ende = s.bis; }
    }
    fertig();
  }
  if (!verschiebung.size) return wege;
  return wege.map((w, n) => {
    const punkte = w.punkte.map((p) => [...p]);
    let geaendert = false;
    for (let i = 1; i < punkte.length; i += 1) {
      const d = verschiebung.get(`${n}:${i}`);
      if (!d) continue;
      geaendert = true;
      const achse = w.punkte[i - 1][1] === w.punkte[i][1] ? 1 : 0;
      punkte[i - 1][achse] = r2(w.punkte[i - 1][achse] + d);
      punkte[i][achse] = r2(w.punkte[i][achse] + d);
    }
    return geaendert ? { ...w, punkte, ...beschriftung(punkte) } : w;
  });
}
