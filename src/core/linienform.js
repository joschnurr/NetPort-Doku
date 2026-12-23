// Linienformen fürs Zeichnen: aus Punkten wird ein SVG-Pfad (d). Rein und ohne DOM.
//
// rund: der rechtwinklige Weg bleibt, jede Ecke wird ein Bogen (quadratische Bézier mit der Ecke
//   als Kontrollpunkt). Der Radius ist höchstens die halbe Länge der beiden anliegenden Stücke,
//   so überschneiden sich die Bögen auch bei kurzen Stücken (Auffächern, Versatz) nicht.
// schwung: eine kubische Bézier von Anschluss zu Anschluss. Die Tangenten stehen senkrecht auf
//   der Geräteseite und sind mindestens knick lang – die Linie läuft also wie bei den eckigen
//   Linien erst ein Stück gerade heraus. Bei großem Höhenunterschied werden sie länger, sonst
//   böge die Kurve erst direkt am Gerät ab. Das letzte Stück ins Ziel (ANLAUF) ist ganz gerade und
//   so lang wie die Pfeilspitze: Sie sitzt dadurch immer sauber auf der Linie. Weicht nicht aus.
//   Liegt das Ziel hinter der Quelle, läuft die Kurve in Bögen um die beiden Kästen (rueckVerlauf).

const r2 = (z) => Math.round(z * 100) / 100;
const p = ([x, y]) => `${r2(x)},${r2(y)}`;
const RICHTUNG = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // rechts, unten, links, oben (wie andock.richtung)
const STUETZEN = 24; // Kurvenstücke für Beschriftung, Treffer und Griff
const TANGENTE_MAX = 200;
const ANLAUF = 16; // Pfeilspitze: 10 bis 16 px je nach Linienstärke (darstellung.js)
const QUER_ANTEIL = 0.4; const QUER_MAX = 140; // Tangente aus dem Abstand quer zur Laufrichtung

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

// Kurvenstücke [[p0, c1, c2, p3], …] und gerader Anlauf ins Ziel → { punkte, pfad }.
function ausStuecken(stuecke, ziel) {
  const punkte = [stuecke[0][0].map(r2)];
  for (const s of stuecke) for (let i = 1; i <= STUETZEN; i += 1) punkte.push(bezier(...s, i / STUETZEN));
  punkte.push(ziel.map(r2));
  return { punkte, pfad: `M${p(stuecke[0][0])}${stuecke.map(([, c1, c2, e]) => ` C${p(c1)} ${p(c2)} ${p(e)}`).join('')} L${p(ziel)}` };
}

// Rechts aus der Quelle, links ins Ziel, das Ziel liegt aber weiter links: Bogen um die Quelle,
// zwischen den Kästen hindurch (nebeneinander: unter beiden) und im Bogen von links hinein. Höher
// liegende Anschlüsse laufen etwas weiter außen, so liegen mehrere Linien nicht aufeinander.
function rueckVerlauf(a, b, s, z, knick) {
  const luecke = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
  const rand = luecke > 0 ? Math.min(knick, luecke / 2) : knick;
  const aussen = (q, y, unten) => {
    const weiter = luecke > 0 ? 0 : (q.y + q.h - y) * 0.2;
    return unten ? q.y + q.h + rand + weiter : q.y - rand;
  };
  const nebeneinander = luecke <= 0; const nachUnten = b.y >= a.y;
  const m1 = [a.x + a.w, aussen(a, s[1], nebeneinander || nachUnten)];
  const m2 = [b.x, aussen(b, z[1], nebeneinander || !nachUnten)];
  const p3 = [z[0] - ANLAUF, z[1]];
  const bogen = (h) => Math.max(knick, Math.min(Math.abs(h) * 0.6, QUER_MAX));
  const l1 = bogen(m1[1] - s[1]); const l2 = bogen(m2[1] - p3[1]);
  const lm = Math.min(Math.abs(m1[0] - m2[0]) / 3, TANGENTE_MAX);
  const mitte = [m1, [m1[0] - lm, m1[1]], [m2[0] + lm, m2[1]], m2];
  const [lx, ly] = bezier(...mitte, 0.5);
  return { ...ausStuecken([[s, [s[0] + l1, s[1]], [m1[0] + l1, m1[1]], m1], mitte, [m2, [m2[0] - l2, m2[1]], [p3[0] - l2, p3[1]], p3]], z), lx, ly };
}

// Ergebnis wie die übrigen Wege ({punkte, lx, ly}), dazu pfad (d).
export function schwungVerlauf(a, b, versatz = 0, knick = 24) {
  // Versatz wie eckigePunkte: „links von der Fahrtrichtung“, damit A→B und B→A getrennt laufen.
  const waagerecht = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w)) >= Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
  const vor = waagerecht ? b.x + b.w / 2 >= a.x + a.w / 2 : b.y + b.h / 2 >= a.y + a.h / 2;
  const o = (waagerecht === vor ? 1 : -1) * versatz;
  const s = ende(a, b, o); const z = ende(b, a, o);
  if (s.richtung === 0 && z.richtung === 2 && z.punkt[0] < s.punkt[0]) return rueckVerlauf(a, b, s.punkt, z.punkt, knick);
  const tangente = (e, gegen) => {
    const [dx, dy] = RICHTUNG[e.richtung];
    const weit = Math.abs(dx ? gegen[0] - e.punkt[0] : gegen[1] - e.punkt[1]);
    const quer = Math.abs(dx ? gegen[1] - e.punkt[1] : gegen[0] - e.punkt[0]);
    const l = Math.max(knick, Math.min(weit / 2, TANGENTE_MAX), Math.min(quer * QUER_ANTEIL, QUER_MAX, weit * 1.5)); // 1,5: schwingt nicht über die Lücke hinaus
    return [e.punkt[0] + dx * l, e.punkt[1] + dy * l];
  };
  // Die Kurve endet vor dem Ziel, dann geht es gerade hinein; bei sehr kleiner Lücke kürzer.
  const [zx, zy] = RICHTUNG[z.richtung];
  const davor = (s.punkt[0] - z.punkt[0]) * zx + (s.punkt[1] - z.punkt[1]) * zy; // > 0: Quelle liegt vor dem Ziel
  const anlauf = davor > 0 ? Math.min(ANLAUF, davor / 2) : ANLAUF;
  const p0 = s.punkt; const p3 = [z.punkt[0] + zx * anlauf, z.punkt[1] + zy * anlauf];
  const c1 = tangente(s, p3); const c2 = tangente({ punkt: p3, richtung: z.richtung }, p0);
  const [lx, ly] = bezier(p0, c1, c2, p3, 0.5);
  return { ...ausStuecken([[p0, c1, c2, p3]], z.punkt), lx, ly };
}
