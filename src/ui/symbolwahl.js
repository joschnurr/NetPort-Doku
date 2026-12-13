// Symbolauswahl in Geräte- und Typ-Dialog: „kein“, die eingebauten Symbole und ein eigenes
// Bild. Eigene Rasterbilder werden auf 64 px verkleinert (als PNG), SVG bleibt wie es ist –
// beides als data:-URL, damit die Datei offline und ohne Nachladen auskommt.
import { T, esc } from './texte.js';
import { SYMBOLE, BILD_MAX, istBild, symbolIcon } from '../core/symbole.js';

const BILD_KANTE = 64;

const option = (wert, inhalt, titel, gewaehlt) => `<label class="symbol-option" title="${esc(titel)}">
  <input type="radio" name="symbol" value="${esc(wert)}"${gewaehlt ? ' checked' : ''}><span class="kachel">${inhalt}</span></label>`;

const eigenesOption = (bild, gewaehlt) => option(bild, symbolIcon(bild, 22), T.eigenesBild, gewaehlt);

// bilder: die eigenen Bilder der Bibliothek ([{ name, bild }]) – nach den eingebauten Symbolen.
export function symbolWahl(aktuell = '', bilder = []) {
  const ausBibliothek = bilder.some((b) => b.bild === aktuell);
  return `<fieldset class="symbolwahl"><legend>${T.symbol}</legend><div class="symbol-optionen">
    ${option('', `<span class="kein-symbol">–</span>`, T.keinSymbol, !aktuell)}
    ${Object.entries(SYMBOLE).map(([k, s]) => option(k, symbolIcon(k, 22), s.name, k === aktuell)).join('')}
    ${bilder.map((b) => option(b.bild, symbolIcon(b.bild, 22), b.name, b.bild === aktuell)).join('')}
    ${istBild(aktuell) && !ausBibliothek ? eigenesOption(aktuell, true) : ''}</div>
    <label class="bild-laden"><span>${T.eigenesBild} …</span><input type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml" hidden></label>
    </fieldset>`;
}

export const leseSymbol = (dlg) => dlg.querySelector('[name="symbol"]:checked')?.value ?? '';

const alsDataUrl = (datei) => new Promise((ok, fehler) => {
  const leser = new FileReader();
  leser.onload = () => ok(String(leser.result));
  leser.onerror = () => fehler(new Error(T.dateiNichtLesbar));
  leser.readAsDataURL(datei);
});

// Rasterbild auf höchstens 64×64 (Seitenverhältnis bleibt) – ohne Canvas (alte Browser,
// Tests) wird das Original genommen, wenn es klein genug ist.
async function verkleinere(url) {
  const leinwand = document.createElement('canvas');
  const ctx = leinwand.getContext?.('2d');
  if (!ctx) return url;
  const bild = new Image();
  await new Promise((ok, fehler) => { bild.onload = ok; bild.onerror = () => fehler(new Error(T.bildUngueltig)); bild.src = url; });
  const k = Math.min(1, BILD_KANTE / Math.max(bild.naturalWidth || 1, bild.naturalHeight || 1));
  leinwand.width = Math.max(1, Math.round(bild.naturalWidth * k));
  leinwand.height = Math.max(1, Math.round(bild.naturalHeight * k));
  ctx.drawImage(bild, 0, 0, leinwand.width, leinwand.height);
  return leinwand.toDataURL('image/png');
}

export async function bildZuSymbol(datei) {
  const url = await alsDataUrl(datei);
  const ergebnis = url.startsWith('data:image/svg+xml;') ? url : await verkleinere(url).catch(() => url);
  if (ergebnis.length > BILD_MAX) throw new Error(T.bildZuGross);
  if (!istBild(ergebnis)) throw new Error(T.bildUngueltig);
  return ergebnis;
}

// Im geöffneten Dialog: Bild wählen → auswählen (neue Option, falls es noch keine gibt) und
// beiNeuemBild(name, bild) melden – der Aufrufer nimmt es in die Bibliothek auf.
export function verdrahteSymbolWahl(dlg, beiNeuemBild = () => {}) {
  dlg.querySelector('.bild-laden input')?.addEventListener('change', async (e) => {
    const datei = e.target.files?.[0];
    e.target.value = '';
    if (!datei) return;
    try {
      const bild = await bildZuSymbol(datei);
      const name = datei.name.replace(/\.[^.]+$/, '');
      const optionen = dlg.querySelector('.symbol-optionen');
      const da = [...optionen.querySelectorAll('[name="symbol"]')].find((o) => o.value === bild);
      if (da) da.checked = true;
      else optionen.insertAdjacentHTML('beforeend', option(bild, symbolIcon(bild, 22), name, true));
      dlg.querySelector('.fehler').textContent = '';
      beiNeuemBild(name, bild);
    } catch (err) {
      dlg.querySelector('.fehler').textContent = err.message;
    }
  });
}
