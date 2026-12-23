// Gerätetabelle (Reiter „Geräte“): Name, Typ, IP, Zone, Bemerkung direkt in den Zellen
// ändern, sortieren, duplizieren, löschen; unten eine Zeile für ein neues Gerät. Wie bei
// der Verbindungstabelle werden nur Werte nachgezogen, solange sich die Zeilen nicht ändern –
// sonst ginge beim Tabben der Fokus verloren.
import { gewaehlteGeraete } from '../core/store.js';
import { dupliziereAuswahl } from './kopieren.js';
import { T, esc } from './texte.js';
import { updateDevice, removeDevice, zonenListe } from '../core/model.js';
import { symbolIcon } from '../core/symbole.js';
import { anschluesseVon } from '../core/anschluesse.js';
import { praefixAusEingabe, normalisiereGateway, normalisiereHostname, maskeText, IP_MAX } from '../core/netz.js';
import { netzeVon, netzVon, ordneNetzZu } from '../core/netze.js';
import { typenListe } from '../core/pool.js';
import { vorschlagAttribute } from './vorschlaege.js';
import { legeGeraetAn } from './pool-panel.js';
import { bearbeiteGeraet, zeigeFehler } from './dialogs.js';

const FELDER = [['name', T.name], ['typ', T.typ], ['hostname', T.hostname], ['ip', T.ip], ['dhcp', T.dhcpKurz], ['maske', T.maske], ['gateway', T.gateway], ['zone', T.zone], ['bemerkung', T.bemerkung]];
// Was im Feld steht: die Maske in beiden Schreibweisen, sonst der gespeicherte Text.
const anzeige = (d, k) => (k === 'maske' ? maskeText(d.maske) : (d[k] ?? ''));
// Eingabe → gespeicherter Wert, oder { error }.
const lese = (k, text) => {
  if (k === 'maske') { const r = praefixAusEingabe(text); return r.error ? r : { wert: r.praefix }; }
  if (k === 'hostname') { const r = normalisiereHostname(text); return r.error ? r : { wert: r.hostname }; }
  if (k === 'gateway') { const r = normalisiereGateway(text); return r.error ? r : { wert: r.gateway }; }
  return { wert: text };
};
const SPALTEN = [...FELDER, ['ports', T.eingangsports], ['ausgangsports', T.ausgang]];
const vergleich = (a, b) => String(a).localeCompare(String(b), 'de', { sensitivity: 'base', numeric: true });
const portText = (ports) => ports.map((p) => (p.protokoll === 'TCP' ? p.port : `${p.port}/${p.protokoll}`)).join(', ');
// Netzzellen gehören bei mehreren Anschlüssen nicht eindeutig zu einem – dann gesperrt mit
// Hinweis auf den Gerätedialog; Ports je Anschluss in eigener Zeile („X1: 3389“, „X2: 502“).
// Spalte „Netz“ nur, wenn die Anlage Netze hat; Maske und Zone des Netzes sind dann nur Anzeige.
const NETZFELDER = ['ip', 'dhcp', 'maske', 'gateway', 'zone'];
const anzahl = (d) => anschluesseVon(d).length;
const sperrHinweis = (d) => (anzahl(d) > 1 ? T.mehrereAnschluesse(anzahl(d)) : '');
const portsJeAnschluss = (d, art) => (anzahl(d) > 1
  ? anschluesseVon(d).filter((a) => a[art]?.length).map((a) => `${a.name}: ${portText(a[art] ?? [])}`).join('\n') : portText(d[art] ?? []));

export function mountGeraeteTabelle(el, store) {
  let sortierung = null; // { key, richtung: 1 | -1 }
  let neuerTyp = '';
  let letzteStruktur = '';
  let nachsortieren = false;

  const netze = () => netzeVon(store.get().project);
  const netzOptionen = (d) => `<option value="">${T.keinNetz}</option>${netze().map((n) => `<option value="${esc(n.id)}"${n.id === d.netz ? ' selected' : ''}>${esc(n.name)}</option>`).join('')}`;
  const ausNetz = (d, k) => { const n = netzVon(store.get().project, d.netz); return n && (k === 'maske' || (k === 'zone' && n.zone)) ? T.ausNetz(n.name) : ''; };
  const mitNetzspalte = () => (netze().length ? SPALTEN.flatMap((s) => (s[0] === 'ip' ? [['netz', T.netz], s] : [s])) : SPALTEN);

  const sortiert = () => {
    const { devices } = store.get().project;
    if (!sortierung) return devices;
    const wert = (d) => {
      if (['ports', 'ausgangsports'].includes(sortierung.key)) return portText(d[sortierung.key] ?? []);
      if (sortierung.key === 'netz') return netzVon(store.get().project, d.netz)?.name ?? '';
      if (sortierung.key === 'dhcp') return d.dhcp ? '0' : '1';
      if (sortierung.key === 'maske') return Number.isInteger(d.maske) ? String(d.maske).padStart(2, '0') : '';
      return d[sortierung.key] ?? '';
    };
    return [...devices].sort((a, b) => sortierung.richtung * vergleich(wert(a), wert(b)));
  };

  const zeile = (d, auswahl) => `<tr data-device="${esc(d.id)}"${gewaehlteGeraete(auswahl).includes(d.id) ? ' class="ausgewaehlt"' : ''}>
    <td class="symbolzelle" data-symbol="${esc(d.symbol)}">${symbolIcon(d.symbol, 18)}</td>
    ${FELDER.map(([k]) => (k === 'ip' && netze().length ? `<td><select name="netz"${anzahl(d) > 1 ? ' disabled' : ''} title="${esc(sperrHinweis(d))}">${netzOptionen(d)}</select></td>` : '') + (k === 'dhcp' ? `<td class="dhcpzelle"><input type="checkbox" name="dhcp"${d.dhcp ? ' checked' : ''}${anzahl(d) > 1 ? ' disabled' : ''} title="${esc(sperrHinweis(d) || T.dhcpHinweis)}"></td>` : `<td><input name="${k}" value="${esc(anzeige(d, k))}"${k === 'maske' ? ` placeholder="${T.maskeHinweis}" title="${T.maskeHinweis}"` : ''}${k === 'typ' ? ` ${vorschlagAttribute('geraete-typen')}` : ''}${k === 'zone' ? ` ${vorschlagAttribute('geraete-zonen')}` : ''}${k === 'ip' ? ` maxlength="${IP_MAX}"` : ''}${NETZFELDER.includes(k) && (anzahl(d) > 1 || ausNetz(d, k)) ? ` readonly title="${esc(sperrHinweis(d) || ausNetz(d, k))}"` : ''}></td>`)).join('')}
    <td><div class="ports">${esc(portsJeAnschluss(d, 'ports'))}</div></td><td><div class="ports aus">${esc(portsJeAnschluss(d, 'ausgangsports'))}</div></td>
    <td class="knoepfe-zelle"><button data-aktion="bearbeiten" title="${T.bearbeitenPorts}">✎</button><button data-aktion="duplizieren" title="${T.duplizieren}">⧉</button><button data-aktion="loeschen" title="${T.geraetLoeschen}">×</button></td></tr>`;

  const baue = () => {
    const { pool, auswahl } = store.get();
    const pfeil = (key) => (sortierung?.key === key ? (sortierung.richtung > 0 ? ' ▲' : ' ▼') : '');
    el.innerHTML = `<datalist id="geraete-zonen"></datalist><datalist id="geraete-typen"></datalist>
      <table class="verbindungen geraete-tabelle"><thead><tr><th></th>${mitNetzspalte().map(([k, l]) => `<th data-sort="${k}">${l}${pfeil(k)}</th>`).join('')}<th></th></tr></thead>
      <tbody>${sortiert().map((d) => zeile(d, auswahl)).join('')}</tbody>
      <tfoot><tr data-rolle="neues-geraet"><td></td><td colspan="2"><select name="neuer-typ"><option value="">${T.typWaehlen}</option>${pool.typen
        .map((t) => `<option${t.name === neuerTyp ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select></td>
        <td colspan="10"><button data-aktion="geraet-hinzufuegen">${T.geraetHinzufuegen}</button></td></tr></tfoot></table>`;
  };

  const aktualisiere = () => {
    const { project, auswahl } = store.get();
    const zeilen = new Map([...el.querySelectorAll('tr[data-device]')].map((tr) => [tr.dataset.device, tr]));
    for (const d of project.devices) {
      const tr = zeilen.get(d.id);
      tr.classList.toggle('ausgewaehlt', gewaehlteGeraete(auswahl).includes(d.id));
      for (const [k] of FELDER) {
        const f = tr.querySelector(`[name="${k}"]`);
        if (k === 'dhcp') { f.checked = d.dhcp; continue; }
        if (f !== document.activeElement && f.value !== anzeige(d, k)) f.value = anzeige(d, k);
      }
      const wahl = tr.querySelector('[name="netz"]');
      if (wahl) { wahl.innerHTML = netzOptionen(d); wahl.disabled = anzahl(d) > 1; wahl.title = sperrHinweis(d); }
      const icon = symbolIcon(d.symbol, 18);
      const zelle = tr.querySelector('.symbolzelle');
      if (zelle.dataset.symbol !== d.symbol) { zelle.innerHTML = icon; zelle.dataset.symbol = d.symbol; }
      for (const k of NETZFELDER) {
        const f = tr.querySelector(`[name="${k}"]`);
        if (k === 'dhcp') { f.disabled = anzahl(d) > 1; f.title = sperrHinweis(d) || T.dhcpHinweis; continue; }
        f.readOnly = anzahl(d) > 1 || Boolean(ausNetz(d, k));
        f.title = sperrHinweis(d) || ausNetz(d, k) || (k === 'maske' ? T.maskeHinweis : '');
      }
      tr.querySelector('.ports').textContent = portsJeAnschluss(d, 'ports');
      tr.querySelector('.ports.aus').textContent = portsJeAnschluss(d, 'ausgangsports');
    }
  };

  const bearbeitetGerade = () => el.contains(document.activeElement) && document.activeElement.closest('tbody');

  // Schon verwendete Zonen und Typen als Vorschläge – nur die Listen nachziehen, damit der Fokus bleibt.
  const zeigeVorschlaege = () => {
    const { project, pool } = store.get();
    for (const [id, werte] of [['geraete-zonen', zonenListe(project)], ['geraete-typen', typenListe(pool, project)]]) {
      const liste = el.querySelector(`#${id}`);
      const html = werte.map((w) => `<option value="${esc(w)}">`).join('');
      if (liste && liste.innerHTML !== html) liste.innerHTML = html;
    }
  };

  const render = () => {
    zeichne();
    zeigeVorschlaege();
  };

  const zeichne = () => {
    const { pool } = store.get();
    const reihenfolge = sortiert().map((d) => d.id);
    const rest = [pool.typen.map((t) => t.name), sortierung, netze().length > 0];
    const struktur = JSON.stringify([reihenfolge, ...rest]);
    if (struktur === letzteStruktur) return void aktualisiere();
    const vorher = letzteStruktur ? JSON.parse(letzteStruktur) : null;
    const nurUmsortiert = vorher && JSON.stringify(vorher.slice(1)) === JSON.stringify(rest)
      && JSON.stringify([...vorher[0]].sort()) === JSON.stringify([...reihenfolge].sort());
    if (nurUmsortiert && bearbeitetGerade()) {
      nachsortieren = true;
      return void aktualisiere();
    }
    nachsortieren = false;
    letzteStruktur = struktur;
    baue();
  };

  el.addEventListener('focusout', (e) => { if (nachsortieren && !el.contains(e.relatedTarget)) render(); });

  el.addEventListener('change', (e) => {
    const f = e.target;
    if (f.name === 'neuer-typ') { neuerTyp = f.value; return; }
    const id = f.closest('tr[data-device]')?.dataset.device;
    if (id && f.name === 'netz') return void store.apply((p) => ordneNetzZu(p, id, anschluesseVon(p.devices.find((d) => d.id === id))[0].id, f.value));
    if (!id || !FELDER.some(([k]) => k === f.name)) return;
    if (f.name === 'dhcp') return void store.apply((p) => updateDevice(p, id, { dhcp: f.checked }));
    const wert = f.value.trim();
    if (f.name === 'name' && !wert) {
      zeigeFehler(T.nameLeer);
      f.value = store.get().project.devices.find((d) => d.id === id)?.name ?? '';
      return;
    }
    const r = lese(f.name, wert);
    const geraet = store.get().project.devices.find((d) => d.id === id);
    if (r.error) {
      zeigeFehler(r.error);
      if (geraet) f.value = anzeige(geraet, f.name);
      return;
    }
    store.apply((p) => (p.devices.find((d) => d.id === id)?.[f.name] === r.wert ? p : updateDevice(p, id, { [f.name]: r.wert })));
    // Auch im noch fokussierten Feld die einheitliche Schreibweise zeigen (z. B. /24 → 255.255.255.0 /24).
    const neu = store.get().project.devices.find((d) => d.id === id);
    if (neu) f.value = anzeige(neu, f.name);
  });

  el.addEventListener('click', (e) => {
    const sort = e.target.closest('th[data-sort]');
    if (sort) {
      const key = sort.dataset.sort;
      sortierung = sortierung?.key === key ? { key, richtung: -sortierung.richtung } : { key, richtung: 1 };
      return void render();
    }
    const aktion = e.target.closest('[data-aktion]')?.dataset.aktion;
    const id = e.target.closest('tr[data-device]')?.dataset.device;
    if (aktion === 'geraet-hinzufuegen') {
      if (!neuerTyp) return void zeigeFehler(T.typWaehlenFehler);
      legeGeraetAn(store, neuerTyp);
    } else if (aktion === 'bearbeiten' && id) bearbeiteGeraet(store, id);
    else if (aktion === 'duplizieren' && id) dupliziereAuswahl(store, id);
    else if (aktion === 'loeschen' && id) store.apply((p) => removeDevice(p, id));
    else if (id && !e.target.closest('input, select, button')) store.setAuswahl({ art: 'device', id });
  });
  el.addEventListener('focusin', (e) => {
    const id = e.target.closest('tr[data-device]')?.dataset.device;
    if (id && store.get().auswahl?.id !== id) store.setAuswahl({ art: 'device', id });
  });
  el.addEventListener('dblclick', (e) => {
    const id = e.target.closest('tr[data-device]')?.dataset.device;
    if (id && !e.target.closest('input, select, button')) bearbeiteGeraet(store, id);
  });

  store.subscribe(render);
  render();
}
