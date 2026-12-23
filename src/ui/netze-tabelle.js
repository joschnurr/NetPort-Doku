// Reiter „Netze“: Netze der Anlage direkt in den Zellen ändern, anlegen, löschen und aus vorhandenen
// Adressen vorschlagen; darunter die NAT-Adressen (IP außen) aller Anschlüsse in lokalen Netzen –
// hier statt in der Geräteliste, weil dort Geräte mit mehreren Anschlüssen gesperrt sind. Wie in den
// anderen Tabellen werden nur Werte nachgezogen, solange sich die Zeilen nicht ändern (Fokus).
import { T, esc } from './texte.js';
import { netzeVon, bereichText, neuesNetz, aendereNetz, loescheNetz, anzahlImNetz, natListe, leseAussen, schlageNetzeVor, uebernehmeVorschlaege } from '../core/netze.js';
import { anschluesseVon } from '../core/anschluesse.js';
import { updateDevice, zonenListe } from '../core/model.js';
import { vorschlagAttribute } from './vorschlaege.js';
import { oeffne, zeigeFehler, zeigeHinweis } from './dialogs.js';

const TEXTFELDER = ['name', 'bereich', 'gateway', 'vlan', 'zone'];
const anzeige = (n, k) => (k === 'bereich' ? bereichText(n) : k === 'vlan' ? String(n.vlan ?? '') : n[k]);
const option = (wert, text, an) => `<option value="${esc(wert)}"${an ? ' selected' : ''}>${esc(text)}</option>`;

export function mountNetzeTabelle(el, store) {
  let letzteStruktur = '';
  const projekt = () => store.get().project;
  const normale = () => netzeVon(projekt()).filter((n) => !n.lokal);
  const hinterOptionen = (n) => option('', T.keinNetz, !n.hinter) + normale().filter((x) => x.id !== n.id).map((x) => option(x.id, x.name, x.id === n.hinter)).join('');
  const feld = (k, wert) => `<input name="${k}" value="${esc(wert)}" aria-label="${T[k === 'bereich' ? 'netzBereich' : k]}"${k === 'bereich' ? ' placeholder="10.10.20.0/24"' : ''}${k === 'zone' ? ` ${vorschlagAttribute('netze-zonen')}` : ''}${k === 'vlan' ? ' inputmode="numeric"' : ''}>`;

  const zeile = (n) => `<tr data-netz="${esc(n.id)}">${TEXTFELDER.map((k) => `<td>${feld(k, anzeige(n, k))}</td>`).join('')}
    <td class="hakenzelle"><input type="checkbox" name="lokal"${n.lokal ? ' checked' : ''} title="${T.netzLokalHinweis}" aria-label="${T.netzLokal}"></td>
    <td><select name="hinter" title="${T.netzHinterHinweis}" aria-label="${T.netzHinter}"${n.lokal ? '' : ' disabled'}>${hinterOptionen(n)}</select></td>
    <td class="anzahl">${anzahlImNetz(projekt(), n.id)}</td><td class="knoepfe-zelle"><button data-aktion="netz-loeschen" title="${T.netzLoeschen}">×</button></td></tr>`;
  const natZeile = ({ netz, geraet, anschluss, hinter }) => `<tr data-geraet="${esc(geraet.id)}" data-anschluss="${esc(anschluss.id)}">
    <td class="nat-netz">${esc(netz.name)}</td><td class="nat-geraet">${esc(geraet.name)}</td><td class="nat-anschluss">${esc(anschluss.name)}</td><td class="nat-innen">${esc(anschluss.ip)}</td>
    <td><input name="ipAussen" value="${esc(anschluss.ipAussen ?? '')}" placeholder="${T.natLeer}" aria-label="${T.ipAussen}"></td><td class="nat-hinter">${esc(hinter.name)}</td></tr>`;

  const baue = () => {
    const netze = netzeVon(projekt()); const nat = natListe(projekt());
    const kopf = [T.name, T.netzBereich, T.gateway, T.vlan, T.zone, T.netzLokal, T.netzHinter, T.netzAnschluesse];
    el.innerHTML = `<datalist id="netze-zonen"></datalist>${netze.length ? '' : `<p class="leer netze-leer">${T.netzeLeer}</p>`}
      <table class="verbindungen netze-tabelle"><thead><tr>${kopf.map((k) => `<th>${k}</th>`).join('')}<th></th></tr></thead>
      <tbody>${netze.map(zeile).join('')}</tbody>
      <tfoot><tr data-rolle="neues-netz"><td>${feld('name', '')}</td><td>${feld('bereich', '')}</td>
        <td colspan="7"><button data-aktion="netz-hinzufuegen">${T.netzHinzufuegen}</button> <button data-aktion="netze-vorschlagen">${T.netzeVorschlagen}</button></td></tr></tfoot></table>
      ${nat.length ? `<h3 class="nat-titel">${T.natAdressen}</h3><p class="leer">${T.natHinweis}</p><table class="verbindungen nat-tabelle"><thead><tr>${[T.netzLokales, T.geraet, T.anschluss, T.ipInnen, T.ipAussen, T.netzHinter].map((k) => `<th>${k}</th>`).join('')}</tr></thead>
      <tbody>${nat.map(natZeile).join('')}</tbody></table>` : ''}`;
  };

  const setze = (f, wert) => { if (f !== document.activeElement && f.value !== wert) f.value = wert; };
  const aktualisiere = () => {
    for (const n of netzeVon(projekt())) {
      const tr = el.querySelector(`tr[data-netz="${n.id}"]`);
      for (const k of TEXTFELDER) setze(tr.querySelector(`[name="${k}"]`), anzeige(n, k));
      tr.querySelector('[name="lokal"]').checked = n.lokal;
      const h = tr.querySelector('[name="hinter"]');
      h.innerHTML = hinterOptionen(n); h.disabled = !n.lokal;
      tr.querySelector('.anzahl').textContent = anzahlImNetz(projekt(), n.id);
    }
    const zeilen = [...el.querySelectorAll('.nat-tabelle tbody tr')];
    natListe(projekt()).forEach(({ netz, geraet, anschluss, hinter }, i) => {
      const tr = zeilen[i];
      for (const [k, w] of [['netz', netz.name], ['geraet', geraet.name], ['anschluss', anschluss.name], ['innen', anschluss.ip], ['hinter', hinter.name]]) tr.querySelector(`.nat-${k}`).textContent = w;
      setze(tr.querySelector('input'), anschluss.ipAussen ?? '');
    });
  };

  const render = () => {
    const struktur = JSON.stringify([netzeVon(projekt()).map((n) => n.id), natListe(projekt()).map((z) => [z.geraet.id, z.anschluss.id])]);
    if (struktur === letzteStruktur) aktualisiere(); else { letzteStruktur = struktur; baue(); }
    const liste = el.querySelector('#netze-zonen');
    const html = zonenListe(projekt()).map((z) => `<option value="${esc(z)}">`).join('');
    if (liste.innerHTML !== html) liste.innerHTML = html;
  };

  el.addEventListener('change', (e) => {
    const f = e.target;
    const id = f.closest('tr[data-netz]')?.dataset.netz;
    if (id) {
      const wert = f.type === 'checkbox' ? f.checked : f.value.trim();
      const r = store.apply((p) => aendereNetz(p, id, { [f.name]: wert }));
      const n = netzeVon(projekt()).find((x) => x.id === id);
      if (r.error) zeigeFehler(r.error);
      if (n && f.type !== 'checkbox') f.value = f.name === 'hinter' ? n.hinter : anzeige(n, f.name); // Fehler: alter Wert, sonst einheitliche Schreibweise
      return;
    }
    const nat = f.closest('tr[data-geraet]');
    if (!nat) return;
    const d = projekt().devices.find((x) => x.id === nat.dataset.geraet);
    const alt = anschluesseVon(d).find((a) => a.id === nat.dataset.anschluss)?.ipAussen ?? '';
    const r = leseAussen(f.value);
    if (r.error) { zeigeFehler(r.error); f.value = alt; return; }
    if (r.ipAussen !== alt) store.apply((p) => updateDevice(p, d.id, { anschluesse: anschluesseVon(d).map((a) => (a.id === nat.dataset.anschluss ? { ...a, ipAussen: r.ipAussen } : a)) }));
    f.value = r.ipAussen;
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

// Dialog: aus vorhandenen Adressen erkannte Netze ankreuzen, benennen, als lokal markieren.
function schlageVor(store) {
  const { project } = store.get();
  const liste = schlageNetzeVor(project);
  if (!liste.length) return void zeigeHinweis(T.netzeKeineVorschlaege);
  const geraete = (v) => v.anschluesse.map((x) => project.devices.find((d) => d.id === x.geraet).name).join(', ');
  const dlg = oeffne(T.dlgNetzeVorschlag, `<p class="leer">${T.netzeVorschlagHinweis}</p><table class="verbindungen netz-vorschlaege"><thead><tr><th></th>${[T.name, T.netzBereich, T.netzLokal, T.netzHinter, T.geraete].map((k) => `<th>${k}</th>`).join('')}</tr></thead>
    <tbody>${liste.map((v, i) => `<tr data-vorschlag="${i}"><td><input type="checkbox" name="an" checked aria-label="${T.netzUebernehmen}"></td>
      <td>${v.vorhanden ? `${esc(v.name)} <span class="leer">${T.netzVorhanden}</span>` : `<input name="name" value="${esc(v.name)}" aria-label="${T.name}">`}</td><td>${esc(v.bereich)}</td>
      <td class="hakenzelle"><input type="checkbox" name="lokal"${v.lokal ? ' checked' : ''}${v.vorhanden ? ' disabled' : ''} aria-label="${T.netzLokal}"></td>
      <td><select name="hinter" aria-label="${T.netzHinter}"></select></td><td class="geraete">${esc(geraete(v))}</td></tr>`).join('')}</tbody></table>`, (d) => {
    const gewaehlt = [...d.querySelectorAll('tr[data-vorschlag]')].filter((tr) => tr.querySelector('[name="an"]').checked).map((tr) => {
      const v = liste[Number(tr.dataset.vorschlag)];
      return v.vorhanden ? v : { ...v, name: tr.querySelector('[name="name"]').value.trim(), lokal: tr.querySelector('[name="lokal"]').checked, hinter: tr.querySelector('[name="hinter"]').value };
    });
    return store.apply((p) => uebernehmeVorschlaege(p, gewaehlt));
  });
  // „Hinter“ bietet die normalen Netze an: vorhandene und die im Dialog nicht lokal markierten.
  const zeigeHinter = () => {
    const zeilen = [...dlg.querySelectorAll('tr[data-vorschlag]')];
    const neu = zeilen.filter((tr) => tr.querySelector('[name="name"]') && tr.querySelector('[name="an"]').checked && !tr.querySelector('[name="lokal"]').checked).map((tr) => tr.querySelector('[name="name"]').value.trim()).filter(Boolean);
    const namen = [...netzeVon(project).filter((n) => !n.lokal).map((n) => n.name), ...neu];
    for (const tr of zeilen) {
      const s = tr.querySelector('[name="hinter"]'); const alt = s.value;
      s.disabled = !tr.querySelector('[name="lokal"]').checked;
      s.innerHTML = option('', T.keinNetz, !alt) + namen.map((n) => option(n, n, n === alt)).join('');
    }
  };
  dlg.addEventListener('change', zeigeHinter);
  zeigeHinter();
}
