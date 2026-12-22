// Sprache der Oberfläche, der Ausgaben und des Handbuchs: Deutsch oder Englisch. Sie steht beim
// Laden der Seite fest (ein Wechsel lädt neu, siehe ui/sprachwahl.js) – so dürfen auch Konstanten
// wie Spaltennamen übersetzt sein. Wahl „auto“ folgt dem Browser: Deutsch, sonst Englisch.
// Die Projektdatei kennt keine Sprache; der Import versteht Spaltennamen beider Sprachen.
export const KEY_SPRACHE = 'netzplan.sprache';
export const SPRACH_WAHL = ['auto', 'de', 'en'];

export function gemerkteWahl(storage) {
  try {
    const w = storage?.getItem(KEY_SPRACHE);
    return SPRACH_WAHL.includes(w) ? w : 'auto';
  } catch { return 'auto'; }
}

export const ermittleSprache = (wahl, browser) => (wahl === 'de' || wahl === 'en' ? wahl : (/^de\b/i.test(browser || 'de') ? 'de' : 'en'));

const imBrowser = typeof document !== 'undefined';
const speicher = () => { try { return globalThis.localStorage; } catch { return null; } };
export const SPRACHE = imBrowser ? ermittleSprache(gemerkteWahl(speicher()), globalThis.navigator?.language) : 'de';

// Text in der aktiven Sprache.
export const tr = (de, en) => (SPRACHE === 'en' ? en : de);
