// Beschriftungen der Pfeile so platzieren, dass sie sich nicht überlappen und keine Geräte
// verdecken. Jede Beschriftung bleibt auf ihrer eigenen Linie: Kandidaten sind Punkte entlang
// des Linienzugs, die bevorzugte Stelle (Mitte bzw. längstes Stück) zuerst, dann immer weiter
// davon weg. Findet sich auf der Linie kein freier Platz, darf das Schild knapp neben die
// Linie rücken; sonst nimmt es die Stelle mit der geringsten Überdeckung.
// Rein und ohne DOM; Schilder sind Rechtecke {breite, hoehe} um den Mittelpunkt (lx, ly).

const SCHRITT = 8; // Abstand der Kandidaten entlang der Linie
const ENDE_FREI = 14; // nicht direkt an Anfang/Ende (Pfeilspitze, Gerätekante)
const LUFT = 2; // Mindestabstand zwischen zwei Schildern

const ueberdeckung = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
const schild = (x, y, s) => ({ x0: x - s.breite / 2 - LUFT, x1: x + s.breite / 2 + LUFT, y0: y - s.hoehe / 2 - LUFT, y1: y + s.hoehe / 2 + LUFT });

function laengen(punkte) {
  const l = [0];
  for (let i = 1; i < punkte.length; i += 1) l.push(l[i - 1] + Math.hypot(punkte[i][0] - punkte[i - 1][0], punkte[i][1] - punkte[i - 1][1]));
  return l;
}

// Punkt bei Weglänge t; dazu die Richtung des Stücks (für den seitlichen Versatz).
function beiLaenge(punkte, l, t) {
  let i = 1;
  while (i < punkte.length - 1 && l[i] < t) i += 1;
  const [a, b] = [punkte[i - 1], punkte[i]];
  const stueck = l[i] - l[i - 1] || 1;
  const f = Math.min(1, Math.max(0, (t - l[i - 1]) / stueck));
  return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, dx: (b[0] - a[0]) / stueck, dy: (b[1] - a[1]) / stueck };
}

// Weglänge des Punkts (lx, ly), der auf dem Linienzug liegt (nächster Punkt).
function laengeVon(punkte, l, x, y) {
  let best = 0; let abstand = Infinity;
  for (let i = 1; i < punkte.length; i += 1) {
    const [a, b] = [punkte[i - 1], punkte[i]];
    const vx = b[0] - a[0]; const vy = b[1] - a[1];
    const q = vx * vx + vy * vy || 1;
    const f = Math.min(1, Math.max(0, ((x - a[0]) * vx + (y - a[1]) * vy) / q));
    const d = Math.hypot(a[0] + vx * f - x, a[1] + vy * f - y);
    if (d < abstand) { abstand = d; best = l[i - 1] + Math.sqrt(q) * f; }
  }
  return best;
}

// verlaeufe: [{punkte, lx, ly}], schilder: [{breite, hoehe}] (gleiche Reihenfolge),
// geraete: Rechtecke {x, y, w, h}. Ergebnis: [{lx, ly}] in derselben Reihenfolge.
export function platziereBeschriftungen(verlaeufe, schilder, geraete) {
  const kaesten = geraete.map((g) => ({ x0: g.x, x1: g.x + g.w, y0: g.y, y1: g.y + g.h }));
  const belegt = [];
  const ergebnis = new Array(verlaeufe.length);
  // Kurze Linien haben wenig Spielraum – sie wählen zuerst.
  const reihenfolge = verlaeufe.map((v, i) => ({ i, l: laengen(v.punkte) })).sort((a, b) => a.l.at(-1) - b.l.at(-1));
  for (const { i, l } of reihenfolge) {
    const v = verlaeufe[i]; const s = schilder[i];
    const gesamt = l.at(-1);
    const bevorzugt = laengeVon(v.punkte, l, v.lx, v.ly);
    const kosten = (k) => {
      let summe = 0;
      for (const b of belegt) summe += ueberdeckung(k, b) * 10;
      for (const g of kaesten) summe += ueberdeckung(k, g);
      return summe;
    };
    const von = Math.min(ENDE_FREI, gesamt / 2); const bis = Math.max(gesamt - ENDE_FREI, gesamt / 2);
    const mitte = beiLaenge(v.punkte, l, bevorzugt);
    const kandidaten = [{ x: v.lx, y: v.ly, dx: mitte.dx, dy: mitte.dy }];
    for (let d = SCHRITT; bevorzugt - d >= von || bevorzugt + d <= bis; d += SCHRITT) {
      for (const t of [bevorzugt - d, bevorzugt + d]) if (t >= von && t <= bis) kandidaten.push(beiLaenge(v.punkte, l, t));
    }
    let wahl = null; let besteKosten = Infinity;
    const pruefe = (k) => {
      const c = kosten(schild(k.x, k.y, s));
      if (c < besteKosten) { besteKosten = c; wahl = k; }
      return c === 0;
    };
    // Erst auf der Linie, dann – nur wenn dort nichts frei ist – knapp daneben.
    if (!kandidaten.some(pruefe)) {
      kandidaten.some((k) => {
        const [sx, sy] = Math.abs(k.dx) >= Math.abs(k.dy) ? [0, s.hoehe / 2 + 4] : [s.breite / 2 + 4, 0];
        return pruefe({ x: k.x - sx, y: k.y - sy }) || pruefe({ x: k.x + sx, y: k.y + sy });
      });
    }
    const r = (z) => Math.round(z * 100) / 100;
    ergebnis[i] = { lx: r(wahl.x), ly: r(wahl.y) };
    belegt.push(schild(wahl.x, wahl.y, s));
  }
  return ergebnis;
}
