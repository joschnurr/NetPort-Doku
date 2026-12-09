// Verbindungstabelle: jede Zeile direkt editierbar, unten eine Zeile für neue Verbindungen.
// Ändert sich nur ein Wert (nicht Zeilen, Reihenfolge oder Geräte), werden die Felder
// aktualisiert statt neu gebaut – sonst ginge beim Tabben der Fokus verloren.
import { T, esc } from './texte.js';
import { PROTOKOLLE, addConnection, updateConnection, removeConnection } from '../core/model.js';
import { dienstName, portVorschlaege } from '../core/pool.js';
import { zweckListe } from '../core/zwecke.js';
import { zeigeFehler, bearbeiteVerbindung } from './dialogs.js';

const SPALTEN = [['von', T.quelle], ['nach', T.ziel], ['port', T.port], ['protokoll', T.protokoll], ['dienst', T.dienst], ['zweck', T.zweck], ['bemerkung', T.bemerkung]];
const vergleich = (a, b) => String(a).localeCompare(String(b), 'de', { sensitivity: 'base', numeric: true });

export function mountTable(el, store) {
  let sortierung = null; // { key, richtung: 1 | -1 }
  let entwurf = { von: '', nach: '', port: '', protokoll: 'TCP', zweck: '', bemerkung: '' };
  let letzteStruktur = '';

  const geraeteMap = () => new Map(store.get().project.devices.map((d) => [d.id, d]));
  const dienst = (c, g) => (g.get(c.nach) ? dienstName(g.get(c.nach).ports, c.port, c.protokoll, g.get(c.von)?.ausgangsports) : '');

  const sortiert = () => {
    const { connections } = store.get().project;
    if (!sortierung) return connections;
    const g = geraeteMap();
    const schluessel = (c) => ({ von: g.get(c.von)?.name ?? '', nach: g.get(c.nach)?.name ?? '', dienst: dienst(c, g) }[sortierung.key] ?? c[sortierung.key]);
    return [...connections].sort((a, b) => {
      const x = schluessel(a); const y = schluessel(b);
      return sortierung.richtung * (typeof x === 'number' ? x - y : vergleich(x, y));
    });
  };

  const geraeteAuswahl = (name, gewaehlt, mitLeer) => `<select name="${name}">${mitLeer ? `<option value="">${T.bitteWaehlen}</option>` : ''}${store.get().project.devices
    .map((d) => `<option value="${esc(d.id)}"${d.id === gewaehlt ? ' selected' : ''}>${esc(d.name)}</option>`).join('')}</select>`;
  const protokollAuswahl = (gewaehlt) => `<select name="protokoll">${PROTOKOLLE.map((p) => `<option${p === gewaehlt ? ' selected' : ''}>${p}</option>`).join('')}</select>`;
  // Port-Vorschläge je Paar (Eingänge des Ziels + Ausgänge der Quelle) als <datalist>,
  // angelegt bei Bedarf – auch wenn sich Quelle/Ziel ändern, ohne die Tabelle neu zu bauen.
  const listeFuer = (von, nach) => (nach ? `ports-${von || 'x'}-${nach}` : '');
  const stelleListeSicher = (von, nach) => {
    const id = listeFuer(von, nach);
    if (!id || el.ownerDocument.getElementById(id)) return id;
    const g = geraeteMap();
    const liste = el.ownerDocument.createElement('datalist');
    liste.id = id;
    liste.innerHTML = portVorschlaege(g.get(von), g.get(nach))
      .map((p) => `<option value="${p.port}" label="${esc(`${p.protokoll} ${p.bezeichnung}${p.herkunft === 'quelle' ? ` (${T.ausgangVonQuelle})` : ''}`.trim())}">`).join('');
    el.querySelector('.port-listen').append(liste);
    return id;
  };

  const zeile = (c, g, auswahl) => `<tr data-connection="${esc(c.id)}"${auswahl?.art === 'connection' && auswahl.id === c.id ? ' class="ausgewaehlt"' : ''}>
    <td>${geraeteAuswahl('von', c.von)}</td><td>${geraeteAuswahl('nach', c.nach)}</td>
    <td><input name="port" inputmode="numeric" size="6" value="${c.port}" list="${listeFuer(c.von, c.nach)}"></td>
    <td>${protokollAuswahl(c.protokoll)}</td><td class="dienst">${esc(dienst(c, g))}</td>
    <td><input name="zweck" value="${esc(c.zweck)}" list="zwecke-liste"></td><td><input name="bemerkung" value="${esc(c.bemerkung)}"></td>
    <td><button data-aktion="verbindung-loeschen" title="${T.loeschen}">×</button></td></tr>`;

  const baue = () => {
    const { project, auswahl } = store.get();
    const g = geraeteMap();
    const pfeil = (key) => (sortierung?.key === key ? (sortierung.richtung > 0 ? ' ▲' : ' ▼') : '');
    el.innerHTML = `<datalist id="zwecke-liste"></datalist>
      <div class="port-listen" hidden></div>
      <table class="verbindungen"><thead><tr>${SPALTEN.map(([k, l]) => `<th data-sort="${k}">${l}${pfeil(k)}</th>`).join('')}<th></th></tr></thead>
      <tbody>${sortiert().map((c) => zeile(c, g, auswahl)).join('')}</tbody>
      <tfoot><tr data-rolle="neue-verbindung">
        <td>${geraeteAuswahl('von', entwurf.von, true)}</td><td>${geraeteAuswahl('nach', entwurf.nach, true)}</td>
        <td><input name="port" inputmode="numeric" size="6" value="${esc(entwurf.port)}" list="${listeFuer(entwurf.von, entwurf.nach)}"></td>
        <td>${protokollAuswahl(entwurf.protokoll)}</td><td></td>
        <td><input name="zweck" value="${esc(entwurf.zweck)}" list="zwecke-liste"></td><td><input name="bemerkung" value="${esc(entwurf.bemerkung)}"></td>
        <td><button data-aktion="verbindung-hinzufuegen">${T.hinzufuegen}</button></td></tr></tfoot></table>`;
    for (const c of project.connections) stelleListeSicher(c.von, c.nach);
    stelleListeSicher(entwurf.von, entwurf.nach);
  };

  // Nur Werte nachziehen, ohne fokussierte Felder anzufassen.
  const aktualisiere = () => {
    const { project, auswahl } = store.get();
    const g = geraeteMap();
    const zeilen = new Map([...el.querySelectorAll('tr[data-connection]')].map((tr) => [tr.dataset.connection, tr]));
    for (const c of project.connections) {
      const tr = zeilen.get(c.id);
      tr.classList.toggle('ausgewaehlt', auswahl?.art === 'connection' && auswahl.id === c.id);
      for (const name of ['von', 'nach', 'port', 'protokoll', 'zweck', 'bemerkung']) {
        const f = tr.querySelector(`[name="${name}"]`);
        if (f !== document.activeElement && f.value !== String(c[name])) f.value = c[name];
      }
      tr.querySelector('[name="port"]').setAttribute('list', stelleListeSicher(c.von, c.nach));
      tr.querySelector('.dienst').textContent = dienst(c, g);
    }
  };

  // Ändert ein Wert in der sortierten Spalte nur die Reihenfolge, während jemand in der
  // Tabelle tippt, bleibt die Zeile stehen: ein Neubau würde das Feld unter dem Cursor
  // zerstören, Tab liefe ins Leere. Neu sortiert wird, sobald der Fokus die Tabelle verlässt.
  let nachsortieren = false;
  const bearbeitetGerade = () => el.contains(el.ownerDocument.activeElement) && el.ownerDocument.activeElement.closest('tbody');

  // Bereits verwendete Zwecke als Vorschläge – wird bei jeder Änderung nachgezogen, ohne
  // die Tabelle neu zu bauen (ein neuer Zweck soll den Fokus nicht kosten).
  const zeigeZwecke = () => {
    const liste = el.querySelector('#zwecke-liste');
    const html = zweckListe(store.get().project).map((z) => `<option value="${esc(z)}">`).join('');
    if (liste && liste.innerHTML !== html) liste.innerHTML = html;
  };

  const render = () => {
    zeichneTabelle();
    zeigeZwecke();
  };

  const zeichneTabelle = () => {
    const { project } = store.get();
    const reihenfolge = sortiert().map((c) => c.id);
    const rest = [project.devices.map((d) => [d.id, d.name, d.ports, d.ausgangsports]), sortierung];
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

  el.addEventListener('focusout', (e) => {
    if (nachsortieren && !el.contains(e.relatedTarget)) render();
  });

  el.addEventListener('change', (e) => {
    const f = e.target;
    if (!f.name) return;
    if (f.closest('[data-rolle="neue-verbindung"]')) {
      entwurf = { ...entwurf, [f.name]: f.value };
      if (f.name === 'nach' || f.name === 'von') f.closest('tr').querySelector('[name="port"]').setAttribute('list', stelleListeSicher(entwurf.von, entwurf.nach));
      return;
    }
    const id = f.closest('tr[data-connection]')?.dataset.connection;
    if (!id) return;
    const r = store.apply((p) => updateConnection(p, id, { [f.name]: f.value }));
    if (r.error) {
      zeigeFehler(r.error);
      const alt = store.get().project.connections.find((c) => c.id === id);
      f.value = alt[f.name];
    }
  });

  el.addEventListener('click', (e) => {
    const sort = e.target.closest('th[data-sort]');
    if (sort) {
      const key = sort.dataset.sort;
      sortierung = sortierung?.key === key ? { key, richtung: -sortierung.richtung } : { key, richtung: 1 };
      return void render();
    }
    const aktion = e.target.closest('[data-aktion]')?.dataset.aktion;
    const id = e.target.closest('tr[data-connection]')?.dataset.connection;
    if (aktion === 'verbindung-hinzufuegen') {
      const r = store.apply((p) => addConnection(p, entwurf));
      if (r.error) return void zeigeFehler(r.error);
      entwurf = { ...entwurf, port: '', zweck: '', bemerkung: '' };
      letzteStruktur = '';
      render();
    } else if (aktion === 'verbindung-loeschen' && id) store.apply((p) => removeConnection(p, id));
    else if (id && !e.target.closest('input, select, button')) store.setAuswahl({ art: 'connection', id });
  });
  el.addEventListener('focusin', (e) => {
    const id = e.target.closest('tr[data-connection]')?.dataset.connection;
    if (id && store.get().auswahl?.id !== id) store.setAuswahl({ art: 'connection', id });
  });
  el.addEventListener('dblclick', (e) => {
    const id = e.target.closest('tr[data-connection]')?.dataset.connection;
    if (id && !e.target.closest('input, select')) bearbeiteVerbindung(store, id);
  });

  store.subscribe(render);
  render();
}
