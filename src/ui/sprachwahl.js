// Sprache wechseln: Wahl merken und die Seite neu laden. Der aktuelle Stand (auch ungespeichert)
// wandert über den sessionStorage dieses Tabs mit; der Verweis auf die geöffnete Datei kommt aus
// der Liste der zuletzt geöffneten Dateien zurück (files.js, stelleNachNeuladenHer).
import { KEY_SPRACHE, SPRACH_WAHL, SPRACHE, gemerkteWahl } from '../core/sprache.js';
import { serializeProject } from '../core/io.js';
import { aktuelleDatei, mitDateiverweis } from './files.js';
import { zeigeFehler } from './dialogs.js';
import { T } from './texte.js';

export const KEY_NEULADEN = 'netzplan.neuladen';
export const NAMEN = { auto: T.spracheAuto, de: 'Deutsch', en: 'English' };
export const sprachWahl = () => gemerkteWahl(window.localStorage);
export const spracheKurz = SPRACHE.toUpperCase();

let laedtNeu = false;
export const wechseltSprache = () => laedtNeu;

export function setzeSprache(store, wahl, neuLaden = () => window.location.reload()) {
  if (!SPRACH_WAHL.includes(wahl) || wahl === sprachWahl()) return;
  try {
    const stand = { projekt: serializeProject(store.get().project), datei: aktuelleDatei(), verweis: mitDateiverweis(), ungespeichert: store.isDirty() };
    window.sessionStorage.setItem(KEY_NEULADEN, JSON.stringify(stand));
    window.localStorage.setItem(KEY_SPRACHE, wahl);
  } catch {
    try { window.sessionStorage.removeItem(KEY_NEULADEN); } catch { /* gesperrt */ }
    zeigeFehler(T.spracheWechselFehler);
    return;
  }
  store.verwerfeNotfallkopie(); // der Stand reist mit, sonst käme nach dem Laden die Frage danach
  laedtNeu = true;
  neuLaden();
}
