// Aufklappliste für Felder mit Vorschlägen (Typ, Zone, Port, Zweck). Die Liste des Browsers
// (input list=…) zeigt nur Werte, die zum Feldinhalt passen – in einem ausgefüllten Feld also
// fast nichts, und abschalten lässt sich das nicht. Diese hier zeigt immer alle: beim Tippen
// rücken Treffer nach oben, der Rest bleibt darunter stehen. Freier Text geht weiterhin; passt
// er zu keinem Wert, schließt sich die Liste, statt die Felder darunter zu verdecken.
// Die Werte kommen aus einem <datalist>, auf das das Feld mit data-liste verweist.
import { esc } from './texte.js';

const FELD = 'input[data-liste]';

// Attribute für ein Feld mit Vorschlägen; autocomplete aus, sonst legt der Browser seinen
// eigenen Verlauf über die Liste.
export const vorschlagAttribute = (liste) => `data-liste="${esc(liste)}" autocomplete="off" role="combobox" aria-expanded="false"`;

// 0 = beginnt mit der Eingabe, 1 = enthält sie (auch im Zusatztext, z. B. „RDP“), 2 = Rest.
function rang(option, suche) {
  if (!suche) return 0;
  const wert = option.wert.toLowerCase();
  if (wert.startsWith(suche)) return 0;
  return wert.includes(suche) || option.zusatz.toLowerCase().includes(suche) ? 1 : 2;
}

export function mountVorschlaege(doc = document) {
  let liste = null; // die offene Aufklappliste
  let feld = null; // das Feld, zu dem sie gehört
  let aktiv = -1;
  let bewegt = false; // mit den Pfeiltasten gewählt – erst dann gehören Enter und Tab der Liste
  let uebernimmt = false;

  const eintraege = () => [...liste.children];

  const schliesse = () => {
    if (!liste) return;
    liste.remove();
    feld.setAttribute('aria-expanded', 'false');
    feld.removeAttribute('aria-controls');
    feld.removeAttribute('aria-activedescendant');
    liste = null;
    feld = null;
  };

  // Unter dem Feld, bei zu wenig Platz darüber (die Tabellen liegen am unteren Rand).
  const platziere = () => {
    const r = feld.getBoundingClientRect();
    const { innerHeight, innerWidth } = doc.defaultView;
    const unten = innerHeight - r.bottom - 8;
    const oben = r.top - 8;
    const nachOben = unten < Math.min(liste.scrollHeight, 180) && oben > unten;
    liste.style.maxHeight = `${Math.max(60, Math.min(280, nachOben ? oben : unten))}px`;
    liste.style.minWidth = `${r.width}px`;
    liste.style.left = `${Math.max(4, Math.min(r.left, innerWidth - liste.offsetWidth - 4))}px`;
    liste.style.top = nachOben ? 'auto' : `${r.bottom + 2}px`;
    liste.style.bottom = nachOben ? `${innerHeight - r.top + 2}px` : 'auto';
  };

  // Werte aus dem <datalist>, dazu was in gleichartigen Feldern steht, aber noch nicht im Projekt
  // ist: die Zeile für eine neue Verbindung, andere Anschlüsse im offenen Gerätedialog. Ports
  // nicht – deren Vorschläge gelten nur für das jeweilige Gerätepaar.
  const sammle = (f) => {
    const quelle = f.dataset.liste && doc.getElementById(f.dataset.liste);
    const optionen = [...(quelle?.options ?? [])].map((o) => ({ wert: o.value, zusatz: o.getAttribute('label') ?? '' }));
    if (f.name === 'port') return optionen;
    const bekannt = new Set(optionen.map((o) => o.wert));
    for (const g of doc.querySelectorAll(FELD)) {
      const wert = g.value.trim();
      if (g === f || g.name !== f.name || !wert || bekannt.has(wert)) continue;
      bekannt.add(wert);
      optionen.push({ wert, zusatz: '' });
    }
    return optionen;
  };

  const markiere = (nr) => {
    aktiv = nr;
    eintraege().forEach((o, i) => {
      o.classList.toggle('aktiv', i === nr);
      o.setAttribute('aria-selected', String(i === nr));
    });
    const o = eintraege()[nr];
    if (!o) return void feld.removeAttribute('aria-activedescendant');
    feld.setAttribute('aria-activedescendant', o.id);
    o.scrollIntoView?.({ block: 'nearest' });
  };

  const zeige = (f, suche = '') => {
    schliesse();
    if (f.readOnly || f.disabled) return;
    const optionen = sammle(f);
    const s = suche.trim().toLowerCase();
    if (!optionen.some((o) => rang(o, s) < 2)) return;
    const sortiert = optionen.map((o) => [rang(o, s), o]).sort((a, b) => a[0] - b[0]).map(([, o]) => o);
    feld = f;
    liste = doc.createElement('div');
    liste.className = 'vorschlaege';
    liste.id = 'vorschlaege';
    liste.setAttribute('role', 'listbox');
    liste.innerHTML = sortiert.map((o, i) => `<div role="option" id="vorschlag-${i}" data-wert="${esc(o.wert)}"${o.wert === f.value ? ' class="aktuell"' : ''}>${esc(o.wert)}${o.zusatz ? `<span class="zusatz">${esc(o.zusatz)}</span>` : ''}</div>`).join('');
    doc.body.append(liste);
    f.setAttribute('aria-expanded', 'true');
    f.setAttribute('aria-controls', liste.id);
    aktiv = sortiert.findIndex((o) => o.wert === f.value);
    bewegt = false;
    platziere();
    if (!s) eintraege()[aktiv]?.scrollIntoView?.({ block: 'nearest' });
    // Fokus im Feld lassen, sonst schlösse sich die Liste vor dem Klick.
    liste.addEventListener('mousedown', (e) => e.preventDefault());
    liste.addEventListener('click', (e) => {
      const o = e.target.closest('[role="option"]');
      if (o) uebernimm(o.dataset.wert);
    });
  };

  // Wie eine Eingabe von Hand: input und change, damit Tabellen und Dialoge nichts Neues brauchen.
  const uebernimm = (wert) => {
    const f = feld;
    schliesse();
    if (f.value === wert) return;
    f.value = wert;
    uebernimmt = true;
    for (const art of ['input', 'change']) f.dispatchEvent(new doc.defaultView.Event(art, { bubbles: true }));
    uebernimmt = false;
  };

  doc.addEventListener('click', (e) => {
    const f = e.target.closest?.(FELD);
    if (f && f !== feld) zeige(f);
  });
  doc.addEventListener('input', (e) => {
    if (!uebernimmt && e.target.matches?.(FELD)) zeige(e.target, e.target.value);
  });
  doc.addEventListener('focusout', (e) => { if (e.target === feld) schliesse(); });

  // In der Capture-Phase: Esc und Enter sollen bei offener Liste nicht bis zum Dialog kommen.
  doc.addEventListener('keydown', (e) => {
    const f = e.target.closest?.(FELD);
    if (!f || e.isComposing) return;
    const pfeil = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (pfeil) {
      if (f !== feld) zeige(f);
      else {
        const n = eintraege().length;
        bewegt = true;
        markiere(aktiv < 0 && pfeil < 0 ? n - 1 : (aktiv + pfeil + n) % n);
      }
      if (f === feld) e.preventDefault();
      return;
    }
    if (f !== feld) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      schliesse();
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      if (!bewegt) return void schliesse();
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
      }
      uebernimm(eintraege()[aktiv].dataset.wert);
    }
  }, true);

  // Beim Scrollen mitgehen; ist das Feld nicht mehr zu sehen, schließen.
  const nachziehen = (e) => {
    if (!liste || e.target === liste) return;
    const r = feld.getBoundingClientRect();
    if (doc.elementFromPoint?.(r.left + Math.min(10, r.width / 2), r.top + r.height / 2) === feld) platziere();
    else schliesse();
  };
  doc.addEventListener('scroll', nachziehen, true);
  doc.defaultView.addEventListener('resize', nachziehen);
}
