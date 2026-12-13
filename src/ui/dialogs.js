// Modale Dialoge: Gerät, Verbindung, Gerätetyp. Ein Dialog schließt nur bei Erfolg –
// Fehler aus Modell/Pool erscheinen im Dialog, damit keine Eingabe verloren geht.
import { T, esc } from './texte.js';
import { PROTOKOLLE, updateDevice, updateConnection, addConnection, zonenListe } from '../core/model.js';
import { normalisierePorts, setzeTyp, portVorschlaege, bildHinzufuegen, bildUmbenennen, bildEntfernen } from '../core/pool.js';
import { symbolIcon } from '../core/symbole.js';
import { zweckListe, zweckFarbe } from '../core/zwecke.js';
import { anordnungsWahl, gruppen, waehleAnordnung, ABSTAENDE } from '../core/anordnung.js';
import { praefixAusEingabe, normalisiereGateway, maskeText, netzInfo } from '../core/netz.js';
import { symbolWahl, leseSymbol, verdrahteSymbolWahl } from './symbolwahl.js';
import { darstellungsWahl, setzeDarstellung } from '../core/darstellung.js';

let meldungsTimer;
export function zeigeFehler(text, art = 'fehler') {
  const el = document.getElementById('meldung');
  if (!el) return;
  el.textContent = text;
  el.classList.toggle('hinweis', art === 'hinweis');
  el.classList.add('sichtbar');
  clearTimeout(meldungsTimer);
  meldungsTimer = setTimeout(() => el.classList.remove('sichtbar'), 6000);
}

export const zeigeHinweis = (text) => zeigeFehler(text, 'hinweis');

// Bibliothek setzen und das Ergebnis melden: erfolg als Hinweis – oder, wenn der Browserspeicher
// voll ist, zusammen mit der Bitte, die Bibliothek als Datei zu sichern (als Fehler).
export function speicherePool(store, pool, erfolg = '') {
  const { gespeichert } = store.setPool(pool);
  if (!gespeichert) zeigeFehler(`${erfolg} ${T.bibliothekZuGross}`.trim());
  else if (erfolg) zeigeHinweis(erfolg);
  return gespeichert;
}

const nimmInBibliothek = (store) => (name, bild) => speicherePool(store, bildHinzufuegen(store.get().pool, { name, bild }));

const protokollAuswahl = (wert) => `<select name="protokoll">${PROTOKOLLE.map((p) => `<option${p === wert ? ' selected' : ''}>${p}</option>`).join('')}</select>`;

const portZeile = (p = { port: '', protokoll: 'TCP', bezeichnung: '' }) => `<tr class="portzeile">
  <td><input name="port" inputmode="numeric" size="6" value="${esc(p.port)}"></td>
  <td>${protokollAuswahl(p.protokoll)}</td>
  <td><input name="bezeichnung" value="${esc(p.bezeichnung)}"></td>
  <td><button type="button" data-aktion="port-weg" title="${T.loeschen}">×</button></td></tr>`;

// art 'ein' = Eingangsports (darauf wird zugegriffen), 'aus' = Ausgangsports (das Gerät
// baut selbst Verbindungen dorthin auf, z. B. nach außen).
const portListe = (ports = [], art = 'ein') => `<fieldset data-ports="${art}"><legend>${art === 'aus' ? T.ausgangsports : T.eingangsports}</legend>
  ${art === 'aus' ? `<p class="leer">${T.ausgangsportsHinweis}</p>` : ''}<table class="ports-tabelle"><thead><tr><th>${T.port}</th><th>${T.protokoll}</th><th>${T.bezeichnung}</th><th></th></tr></thead>
  <tbody>${ports.map(portZeile).join('')}</tbody></table>
  <button type="button" data-aktion="port-plus">${T.portPlus}</button></fieldset>`;

// Ports aus dem Formular lesen; Zeilen ohne Port sind „nicht ausgefüllt“, kein Fehler.
const lesePorts = (dlg, art = 'ein') => normalisierePorts([...dlg.querySelectorAll(`[data-ports="${art}"] .portzeile`)]
  .map((z) => ({ port: z.querySelector('[name="port"]').value, protokoll: z.querySelector('[name="protokoll"]').value, bezeichnung: z.querySelector('[name="bezeichnung"]').value.trim() }))
  .filter((p) => p.port.trim() !== ''));

// Öffnet einen Dialog; beiOk(dlg) liefert {error} (bleibt offen) oder nichts (schließt).
function oeffne(titel, inhalt, beiOk, extraKnoepfe = '') {
  const hinter = document.createElement('div');
  hinter.className = 'dialog-hintergrund';
  hinter.innerHTML = `<form class="dialog" role="dialog" aria-modal="true"><h2>${esc(titel)}</h2>${inhalt}
    <p class="fehler" role="alert"></p>
    <div class="knoepfe">${extraKnoepfe}<span class="luecke"></span><button type="submit" data-aktion="ok">${T.ok}</button><button type="button" data-aktion="abbrechen">${T.abbrechen}</button></div></form>`;
  const dlg = hinter.querySelector('.dialog');
  const schliessen = () => hinter.remove();
  const bestaetigen = (e) => {
    e?.preventDefault();
    const r = beiOk(dlg);
    if (r?.error) dlg.querySelector('.fehler').textContent = r.error;
    else schliessen();
  };
  dlg.addEventListener('submit', bestaetigen);
  dlg.addEventListener('click', (e) => {
    const a = e.target.closest('[data-aktion]')?.dataset.aktion;
    if (a === 'ok') bestaetigen(e);
    else if (a === 'abbrechen') schliessen();
    else if (a === 'port-plus') {
      const tbody = e.target.closest('fieldset').querySelector('.ports-tabelle tbody');
      tbody.insertAdjacentHTML('beforeend', portZeile());
      tbody.querySelector('tr:last-child [name="port"]').focus();
    } else if (a === 'port-weg') e.target.closest('tr').remove();
  });
  dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape') schliessen(); e.stopPropagation(); });
  document.body.append(hinter);
  dlg.querySelector('input, select')?.focus();
  return dlg;
}

const feld = (name, label, wert, extra = '') => `<label>${label}<input name="${name}" value="${esc(wert)}" ${extra}></label>`;
const wert = (dlg, name) => dlg.querySelector(`[name="${name}"]`).value.trim();
// Zweck-Feld mit den im Projekt schon verwendeten Zwecken als Auswahl (freier Text bleibt möglich).
const zweckFeld = (project, wert0) => `${feld('zweck', T.zweck, wert0, 'list="dlg-zwecke"')}<datalist id="dlg-zwecke">${zweckListe(project)
  .map((z) => `<option value="${esc(z)}">`).join('')}</datalist>`;
// Zone-Feld ebenso mit den schon verwendeten Zonen.
const zoneFeld = (project, wert0) => `${feld('zone', T.zone, wert0, 'list="dlg-zonen"')}<datalist id="dlg-zonen">${zonenListe(project)
  .map((z) => `<option value="${esc(z)}">`).join('')}</datalist>`;

// Ergebnis eines Imports: Zusammenfassung und fehlerhafte Zeilen (nur OK).
export function zeigeBericht(titel, bericht) {
  const zeilen = T.importBericht(bericht);
  const nichts = !bericht.geraeteNeu && !bericht.geraeteGeaendert && !bericht.verbindungenNeu;
  const fehler = bericht.fehler.length ? `<p class="fehler-titel">${esc(T.importFehlerTitel(bericht.fehler.length))}</p><ul class="import-fehler">${bericht.fehler
    .map((f) => `<li><b>${esc(T.importZeile(f.zeile))}:</b> ${esc(f.text)}</li>`).join('')}</ul>` : '';
  const dlg = oeffne(titel, `<div class="import-bericht">${zeilen.map((z) => `<p>${esc(z)}</p>`).join('')}${nichts ? `<p>${T.importNichts}</p>` : ''}${fehler}</div>`, () => undefined);
  dlg.querySelector('[data-aktion="abbrechen"]').hidden = true;
}

// Unter IP/Maske/Gateway: Maske in der anderen Schreibweise, Netzadresse, Gateway-Warnung –
// aktualisiert bei jeder Eingabe.
function verdrahteNetzinfo(dlg) {
  const info = dlg.querySelector('.netzinfo');
  const zeige = () => {
    const m = praefixAusEingabe(wert(dlg, 'maske'));
    const teile = [];
    if (m.error) teile.push(`<span class="fehlerhaft">${esc(m.error)}</span>`);
    else if (m.praefix !== null) teile.push(esc(T.maskeAls(maskeText(m.praefix))));
    const n = netzInfo({ ip: wert(dlg, 'ip'), maske: m.error ? null : m.praefix, gateway: wert(dlg, 'gateway') });
    if (n.netz) teile.push(`${T.netz} ${esc(n.netz)}`);
    if (n.gatewayImNetz === false) teile.push(`<span class="warnung">${T.gatewayAusserhalb}</span>`);
    info.innerHTML = teile.join(' · ');
  };
  dlg.addEventListener('input', (e) => { if (['ip', 'maske', 'gateway'].includes(e.target.name)) zeige(); });
  zeige();
}

export function bearbeiteGeraet(store, id) {
  const d = store.get().project.devices.find((x) => x.id === id);
  if (!d) return;
  const typen = store.get().pool.typen.map((t) => `<option value="${esc(t.name)}">`).join('');
  const dlg = oeffne(T.dlgGeraet, `<div class="felder">${feld('name', T.name, d.name)}${feld('typ', T.typ, d.typ, 'list="dlg-typen"')}<datalist id="dlg-typen">${typen}</datalist>
    ${feld('ip', T.ip, d.ip)}${feld('maske', T.maske, maskeText(d.maske), `placeholder="${T.maskeHinweis}"`)}${feld('gateway', T.gateway, d.gateway, 'placeholder="192.168.1.1"')}
    <p class="netzinfo" aria-live="polite"></p>${zoneFeld(store.get().project, d.zone)}${feld('bemerkung', T.bemerkung, d.bemerkung)}</div>${symbolWahl(d.symbol, store.get().pool.bilder)}${portListe(d.ports)}${portListe(d.ausgangsports, 'aus')}`, (dlg) => {
    const ports = lesePorts(dlg);
    if (ports.error) return ports;
    const aus = lesePorts(dlg, 'aus');
    if (aus.error) return aus;
    const maske = praefixAusEingabe(wert(dlg, 'maske'));
    if (maske.error) return maske;
    const gw = normalisiereGateway(wert(dlg, 'gateway'));
    if (gw.error) return gw;
    return store.apply((p) => updateDevice(p, id, {
      name: wert(dlg, 'name'), typ: wert(dlg, 'typ'), ip: wert(dlg, 'ip'), maske: maske.praefix, gateway: gw.gateway, zone: wert(dlg, 'zone'), bemerkung: wert(dlg, 'bemerkung'), ports: ports.ports, ausgangsports: aus.ports, symbol: leseSymbol(dlg),
    }));
  }, `<button type="button" data-aktion="als-typ" title="${T.alsTypTitel}">${T.alsTyp}</button>`);
  verdrahteNetzinfo(dlg);
  verdrahteSymbolWahl(dlg, nimmInBibliothek(store));
  dlg.querySelector('[data-aktion="als-typ"]').addEventListener('click', () => {
    const r = alsTypSpeichern(store, dlg);
    dlg.querySelector('.fehler').textContent = r?.error ?? '';
  });
}

// Formularstand (Ports, Symbol) als Gerätetyp in den Pool – Name aus „Typ“, sonst Gerätename.
// Gibt es den Typ schon, wird vorher gefragt.
function alsTypSpeichern(store, dlg) {
  const ports = lesePorts(dlg);
  if (ports.error) return ports;
  const aus = lesePorts(dlg, 'aus');
  if (aus.error) return aus;
  const name = wert(dlg, 'typ') || wert(dlg, 'name');
  const { pool } = store.get();
  const vorhanden = pool.typen.some((t) => t.name === name);
  if (vorhanden && !window.confirm(T.typUeberschreibenFrage(name))) return undefined;
  const neu = setzeTyp(pool, { name, ports: ports.ports, ausgangsports: aus.ports, symbol: leseSymbol(dlg) }, vorhanden ? name : undefined);
  if (neu.error) return neu;
  speicherePool(store, neu);
  if (!wert(dlg, 'typ')) dlg.querySelector('[name="typ"]').value = name;
  zeigeHinweis(T.alsTypGespeichert(name));
  return undefined;
}

export function bearbeiteVerbindung(store, id) {
  const { project } = store.get();
  const c = project.connections.find((x) => x.id === id);
  if (!c) return;
  const auswahl = (name, gewaehlt) => `<label>${name === 'von' ? T.quelle : T.ziel}<select name="${name}">${project.devices
    .map((d) => `<option value="${esc(d.id)}"${d.id === gewaehlt ? ' selected' : ''}>${esc(d.name)}</option>`).join('')}</select></label>`;
  oeffne(T.dlgVerbindung, `<div class="felder">${auswahl('von', c.von)}${auswahl('nach', c.nach)}${feld('port', T.port, c.port, 'inputmode="numeric"')}
    <label>${T.protokoll}${protokollAuswahl(c.protokoll)}</label>${zweckFeld(project, c.zweck)}${feld('bemerkung', T.bemerkung, c.bemerkung)}</div>`,
  (dlg) => store.apply((p) => updateConnection(p, id, {
    von: wert(dlg, 'von'), nach: wert(dlg, 'nach'), port: wert(dlg, 'port'), protokoll: wert(dlg, 'protokoll'), zweck: wert(dlg, 'zweck'), bemerkung: wert(dlg, 'bemerkung'),
  })));
}

export function bearbeiteTyp(store, name) {
  const t = name === undefined ? { name: '', ports: [], ausgangsports: [], symbol: '' } : store.get().pool.typen.find((x) => x.name === name);
  if (!t) return;
  const dlg = oeffne(name === undefined ? T.dlgTypNeu : T.dlgTyp, `<div class="felder">${feld('name', T.name, t.name)}</div>${symbolWahl(t.symbol, store.get().pool.bilder)}${portListe(t.ports)}${portListe(t.ausgangsports, 'aus')}`, (dlg) => {
    const ports = lesePorts(dlg);
    if (ports.error) return ports;
    const aus = lesePorts(dlg, 'aus');
    if (aus.error) return aus;
    const neu = setzeTyp(store.get().pool, { name: wert(dlg, 'name'), ports: ports.ports, ausgangsports: aus.ports, symbol: leseSymbol(dlg) }, name);
    if (neu.error) return neu;
    speicherePool(store, neu);
    return undefined;
  });
  verdrahteSymbolWahl(dlg, nimmInBibliothek(store));
}

// Nach dem Ziehen von Gerät zu Gerät: Eingangsports des Ziels und Ausgangsports der Quelle
// zum Ankreuzen + ein freier Port.
// Je Port eine Verbindung; was das Modell ablehnt (z. B. Duplikat), wird einzeln gemeldet.
export function verbindeGeraete(store, von, nach) {
  const { project } = store.get();
  const { devices } = project;
  const quelle = devices.find((d) => d.id === von);
  const ziel = devices.find((d) => d.id === nach);
  if (!quelle || !ziel) return;
  const haken = portVorschlaege(quelle, ziel).map((p) => `<label class="haken"><input type="checkbox" value="${p.port}" data-protokoll="${p.protokoll}">
    ${p.port}/${p.protokoll}${p.bezeichnung ? ` – ${esc(p.bezeichnung)}` : ''}${p.herkunft === 'quelle' ? ` <span class="herkunft">(${T.ausgangVonQuelle})</span>` : ''}</label>`).join('');
  oeffne(`${quelle.name} → ${ziel.name}`, `<fieldset><legend>${T.portsDesZiels}</legend>${haken || `<p class="leer">${T.zielOhnePorts}</p>`}
    <div class="felder">${feld('freierPort', T.weitererPort, '', 'inputmode="numeric"')}<label>${T.protokoll}${protokollAuswahl('TCP')}</label></div></fieldset>
    <div class="felder">${zweckFeld(project, '')}</div>`, (dlg) => {
    const gewaehlt = [...dlg.querySelectorAll('input[type="checkbox"]:checked')].map((h) => ({ port: Number(h.value), protokoll: h.dataset.protokoll }));
    const frei = wert(dlg, 'freierPort');
    if (frei) {
      const geprueft = normalisierePorts([{ port: frei, protokoll: wert(dlg, 'protokoll') }]);
      if (geprueft.error) return geprueft;
      gewaehlt.push(geprueft.ports[0]);
    }
    if (!gewaehlt.length) return { error: T.keinPortGewaehlt };
    const fehler = [];
    for (const p of gewaehlt) {
      const r = store.apply((proj) => addConnection(proj, { von, nach, ...p, zweck: wert(dlg, 'zweck') }));
      if (r.error) fehler.push(`${p.port}/${p.protokoll}: ${r.error}`);
    }
    if (fehler.length) zeigeFehler(fehler.join(' · '));
    return undefined;
  });
}

// Reihenfolge der Gruppen (Zonen bzw. Zwecke) für das Anordnen festlegen; OK übernimmt sie
// und ordnet sofort neu an (ein Rückgängig-Schritt).
export function bearbeiteReihenfolge(store, danach) {
  const project = store.get().project;
  const wahl = anordnungsWahl(project);
  if (wahl.gruppe === 'keine') return void zeigeHinweis(T.ersteGruppenWaehlen);
  const nach = wahl.gruppe;
  const ohne = nach === 'zone' ? T.ohneZone : T.ohneZweck;
  const eintrag = (g) => {
    const farbe = nach === 'zweck' && g ? zweckFarbe(project, g) : null;
    return `<li data-gruppe="${esc(g)}">${farbe ? `<span class="farbe" style="background:${esc(farbe)}"></span>` : ''}<span class="name">${esc(g || ohne)}</span>
      <button type="button" data-schiebe="-1" title="${T.hoch}">↑</button><button type="button" data-schiebe="1" title="${T.runter}">↓</button></li>`;
  };
  const dlg = oeffne(T.dlgReihenfolge, `<p class="leer">${T.reihenfolgeHinweis}${nach === 'zweck' ? ` ${T.reihenfolgeZweckHinweis}` : ''}</p>
    <ol class="reihenfolge">${gruppen(project, nach, wahl).gruppen.map(eintrag).join('')}</ol>
    <div class="felder abstaende">${Object.entries(ABSTAENDE).map(([k, b]) => `<label>${T[k]}<input name="${k}" type="number" min="${b.min}" max="${b.max}" step="10" value="${wahl[k]}"></label>`).join('')}</div>
    <p class="leer">${T.abstaendeHinweis}</p>`, (d) => {
    const reihenfolge = [...d.querySelectorAll('.reihenfolge li')].map((li) => li.dataset.gruppe);
    const zahlen = {};
    for (const [k, b] of Object.entries(ABSTAENDE)) {
      const v = Number(wert(d, k));
      if (!Number.isInteger(v) || v < b.min || v > b.max) return { error: T.abstandFehler(T[k], b.min, b.max) };
      zahlen[k] = v;
    }
    if (!store.get().project.devices.length) return undefined;
    store.apply((p) => waehleAnordnung(p, { reihenfolge: { [nach]: reihenfolge }, ...zahlen }));
    danach?.();
    return undefined;
  });
  dlg.addEventListener('click', (e) => {
    const knopf = e.target.closest('[data-schiebe]');
    if (!knopf) return;
    const li = knopf.closest('li');
    if (knopf.dataset.schiebe === '-1') li.previousElementSibling?.before(li);
    else li.nextElementSibling?.after(li);
    knopf.focus();
  });
}

// Strichstärken der Anlage: Geräterahmen und Verbindungslinien je dünn/normal/kräftig.
// Ein Schritt für Strg+Z; gilt auch für PNG und Druck (CSS-Variablen am Blatt).
export function bearbeiteDarstellung(store) {
  const wahl = darstellungsWahl(store.get().project);
  const stufen = [['duenn', T.stufeDuenn], ['normal', T.stufeNormal], ['kraeftig', T.stufeKraeftig]];
  const auswahl = (name, titel) => `<label>${titel}<select name="${name}">${stufen
    .map(([k, l]) => `<option value="${k}"${wahl[name] === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`;
  oeffne(T.dlgDarstellung, `<div class="felder">${auswahl('rahmen', T.rahmenStaerke)}${auswahl('linie', T.linienStaerke)}</div>
    <p class="leer">${T.darstellungHinweis}</p>`, (d) => {
    store.apply((p) => setzeDarstellung(p, { rahmen: wert(d, 'rahmen'), linie: wert(d, 'linie') }));
    return undefined;
  });
}

// Eigene Bilder der Bibliothek umbenennen und löschen. Gelöschte Bilder bleiben an Geräten und
// Typen, die sie schon nutzen – das Bild steht in ihnen selbst.
export function verwalteBilder(store) {
  const { bilder } = store.get().pool;
  const zeile = (b) => `<li data-bild="${esc(b.name)}">${symbolIcon(b.bild, 22)}
    <input name="bildname" value="${esc(b.name)}" aria-label="${T.bildName}">
    <button type="button" data-aktion="bild-weg" title="${T.bildLoeschen}">×</button></li>`;
  const dlg = oeffne(T.dlgBilder, bilder.length ? `<ul class="bilderliste">${bilder.map(zeile).join('')}</ul>` : `<p class="leer">${T.keineBilder}</p>`, (d) => {
    const bleiben = new Map([...d.querySelectorAll('[data-bild]')].map((li) => [li.dataset.bild, li.querySelector('[name="bildname"]').value]));
    let pool = store.get().pool;
    for (const b of bilder) if (!bleiben.has(b.name)) pool = bildEntfernen(pool, b.name);
    for (const [alt, neu] of bleiben) {
      if (alt === neu.trim()) continue;
      const r = bildUmbenennen(pool, alt, neu);
      if (r.error) return r;
      pool = r;
    }
    if (pool !== store.get().pool) speicherePool(store, pool);
    return undefined;
  });
  dlg.addEventListener('click', (e) => {
    if (e.target.closest('[data-aktion="bild-weg"]')) e.target.closest('li').remove();
  });
}
