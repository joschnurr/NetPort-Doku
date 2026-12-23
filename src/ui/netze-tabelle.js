// Reiter „Netze“: Netze der Anlage direkt in den Zellen ändern, anlegen, löschen und aus vorhandenen
// Adressen vorschlagen. Wie in den anderen Tabellen werden nur Werte nachgezogen, solange sich die
// Zeilen nicht ändern (Fokus).
import { T, esc } from './texte.js';
import { netzeVon, bereichText, neuesNetz, aendereNetz, loescheNetz, anzahlImNetz, schlageNetzeVor, uebernehmeVorschlaege } from '../core/netze.js';
import { zonenListe } from '../core/model.js';
import { vorschlagAttribute } from './vorschlaege.js';
import { oeffne, zeigeFehler, zeigeHinweis } from './dialogs.js';

const TEXTFELDER = ['name', 'bereich', 'gateway', 'vlan', 'zone'];
const anzeige = (n, k) => (k === 'bereich' ? bereichText(n) : k === 'vlan' ? String(n.vlan ?? '') : n[k]);

export function mountNetzeTabelle(el, store) {
  let letzteStruktur = '';
  const projekt = () => store.get().project;
  const feld = (k, wert) => `<input name="${k}" value="${esc(wert)}" aria-label="${T[k === 'bereich' ? 'netzBereich' : k]}"${k === 'bereich' ? ' placeholder="10.10.20.0/24"' : ''}${k === 'zone' ? ` ${vorschlagAttribute('netze-zonen')}` : ''}${k === 'vlan' ? ' inputmode="numeric"' : ''}>`;

  const zeile = (n) => `<tr data-netz="${esc(n.id)}">${TEXTFELDER.map((k) => `<td>${feld(k, anzeige(n, k))}</td>`).join('')}
    <td class="anzahl">${anzahlImNetz(projekt(), n.id)}</td><td class="knoepfe-zelle"><button data-aktion="netz-loeschen" title="${T.netzLoeschen}">×</button></td></tr>`;

  const baue = () => {
    const netze = netzeVon(projekt());
    const kopf = [T.name, T.netzBereich, T.gateway, T.vlan, T.zone, T.netzAnschluesse];
    el.innerHTML = `<datalist id="netze-zonen"></datalist>${netze.length ? '' : `<p class="leer netze-leer">${T.netzeLeer}</p>`}
      <table class="verbindungen netze-tabelle"><thead><tr>${kopf.map((k) => `<th>${k}</th>`).join('')}<th></th></tr></thead>
      <tbody>${netze.map(zeile).join('')}</tbody>
      <tfoot><tr data-rolle="neues-netz"><td>${feld('name', '')}</td><td>${feld('bereich', '')}</td>
        <td colspan="5"><button data-aktion="netz-hinzufuegen">${T.netzHinzufuegen}</button> <button data-aktion="netze-vorschlagen">${T.netzeVorschlagen}</button></td></tr></tfoot></table>`;
  };

  const setze = (f, wert) => { if (f !== document.activeElement && f.value !== wert) f.value = wert; };
  const aktualisiere = () => {
    for (const n of netzeVon(projekt())) {
      const tr = el.querySelector(`tr[data-netz="${n.id}"]`);
      for (const k of TEXTFELDER) setze(tr.querySelector(`[name="${k}"]`), anzeige(n, k));
      tr.querySelector('.anzahl').textContent = anzahlImNetz(projekt(), n.id);
    }
  };

  const render = () => {
    const struktur = JSON.stringify(netzeVon(projekt()).map((n) => n.id));
    if (struktur === letzteStruktur) aktualisiere(); else { letzteStruktur = struktur; baue(); }
    const liste = el.querySelector('#netze-zonen');
    const html = zonenListe(projekt()).map((z) => `<option value="${esc(z)}">`).join('');
    if (liste.innerHTML !== html) liste.innerHTML = html;
  };

  el.addEventListener('change', (e) => {
    const f = e.target;
    const id = f.closest('tr[data-netz]')?.dataset.netz;
    if (!id) return;
    const r = store.apply((p) => aendereNetz(p, id, { [f.name]: f.value.trim() }));
    if (r.error) zeigeFehler(r.error);
    const n = netzeVon(projekt()).find((x) => x.id === id);
    if (n) f.value = anzeige(n, f.name); // Fehler: alter Wert, sonst einheitliche Schreibweise
  });

  const hinzufuegen = () => {
    const wert = (k) => el.querySelector(`[data-rolle="neues-netz"] [name="${k}"]`).value.trim();
    const r = store.apply((p) => neuesNetz(p, { name: wert('name'), bereich: wert('bereich') }));
    if (r.error) zeigeFehler(r.error); else el.querySelector('[data-rolle="neues-netz"] [name="name"]').focus();
  };
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.closest('[data-rolle="neues-netz"] td') && e.target.tagName === 'INPUT') hinzufuegen(); });
  el.addEventListener('click', (e) => {
    const aktion = e.target.closest('[data-aktion]')?.dataset.aktion;
    if (aktion === 'netz-hinzufuegen') hinzufuegen();
    else if (aktion === 'netze-vorschlagen') schlageVor(store);
    else if (aktion === 'netz-loeschen') {
      const id = e.target.closest('tr').dataset.netz;
      const n = netzeVon(projekt()).find((x) => x.id === id); const anzahl = anzahlImNetz(projekt(), id);
      if (!anzahl || window.confirm(T.netzLoeschenFrage(n.name, anzahl))) store.apply((p) => loescheNetz(p, id));
    }
  });

  store.subscribe(render);
  render();
}

// Dialog: aus vorhandenen Adressen erkannte Netze ankreuzen, benennen.
function schlageVor(store) {
  const { project } = store.get();
  const liste = schlageNetzeVor(project);
  if (!liste.length) return void zeigeHinweis(T.netzeKeineVorschlaege);
  const geraete = (v) => v.anschluesse.map((x) => project.devices.find((d) => d.id === x.geraet).name).join(', ');
  oeffne(T.dlgNetzeVorschlag, `<p class="leer">${T.netzeVorschlagHinweis}</p><table class="verbindungen netz-vorschlaege"><thead><tr><th></th>${[T.name, T.netzBereich, T.geraete].map((k) => `<th>${k}</th>`).join('')}</tr></thead>
    <tbody>${liste.map((v, i) => `<tr data-vorschlag="${i}"><td><input type="checkbox" name="an" checked aria-label="${T.netzUebernehmen}"></td>
      <td>${v.vorhanden ? `${esc(v.name)} <span class="leer">${T.netzVorhanden}</span>` : `<input name="name" value="${esc(v.name)}" aria-label="${T.name}">`}</td><td>${esc(v.bereich)}</td><td class="geraete">${esc(geraete(v))}</td></tr>`).join('')}</tbody></table>`, (d) => {
    const gewaehlt = [...d.querySelectorAll('tr[data-vorschlag]')].filter((tr) => tr.querySelector('[name="an"]').checked).map((tr) => {
      const v = liste[Number(tr.dataset.vorschlag)];
      return v.vorhanden ? v : { ...v, name: tr.querySelector('[name="name"]').value.trim() };
    });
    return store.apply((p) => uebernehmeVorschlaege(p, gewaehlt));
  });
}
