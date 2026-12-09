// Hell/Dunkel: Wahl „hell“, „dunkel“ oder „system“ (folgt dem Betriebssystem), gemerkt im
// Browser. Gesetzt wird immer das wirksame Thema als data-thema am <html> – das Stylesheet
// kennt nur „dunkel“; Druck und PNG bleiben unabhängig davon hell.
const KEY = 'netzplan.thema';
export const THEMEN = ['system', 'hell', 'dunkel'];

const sicher = (fn, ersatz = null) => { try { return fn(); } catch { return ersatz; } };

export function mountThema(win = window) {
  const medien = sicher(() => win.matchMedia?.('(prefers-color-scheme: dark)'));
  let wahl = sicher(() => win.localStorage?.getItem(KEY));
  if (!THEMEN.includes(wahl)) wahl = 'system';
  const hoerer = new Set();

  const wirksam = () => (wahl === 'system' ? (medien?.matches ? 'dunkel' : 'hell') : wahl);
  const anwenden = () => {
    win.document.documentElement.dataset.thema = wirksam();
    for (const h of hoerer) h();
  };
  medien?.addEventListener?.('change', () => { if (wahl === 'system') anwenden(); });
  anwenden();

  return {
    wahl: () => wahl,
    wirksam,
    setze(neu) {
      if (!THEMEN.includes(neu)) return;
      wahl = neu;
      sicher(() => win.localStorage?.setItem(KEY, neu));
      anwenden();
    },
    subscribe(h) { hoerer.add(h); return () => hoerer.delete(h); },
  };
}
