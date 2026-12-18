// Linienformen fürs Zeichnen: aus Punkten wird ein SVG-Pfad (d). Rein und ohne DOM.
//
// rund: der rechtwinklige Weg bleibt, jede Ecke wird ein Bogen (quadratische Bézier mit der Ecke
//   als Kontrollpunkt). Der Radius ist höchstens die halbe Länge der beiden anliegenden Stücke,
//   so überschneiden sich die Bögen auch bei kurzen Stücken (Auffächern, Versatz) nicht.
// schwung: eine kubische Bézier von Anschluss zu Anschluss. Die Tangenten stehen senkrecht auf
//   der Geräteseite und sind mindestens knick lang – die Linie läuft also wie bei den eckigen
//   Linien erst ein Stück gerade heraus. Weicht nicht aus.

const r2 = (z) => Math.round(z * 100) / 100;
const p = ([x, y]) => `${r2(x)},${r2(y)}`;
const RICHTUNG = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // rechts, unten, links, oben (wie andock.richtung)
const STUETZEN = 24; // Kurvenstücke für Beschriftung, Treffer und Griff
const TANGENTE_MAX = 200;

export function rundPfad(punkte, radius) {
  if (punkte.length < 3) return `M${punkte.map(p).join(' L')}`;
  const teile = [`M${p(punkte[0])}`];
  for (let i = 1; i < punkte.length - 1; i += 1) {
    const [a, e, b] = [punkte[i - 1], punkte[i], punkte[i + 1]];
    const la = Math.hypot(e[0] - a[0], e[1] - a[1]); const lb = Math.hypot(b[0] - e[0], b[1] - e[1]);
    const r = Math.min(radius, la / 2, lb / 2);
    if (!r) { teile.push(`L${p(e)}`); continue; }
    const vor = [e[0] + ((a[0] - e[0]) / la) * r, e[1] + ((a[1] - e[1]) / la) * r];
    const nach = [e[0] + ((b[0] - e[0]) / lb) * r, e[1] + ((b[1] - e[1]) / lb) * r];
    teile.push(`L${p(vor)}`, `Q${p(e)} ${p(nach)}`);
  }
  teile.push(`L${p(punkte.at(-1))}`);
  return teile.join(' ');
}

// Anschluss an Gerät q zum Gegenüber g: Andockpunkt oder Mitte der zugewandten Seite, quer um o versetzt.
function ende(q, g, o) {
  if (q.andock) return { punkt: [q.andock.x, q.andock.y], richtung: q.andock.richtung };
  const lueckeX = Math.max(g.x - (q.x + q.w), q.x - (g.x + g.w));
  const lueckeY = Math.max(g.y - (q.y + q.h), q.y - (g.y + g.h));
  const cx = q.x + q.w / 2; const cy = q.y + q.h / 2;
  if (lueckeX >= lueckeY) {
    const rechts = g.x + g.w / 2 >= cx;
    return { punkt: [rechts ? q.x + q.w : q.x, cy + o], richtung: rechts ? 0 : 2 };
  }
  const unten = g.y + g.h / 2 >= cy;
  return { punkt: [cx + o, unten ? q.y + q.h : q.y], richtung: unten ? 1 : 3 };
}

const bezier = (p0, c1, c2, p3, t) => {
  const s = 1 - t;
  return [0, 1].map((k) => r2(s * s * s * p0[k] + 3 * s * s * t * c1[k] + 3 * s * t * t * c2[k] + t * t * t * p3[k]));
};

// Ergebnis wie die übrigen Wege ({punkte, lx, ly}), dazu pfad (d).
export function schwungVerlauf(a, b, versatz = 0, knick = 24) {
  // Versatz wie eckigePunkte: „links von der Fahrtrichtung“, damit A→B und B→A getrennt laufen.
  const waagerecht = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w)) >= Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
  const vor = waagerecht ? b.x + b.w / 2 >= a.x + a.w / 2 : b.y + b.h / 2 >= a.y + a.h / 2;
  const o = (waagerecht === vor ? 1 : -1) * versatz;
  const s = ende(a, b, o); const z = ende(b, a, o);
  const tangente = (e, gegen) => {
    const [dx, dy] = RICHTUNG[e.richtung];
    const weit = Math.abs(dx ? gegen[0] - e.punkt[0] : gegen[1] - e.punkt[1]);
    const l = Math.max(knick, Math.min(weit / 2, TANGENTE_MAX));
    return [e.punkt[0] + dx * l, e.punkt[1] + dy * l];
  };
  const p0 = s.punkt; const p3 = z.punkt;
  const c1 = tangente(s, p3); const c2 = tangente(z, p0);
  const punkte = Array.from({ length: STUETZEN + 1 }, (_, i) => bezier(p0, c1, c2, p3, i / STUETZEN));
  const [lx, ly] = bezier(p0, c1, c2, p3, 0.5);
  return { punkte, lx, ly, pfad: `M${p(p0)} C${p(c1)} ${p(c2)} ${p(p3)}` };
}
