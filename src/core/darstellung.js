// Darstellung: Strichstärken von Geräterahmen und Verbindungslinien je Anlage, in drei Stufen.
// Gespeichert als project.darstellung = { rahmen, linie } (Stufennamen); fehlt es, gilt „normal“
// – das sind die Werte von vor 0.7. Dazu bemerkung: true, wenn die Geräteboxen ihre Bemerkung
// zeigen (sonst fehlt das Feld). Rein und ohne DOM.

export const STUFEN = Object.freeze({
  rahmen: Object.freeze({ duenn: 0.8, normal: 1.2, kraeftig: 2.2 }),
  linie: Object.freeze({ duenn: 1.0, normal: 1.6, kraeftig: 2.6 }),
});

const stufe = (art, wert) => (Object.hasOwn(STUFEN[art], wert) ? wert : 'normal');

export function leseDarstellung(daten) {
  if (!daten || typeof daten !== 'object' || Array.isArray(daten)) return undefined;
  return { rahmen: stufe('rahmen', daten.rahmen), linie: stufe('linie', daten.linie), ...(daten.bemerkung === true ? { bemerkung: true } : {}) };
}

export const zeigtBemerkung = (project) => project?.darstellung?.bemerkung === true;

export function darstellungsWahl(project) {
  return leseDarstellung(project?.darstellung) ?? { rahmen: 'normal', linie: 'normal' };
}

export function setzeDarstellung(project, aenderung) {
  const alt = darstellungsWahl(project);
  const neu = leseDarstellung({ ...alt, ...aenderung });
  if (neu.rahmen === alt.rahmen && neu.linie === alt.linie && neu.bemerkung === alt.bemerkung) return project;
  return { ...project, darstellung: neu };
}

// Zahlen fürs Zeichnen. Die Pfeilspitze wächst mit der Wurzel der Linienstärke: bei „kräftig“
// sonst über 20 px groß, bei „dünn“ kaum noch zu sehen.
export function darstellungsWerte(project) {
  const w = darstellungsWahl(project);
  const linie = STUFEN.linie[w.linie];
  return { rahmen: STUFEN.rahmen[w.rahmen], linie, spitze: Math.round(12.8 * Math.sqrt(linie / 1.6) * 10) / 10 };
}
