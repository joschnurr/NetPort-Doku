// Linke Leiste (Gerätepool + Geräte) anpinnen oder ausblenden – ausgeblendet bleibt nur ein
// schmaler Streifen am Rand, und das Blatt bekommt den Platz. Zeigen (Maus) oder Tippen auf den
// Streifen klappt die Leiste über dem Blatt auf; verlässt die Maus sie, klappt sie wieder zu
// (nicht während ein Typ aufs Blatt gezogen wird). Die Wahl merkt sich der Browser.
import { T } from './texte.js';

const KEY = 'netzplan.leiste';
const sicher = (fn, ersatz = null) => { try { return fn(); } catch { return ersatz; } };

export function mountLeiste(app, leiste, { win = window, beiAenderung = () => {} } = {}) {
  let angepinnt = sicher(() => win.localStorage?.getItem(KEY)) !== 'aus';
  let ziehen = false;
  const knopf = leiste.querySelector('[data-aktion="leiste"]');
  const streifen = leiste.querySelector('.leiste-streifen');

  const zeige = () => {
    app.classList.toggle('leiste-zu', !angepinnt);
    if (angepinnt) leiste.classList.remove('offen');
    knopf.textContent = angepinnt ? '⇤' : '📌';
    knopf.title = angepinnt ? T.leisteAusblenden : T.leisteAnpinnen;
    knopf.setAttribute('aria-pressed', String(angepinnt));
  };
  const setze = (an) => {
    if (an === angepinnt) return;
    angepinnt = an;
    sicher(() => win.localStorage?.setItem(KEY, an ? 'an' : 'aus'));
    zeige();
    beiAenderung();
  };
  const oeffne = () => { if (!angepinnt) leiste.classList.add('offen'); };
  const schliesse = () => { if (!angepinnt && !ziehen) leiste.classList.remove('offen'); };

  knopf.addEventListener('click', () => setze(!angepinnt));
  streifen.addEventListener('click', oeffne);
  streifen.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') oeffne(); });
  leiste.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') schliesse(); });
  leiste.addEventListener('dragstart', () => { ziehen = true; });
  leiste.addEventListener('dragend', () => { ziehen = false; schliesse(); });
  // Finger: Tippen außerhalb schließt die aufgeklappte Leiste.
  win.document.addEventListener('pointerdown', (e) => { if (!leiste.contains(e.target)) schliesse(); });

  zeige();
  return { angepinnt: () => angepinnt, setze };
}
