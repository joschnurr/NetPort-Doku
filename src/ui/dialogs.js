// Modale Dialoge: Gerät, Verbindung, Gerätetyp. Ein Dialog schließt nur bei Erfolg –
// Fehler aus Modell/Pool erscheinen im Dialog, damit keine Eingabe verloren geht.
import { T, esc } from './texte.js';
import { PROTOKOLLE, updateDevice, updateConnection, addConnection, zonenListe } from '../core/model.js';
import { normalisierePorts, setzeTyp, portVorschlaege, bildHinzufuegen, bildUmbenennen, bildEntfernen, anschluesseFuerTyp, typenListe } from '../core/pool.js';
import { anschluesseVon, hatMehrere, schlageAnschluesseVor } from '../core/anschluesse.js';
import { ipMitPraefix, IP_MAX } from '../core/netz.js';
import { netzeVon, netzVon, bereichText, gatewayBeiWechsel, leseAussen } from '../core/netze.js';
import { symbolIcon } from '../core/symbole.js';
import { vorschlagAttribute } from './vorschlaege.js';
import { zweckListe, zweckFarbe } from '../core/zwecke.js';
import { anordnungsWahl, gruppen, waehleAnordnung, setzeGruppenRahmen, setzeLinienWahl, ABSTAENDE, LINIEN_ARTEN, LINIEN_WERTE } from '../core/anordnung.js';
import { praefixAusEingabe, normalisiereGateway, normalisiereHostname, maskeText, netzInfo } from '../core/netz.js';
import { STUFEN_PRUEFUNG } from '../core/pruefung.js';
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

// Auswahl eines Anschlusses (Verbinden, Verbindungsdialog): „X2 – 192.168.125.2/24“.
const anschlussOptionen = (d, gewaehlt) => anschluesseVon(d).map((a) => `<option value="${esc(a.id)}"${a.id === gewaehlt ? ' selected' : ''}>${esc(`${a.name}${ipMitPraefix(a) ? ` – ${ipMitPraefix(a)}` : ''}`)}</option>`).join('');
const anschlussAuswahl = (name, titel, d, gewaehlt, versteckt = false) => `<label class="anschlusswahl"${versteckt ? ' hidden' : ''}>${titel}<select name="${name}">${d ? anschlussOptionen(d, gewaehlt) : ''}</select></label>`;

// ---- Anschluss-Editor (Geräte- und Typ-Dialog, seit 0.8) ----------------------------------
// Je Anschluss ein Block: Bezeichnung, (beim Gerät) IP, Maske, Gateway, Zone, dazu Eingangs- und
// Ausgangsports. Ein Gerät mit einem Anschluss sieht fast aus wie bisher (Block „X1“).
// mitNetz: beim Gerät die Anlage (für die Auswahl der Netze, siehe core/netze.js), beim Typ false. Mit
// gewähltem Netz sind Maske und dessen Zone nur Anzeige; „IP außen“ gibt es in lokalen Netzen hinter NAT.
const netzWahl = (a, project) => (netzeVon(project).length ? `<label class="netzwahl">${T.netz}<select name="netz"><option value="">${T.keinNetz}</option>${netzeVon(project)
  .map((n) => `<option value="${esc(n.id)}"${n.id === a.netz ? ' selected' : ''}>${esc(`${n.name} – ${bereichText(n)}`)}</option>`).join('')}</select></label>
  <label class="aussen" hidden><span></span><input name="ipAussen" value="${esc(a.ipAussen ?? '')}" placeholder="${T.natLeer}"></label>` : '');
const anschlussBlock = (a, mitNetz) => `<fieldset class="anschluss"${a.id ? ` data-anschluss-id="${esc(a.id)}"` : ''}>
  <legend><label>${T.anschluss} <input name="anschlussname" value="${esc(a.name)}" size="8"></label>
  <button type="button" data-aktion="anschluss-weg" title="${T.anschlussWeg}">×</button></legend>
  ${mitNetz ? `<div class="felder">${netzWahl(a, mitNetz)}${feld('ip', T.ip, a.ip ?? '', `maxlength="${IP_MAX}"`)}${feld('maske', T.maske, maskeText(a.maske), `placeholder="${T.maskeHinweis}"`)}${feld('gateway', T.gateway, a.gateway ?? '', 'placeholder="192.168.1.1"')}
    <label class="haken dhcp" title="${T.dhcpHinweis}"><input type="checkbox" name="dhcp"${a.dhcp ? ' checked' : ''}> ${T.dhcp}</label>
    <p class="netzinfo" aria-live="polite"></p>${feld('zone', T.zone, a.zone ?? '', vorschlagAttribute('dlg-zonen'))}</div>` : ''}
  ${portListe(a.ports ?? [])}${portListe(a.ausgangsports ?? [], 'aus')}</fieldset>`;

const anschlussEditor = (anschluesse, { mitNetz, zonen = [] }) => `<div class="anschluesse">${anschluesse.map((a) => anschlussBlock(a, mitNetz)).join('')}</div>
  ${mitNetz ? `<datalist id="dlg-zonen">${zonen.map((z) => `<option value="${esc(z)}">`).join('')}</datalist>` : ''}
  <button type="button" data-aktion="anschluss-plus">${T.anschlussPlus}</button>`;

// Blöcke lesen → { anschluesse: [{ id?, name, ports, ausgangsports, (ip, maske, gateway, zone) }] } oder { error }.
function leseAnschluesse(dlg, { mitNetz }) {
  const liste = [];
  for (const f of dlg.querySelectorAll('fieldset.anschluss')) {
    const name = f.querySelector('[name="anschlussname"]').value.trim();
    if (!name) return { error: T.anschlussOhneName };
    if (liste.some((a) => a.name.toLowerCase() === name.toLowerCase())) return { error: T.anschlussDoppelt(name) };
    const ports = lesePorts(f);
    if (ports.error) return { error: `${name}: ${ports.error}` };
    const aus = lesePorts(f, 'aus');
    if (aus.error) return { error: `${name}: ${aus.error}` };
    const a = { name, ports: ports.ports, ausgangsports: aus.ports };
    if (f.dataset.anschlussId) a.id = f.dataset.anschlussId;
    if (mitNetz) {
      const w = (k) => f.querySelector(`[name="${k}"]`).value.trim();
      const m = praefixAusEingabe(w('maske'));
      if (m.error) return { error: `${name}: ${m.error}` };
      const g = normalisiereGateway(w('gateway'));
      if (g.error) return { error: `${name}: ${g.error}` };
      Object.assign(a, { ip: w('ip'), dhcp: f.querySelector('[name="dhcp"]').checked, maske: m.praefix, gateway: g.gateway, zone: w('zone') });
      if (f.querySelector('[name="netz"]')) {
        const x = leseAussen(w('ipAussen'));
        if (x.error) return { error: `${name}: ${x.error}` };
        Object.assign(a, { netz: w('netz'), ipAussen: x.ipAussen });
      }
    }
    liste.push(a);
  }
  return { anschluesse: liste };
}

// „+ Anschluss“ und „×“; der letzte Anschluss lässt sich nicht entfernen. belegt: IDs der
// Anschlüsse mit Verbindungen – deren Verbindungen wandern nach OK zum ersten verbleibenden.
function verdrahteAnschlussEditor(dlg, { mitNetz, belegt = new Set() }) {
  const bloecke = () => [...dlg.querySelectorAll('fieldset.anschluss')];
  const knoepfe = () => { for (const b of bloecke()) b.querySelector('[data-aktion="anschluss-weg"]').hidden = bloecke().length < 2; };
  const naechster = () => {
    const namen = new Set(bloecke().map((b) => b.querySelector('[name="anschlussname"]').value.trim()));
    let n = namen.size + 1;
    while (namen.has(`X${n}`)) n += 1;
    return `X${n}`;
  };
  dlg.addEventListener('click', (e) => {
    const aktion = e.target.closest('[data-aktion]')?.dataset.aktion;
    if (aktion === 'anschluss-plus') {
      dlg.querySelector('.anschluesse').insertAdjacentHTML('beforeend', anschlussBlock({ name: naechster() }, mitNetz));
      if (mitNetz) zeigeNetzwahl(bloecke().at(-1), mitNetz);
      knoepfe();
      bloecke().at(-1).querySelector('[name="anschlussname"]').focus();
    } else if (aktion === 'anschluss-weg' && bloecke().length > 1) {
      const block = e.target.closest('fieldset.anschluss');
      const name = block.querySelector('[name="anschlussname"]').value.trim();
      const id = block.dataset.anschlussId;
      block.remove();
      knoepfe();
      if (id && belegt.has(id)) {
        const rest = bloecke()[0].querySelector('[name="anschlussname"]').value.trim();
        dlg.querySelector('.fehler').textContent = T.anschlussVerbindungenWandern(name, rest);
      }
    }
  });
  if (mitNetz) { verdrahteNetzwahl(dlg, mitNetz); verdrahteNetzinfo(dlg); }
  knoepfe();
}

// Öffnet einen Dialog; beiOk(dlg) liefert {error} (bleibt offen) oder nichts (schließt).
// beimSchliessen läuft bei jedem Schließen (OK, Abbrechen, Esc).
export function oeffne(titel, inhalt, beiOk, extraKnoepfe = '', beimSchliessen = () => {}) {
  const hinter = document.createElement('div');
  hinter.className = 'dialog-hintergrund';
  hinter.innerHTML = `<form class="dialog" role="dialog" aria-modal="true"><h2>${esc(titel)}</h2>${inhalt}
    <p class="fehler" role="alert"></p>
    <div class="knoepfe">${extraKnoepfe}<span class="luecke"></span><button type="submit" data-aktion="ok">${T.ok}</button><button type="button" data-aktion="abbrechen">${T.abbrechen}</button></div></form>`;
  const dlg = hinter.querySelector('.dialog');
  const schliessen = () => { hinter.remove(); beimSchliessen(); };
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
const zweckFeld = (project, wert0) => `${feld('zweck', T.zweck, wert0, vorschlagAttribute('dlg-zwecke'))}<datalist id="dlg-zwecke">${zweckListe(project)
  .map((z) => `<option value="${esc(z)}">`).join('')}</datalist>`;
// Ergebnis eines Imports: Zusammenfassung und fehlerhafte Zeilen (nur OK).
export function zeigeBericht(titel, bericht) {
  const zeilen = T.importBericht(bericht);
  const nichts = !bericht.geraeteNeu && !bericht.geraeteGeaendert && !bericht.verbindungenNeu && !bericht.netzeNeu && !bericht.netzeGeaendert;
  const fehler = bericht.fehler.length ? `<p class="fehler-titel">${esc(T.importFehlerTitel(bericht.fehler.length))}</p><ul class="import-fehler">${bericht.fehler
    .map((f) => `<li><b>${esc(T.importZeile(f.zeile, f.blatt))}:</b> ${esc(f.text)}</li>`).join('')}</ul>` : '';
  const dlg = oeffne(titel, `<div class="import-bericht">${zeilen.map((z) => `<p>${esc(z)}</p>`).join('')}${nichts ? `<p>${T.importNichts}</p>` : ''}${fehler}</div>`, () => undefined);
  dlg.querySelector('[data-aktion="abbrechen"]').hidden = true;
}

// Ergebnis der Prüfung, nach Schwere gruppiert; springe(befund) zeigt die Stelle auf dem Blatt.
export function zeigePruefung(befunde, springe) {
  const gruppe = (stufe) => {
    const liste = befunde.map((b, i) => [b, i]).filter(([b]) => b.stufe === stufe);
    return liste.length ? `<h3 class="stufe-${stufe}">${T.pruefungStufe[stufe]} (${liste.length})</h3><ul>${liste
      .map(([b, i]) => `<li><button type="button" data-befund="${i}">${esc(b.text)}</button></li>`).join('')}</ul>` : '';
  };
  const dlg = oeffne(T.dlgPruefung, befunde.length
    ? `<p class="leer">${T.pruefungHinweis}</p><div class="pruefung">${STUFEN_PRUEFUNG.map(gruppe).join('')}</div>` : `<p class="pruefung-ok">✓ ${T.pruefungOk}</p>`, () => undefined);
  const zu = dlg.querySelector('[data-aktion="abbrechen"]');
  zu.hidden = true;
  dlg.addEventListener('click', (e) => {
    const nr = e.target.closest('[data-befund]')?.dataset.befund;
    if (nr === undefined) return;
    zu.click();
    springe(befunde[Number(nr)]);
  });
  dlg.querySelector('[data-befund], [data-aktion="ok"]').focus();
}

// Felder eines Anschlusses nach dem gewählten Netz: Maske und Zone daraus (gesperrt), IP außen nur
// bei lokalem Netz mit „hinter“.
function zeigeNetzwahl(block, project) {
  const wahl = block.querySelector('[name="netz"]');
  if (!wahl) return;
  const n = netzVon(project, wahl.value);
  const f = (k) => block.querySelector(`[name="${k}"]`);
  if (n) f('maske').value = maskeText(n.praefix);
  if (n?.zone) f('zone').value = n.zone;
  for (const [k, fest] of [['maske', Boolean(n)], ['zone', Boolean(n?.zone)]]) { f(k).readOnly = fest; f(k).title = fest ? T.ausNetz(n.name) : ''; }
  const hinter = netzVon(project, n?.hinter);
  const aussen = block.querySelector('.aussen');
  aussen.hidden = !hinter;
  aussen.querySelector('span').textContent = hinter ? T.ipAussenIn(hinter.name) : '';
  wahl.dataset.alt = wahl.value;
}
function verdrahteNetzwahl(dlg, project) {
  dlg.addEventListener('change', (e) => {
    if (e.target.name !== 'netz') return;
    const block = e.target.closest('fieldset.anschluss');
    const gw = block.querySelector('[name="gateway"]');
    gw.value = gatewayBeiWechsel(gw.value, netzVon(project, e.target.dataset.alt), netzVon(project, e.target.value));
    zeigeNetzwahl(block, project);
    gw.dispatchEvent(new Event('input', { bubbles: true })); // Netzinfo darunter nachziehen
  });
  for (const block of dlg.querySelectorAll('fieldset.anschluss')) zeigeNetzwahl(block, project);
}

// Unter IP/Maske/Gateway jedes Anschlusses: Maske in der anderen Schreibweise, Netzadresse,
// Gateway-Warnung – aktualisiert bei jeder Eingabe (auch in später hinzugefügten Blöcken).
function verdrahteNetzinfo(dlg) {
  const zeige = (block) => {
    const info = block.querySelector('.netzinfo');
    if (!info) return;
    const wert = (_dlg, k) => block.querySelector(`[name="${k}"]`).value.trim();
    const m = praefixAusEingabe(wert(dlg, 'maske'));
    const teile = [];
    if (m.error) teile.push(`<span class="fehlerhaft">${esc(m.error)}</span>`);
    else if (m.praefix !== null) teile.push(esc(T.maskeAls(maskeText(m.praefix))));
    const n = netzInfo({ ip: wert(dlg, 'ip'), maske: m.error ? null : m.praefix, gateway: wert(dlg, 'gateway') });
    if (n.netz) teile.push(`${T.netz} ${esc(n.netz)}`);
    if (n.gatewayImNetz === false) teile.push(`<span class="warnung">${T.gatewayAusserhalb}</span>`);
    info.innerHTML = teile.join(' · ');
  };
  dlg.addEventListener('input', (e) => {
    const block = e.target.closest('fieldset.anschluss');
    if (block && ['ip', 'maske', 'gateway'].includes(e.target.name)) zeige(block);
  });
  for (const block of dlg.querySelectorAll('fieldset.anschluss')) zeige(block);
}

export function bearbeiteGeraet(store, id) {
  const d = store.get().project.devices.find((x) => x.id === id);
  if (!d) return;
  const { project, pool } = store.get();
  const typen = typenListe(pool, project).map((t) => `<option value="${esc(t)}">`).join('');
  const belegt = new Set(project.connections.flatMap((c) => [c.von === id ? c.vonAnschluss : null, c.nach === id ? c.nachAnschluss : null]).filter(Boolean));
  const dlg = oeffne(T.dlgGeraet, `<div class="felder">${feld('name', T.name, d.name)}${feld('typ', T.typ, d.typ, vorschlagAttribute('dlg-typen'))}<datalist id="dlg-typen">${typen}</datalist>
    ${feld('hostname', T.hostname, d.hostname ?? '', `placeholder="${T.hostnameHinweis}"`)}${feld('bemerkung', T.bemerkung, d.bemerkung)}</div>${symbolWahl(d.symbol, store.get().pool.bilder)}
    ${anschlussEditor(anschluesseVon(d), { mitNetz: project, zonen: zonenListe(project) })}`, (dlg) => {
    const r = leseAnschluesse(dlg, { mitNetz: true });
    if (r.error) return r;
    const h = normalisiereHostname(wert(dlg, 'hostname'));
    if (h.error) return h;
    return store.apply((p) => updateDevice(p, id, {
      name: wert(dlg, 'name'), typ: wert(dlg, 'typ'), hostname: h.hostname, bemerkung: wert(dlg, 'bemerkung'), symbol: leseSymbol(dlg), anschluesse: r.anschluesse,
    }));
  }, `<button type="button" data-aktion="als-typ" title="${T.alsTypTitel}">${T.alsTyp}</button>`);
  verdrahteAnschlussEditor(dlg, { mitNetz: project, belegt });
  verdrahteSymbolWahl(dlg, nimmInBibliothek(store));
  dlg.querySelector('[data-aktion="als-typ"]').addEventListener('click', () => {
    const r = alsTypSpeichern(store, dlg);
    dlg.querySelector('.fehler').textContent = r?.error ?? '';
  });
}

// Formularstand (Ports, Symbol) als Gerätetyp in den Pool – Name aus „Typ“, sonst Gerätename.
// Gibt es den Typ schon, wird vorher gefragt.
function alsTypSpeichern(store, dlg) {
  const r = leseAnschluesse(dlg, { mitNetz: true });
  if (r.error) return r;
  const anschluesse = r.anschluesse.map(({ name: n, ports, ausgangsports }) => ({ name: n, ports, ausgangsports }));
  const name = wert(dlg, 'typ') || wert(dlg, 'name');
  const { pool } = store.get();
  const vorhanden = pool.typen.some((t) => t.name === name);
  if (vorhanden && !window.confirm(T.typUeberschreibenFrage(name))) return undefined;
  const neu = setzeTyp(pool, { name, anschluesse, symbol: leseSymbol(dlg) }, vorhanden ? name : undefined);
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
  const geraet = (gid) => project.devices.find((d) => d.id === gid);
  const dlg = oeffne(T.dlgVerbindung, `<div class="felder">${auswahl('von', c.von)}${anschlussAuswahl('vonAnschluss', T.quellAnschluss, geraet(c.von), c.vonAnschluss, !hatMehrere(geraet(c.von)))}
    ${auswahl('nach', c.nach)}${anschlussAuswahl('nachAnschluss', T.zielAnschluss, geraet(c.nach), c.nachAnschluss, !hatMehrere(geraet(c.nach)))}${feld('port', T.port, c.port, 'inputmode="numeric"')}
    <label>${T.protokoll}${protokollAuswahl(c.protokoll)}</label>${zweckFeld(project, c.zweck)}${feld('bemerkung', T.bemerkung, c.bemerkung)}</div>`,
  (d) => store.apply((p) => updateConnection(p, id, {
    von: wert(d, 'von'), nach: wert(d, 'nach'), vonAnschluss: wert(d, 'vonAnschluss'), nachAnschluss: wert(d, 'nachAnschluss'),
    port: wert(d, 'port'), protokoll: wert(d, 'protokoll'), zweck: wert(d, 'zweck'), bemerkung: wert(d, 'bemerkung'),
  })));
  // Anderes Gerät gewählt → dessen Anschlüsse anbieten (erster vorgewählt).
  dlg.addEventListener('change', (e) => {
    const seite = { von: 'vonAnschluss', nach: 'nachAnschluss' }[e.target.name];
    if (!seite) return;
    const d = geraet(e.target.value);
    const sel = dlg.querySelector(`[name="${seite}"]`);
    sel.innerHTML = anschlussOptionen(d);
    sel.closest('label').hidden = !hatMehrere(d);
  });
}

export function bearbeiteTyp(store, name) {
  const t = name === undefined ? { name: '', symbol: '' } : store.get().pool.typen.find((x) => x.name === name);
  if (!t) return;
  const vorlage = name === undefined ? [{ name: 'X1', ports: [], ausgangsports: [] }] : anschluesseFuerTyp(store.get().pool, name);
  const dlg = oeffne(name === undefined ? T.dlgTypNeu : T.dlgTyp, `<div class="felder">${feld('name', T.name, t.name)}</div>${symbolWahl(t.symbol, store.get().pool.bilder)}
    ${anschlussEditor(vorlage, { mitNetz: false })}`, (dlg) => {
    const r = leseAnschluesse(dlg, { mitNetz: false });
    if (r.error) return r;
    const neu = setzeTyp(store.get().pool, { name: wert(dlg, 'name'), anschluesse: r.anschluesse, symbol: leseSymbol(dlg) }, name);
    if (neu.error) return neu;
    speicherePool(store, neu);
    return undefined;
  });
  verdrahteAnschlussEditor(dlg, { mitNetz: false });
  verdrahteSymbolWahl(dlg, nimmInBibliothek(store));
}

// Nach dem Ziehen von Gerät zu Gerät: Eingangsports des Ziels und Ausgangsports der Quelle
// zum Ankreuzen + ein freier Port.
// Je Port eine Verbindung; was das Modell ablehnt (z. B. Duplikat), wird einzeln gemeldet.
// vorwahl: { vonAnschluss, nachAnschluss } – z. B. der Anschluss-Streifen, auf dem der Zug endete;
// sonst der Vorschlag (Netz/Ports). Bei Geräten mit mehreren Anschlüssen erscheint eine Auswahl,
// die Port-Haken folgen ihr.
export function verbindeGeraete(store, von, nach, vorwahl = {}) {
  const { project } = store.get();
  const { devices } = project;
  const quelle = devices.find((d) => d.id === von);
  const ziel = devices.find((d) => d.id === nach);
  if (!quelle || !ziel) return;
  const vorschlag = schlageAnschluesseVor(quelle, ziel);
  const vonA = vorwahl.vonAnschluss ?? vorschlag.vonAnschluss;
  const nachA = vorwahl.nachAnschluss ?? vorschlag.nachAnschluss;
  const haken = (va, na) => portVorschlaege(quelle, ziel, va, na).map((p) => `<label class="haken"><input type="checkbox" value="${p.port}" data-protokoll="${p.protokoll}">
    ${p.port}/${p.protokoll}${p.bezeichnung ? ` – ${esc(p.bezeichnung)}` : ''}${p.herkunft === 'quelle' ? ` <span class="herkunft">(${T.ausgangVonQuelle})</span>` : ''}</label>`).join('') || `<p class="leer">${T.zielOhnePorts}</p>`;
  const wahl = `${hatMehrere(quelle) ? anschlussAuswahl('vonAnschluss', T.quellAnschluss, quelle, vonA) : ''}${hatMehrere(ziel) ? anschlussAuswahl('nachAnschluss', T.zielAnschluss, ziel, nachA) : ''}`;
  const anschlussVon = (dlg, name, standard) => dlg.querySelector(`[name="${name}"]`)?.value ?? standard;
  const dlg = oeffne(`${quelle.name} → ${ziel.name}`, `${wahl ? `<div class="felder">${wahl}</div>` : ''}<fieldset><legend>${T.portsDesZiels}</legend><div class="haken-liste">${haken(vonA, nachA)}</div>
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
      const r = store.apply((proj) => addConnection(proj, {
        von, nach, vonAnschluss: anschlussVon(dlg, 'vonAnschluss', vonA), nachAnschluss: anschlussVon(dlg, 'nachAnschluss', nachA), ...p, zweck: wert(dlg, 'zweck'),
      }));
      if (r.error) fehler.push(`${p.port}/${p.protokoll}: ${r.error}`);
    }
    if (fehler.length) zeigeFehler(fehler.join(' · '));
    return undefined;
  });
  dlg.addEventListener('change', (e) => {
    if (!['vonAnschluss', 'nachAnschluss'].includes(e.target.name)) return;
    dlg.querySelector('.haken-liste').innerHTML = haken(anschlussVon(dlg, 'vonAnschluss', vonA), anschlussVon(dlg, 'nachAnschluss', nachA));
  });
}

// Reihenfolge der Gruppen (Zonen bzw. Zwecke) für das Anordnen festlegen; OK übernimmt sie
// und ordnet sofort neu an (ein Rückgängig-Schritt).
export function bearbeiteGruppen(store, danach) {
  const project = store.get().project;
  const wahl = anordnungsWahl(project);
  const nach = wahl.gruppe === 'keine' ? null : wahl.gruppe;
  const ohne = nach === 'zone' ? T.ohneZone : T.ohneZweck;
  const eintrag = (g) => {
    const farbe = nach === 'zweck' && g ? zweckFarbe(project, g) : null;
    return `<li data-gruppe="${esc(g)}">${farbe ? `<span class="farbe" style="background:${esc(farbe)}"></span>` : ''}<span class="name">${esc(g || ohne)}</span>
      <button type="button" data-schiebe="-1" title="${T.hoch}">↑</button><button type="button" data-schiebe="1" title="${T.runter}">↓</button></li>`;
  };
  const liste = nach ? `<p class="leer">${T.reihenfolgeHinweis}${nach === 'zweck' ? ` ${T.reihenfolgeZweckHinweis}` : ''}</p>
    <ol class="reihenfolge">${gruppen(project, nach, wahl).gruppen.map(eintrag).join('')}</ol>` : `<p class="leer">${T.keineGruppenHinweis}</p>`;
  const dlg = oeffne(T.dlgGruppen, `${liste}
    <div class="felder abstaende">${Object.entries(ABSTAENDE).map(([k, b]) => `<label>${T[k]}<input name="${k}" type="number" min="${b.min}" max="${b.max}" step="10" value="${wahl[k]}"></label>`).join('')}</div>
    <label class="haken"><input type="checkbox" name="rahmen"${wahl.rahmen ? ' checked' : ''}> ${T.gruppenRahmen}</label>
    <p class="leer">${T.abstaendeHinweis}</p>`, (d) => {
    const zahlen = {};
    for (const [k, b] of Object.entries(ABSTAENDE)) {
      const v = Number(wert(d, k));
      if (!Number.isInteger(v) || v < b.min || v > b.max) return { error: T.abstandFehler(T[k], b.min, b.max) };
      zahlen[k] = v;
    }
    const rahmen = d.querySelector('[name="rahmen"]').checked;
    const reihenfolge = nach ? { reihenfolge: { [nach]: [...d.querySelectorAll('.reihenfolge li')].map((li) => li.dataset.gruppe) } } : {};
    // Mit Gruppen und Geräten neu anordnen (Rahmen zuerst: er vergrößert den Gruppenabstand);
    // sonst nur die Wahl merken. Ein Schritt für Strg+Z.
    const anordnen = nach && store.get().project.devices.length;
    store.apply((p) => {
      const mitRahmen = setzeGruppenRahmen(p, rahmen);
      if (anordnen) return waehleAnordnung(mitRahmen, { ...reihenfolge, ...zahlen });
      const w = anordnungsWahl(mitRahmen);
      return Object.entries(zahlen).every(([k, v]) => w[k] === v) ? mitRahmen : { ...mitRahmen, anordnung: { ...w, ...zahlen } };
    });
    if (anordnen) danach?.();
    else if (rahmen && !wahl.rahmen) zeigeHinweis(T.rahmenOhneGruppen);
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

// Alles zu den Pfeilen an einer Stelle: Linienart, Knickabstand, Eckenradius, Auffächern, Seiten,
// Linienstärke. Das Blatt zeigt die Wahl sofort (Vorschau); OK = ein Schritt, Abbrechen = wie vorher.
const STUFEN_WAHL = [['duenn', 'stufeDuenn'], ['normal', 'stufeNormal'], ['kraeftig', 'stufeKraeftig']];
export function bearbeiteLinien(store, blatt) {
  const project = store.get().project;
  const wahl = anordnungsWahl(project);
  const linie = darstellungsWahl(project).linie;
  const option = (k, l, an) => `<option value="${k}"${an ? ' selected' : ''}>${esc(l)}</option>`;
  const zahl = (k) => `<label>${T[k]}<input name="${k}" type="number" min="${LINIEN_WERTE[k].min}" max="${LINIEN_WERTE[k].max}" step="2" value="${wahl[k]}"></label>`;
  const haken = (k) => `<label class="haken"><input type="checkbox" name="${k}"${wahl[k] ? ' checked' : ''}> ${T[k]}</label>`;
  // Werte aus dem Dialog; ungültige Zahlen fehlen (streng: mit Fehler).
  const lies = (d, streng) => {
    const w = { linien: wert(d, 'linien'), auffaechern: d.querySelector('[name="auffaechern"]').checked, seitlich: d.querySelector('[name="seitlich"]').checked };
    for (const [k, b] of Object.entries(LINIEN_WERTE)) {
      const v = Number(wert(d, k));
      if (Number.isInteger(v) && v >= b.min && v <= b.max) w[k] = v;
      else if (streng && !d.querySelector(`[name="${k}"]`).disabled) return { error: T.abstandFehler(T[k], b.min, b.max) };
    }
    return { w, linie: wert(d, 'linie') };
  };
  const mit = ({ w, linie: l }) => (p) => setzeDarstellung(setzeLinienWahl(p, w), { linie: l });
  const dlg = oeffne(T.dlgLinien, `<div class="felder">
      <label>${T.linienArt}<select name="linien">${LINIEN_ARTEN.map(([k, l]) => option(k, l, wahl.linien === k)).join('')}</select></label>
      ${zahl('knick')}${zahl('radius')}
      <label>${T.linienStaerke}<select name="linie">${STUFEN_WAHL.map(([k, t]) => option(k, T[t], linie === k)).join('')}</select></label></div>
    ${haken('auffaechern')}${haken('seitlich')}
    <p class="leer">${T.linienHinweis}</p>`, (d) => {
    const r = lies(d, true);
    if (r.error) return r;
    store.apply(mit(r));
    return undefined;
  }, '', () => blatt.vorschau(null));
  const zeige = () => {
    const art = wert(dlg, 'linien');
    dlg.querySelector('[name="radius"]').disabled = art !== 'rund';
    dlg.querySelector('[name="auffaechern"]').disabled = art !== 'eckig' && art !== 'rund';
    blatt.vorschau(mit(lies(dlg, false)));
  };
  dlg.addEventListener('input', zeige);
  dlg.addEventListener('change', zeige);
  zeige();
}

// Strichstärke der Geräterahmen (dünn/normal/kräftig) und ob die Boxen die Bemerkung zeigen
// (die Linienstärke steht im Dialog „Verbindungslinien“). Ein Schritt für Strg+Z; gilt auch für PNG und Druck (CSS-Variablen am Blatt).
export function bearbeiteDarstellung(store) {
  const wahl = darstellungsWahl(store.get().project);
  const stufen = [['duenn', T.stufeDuenn], ['normal', T.stufeNormal], ['kraeftig', T.stufeKraeftig]];
  const auswahl = (name, titel) => `<label>${titel}<select name="${name}">${stufen
    .map(([k, l]) => `<option value="${k}"${wahl[name] === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`;
  oeffne(T.dlgDarstellung, `<div class="felder">${auswahl('rahmen', T.rahmenStaerke)}</div>
    <label class="haken"><input type="checkbox" name="bemerkung"${wahl.bemerkung ? ' checked' : ''}> ${T.bemerkungZeigen}</label>
    <p class="leer">${T.darstellungHinweis}</p>`, (d) => {
    store.apply((p) => setzeDarstellung(p, { rahmen: wert(d, 'rahmen'), bemerkung: d.querySelector('[name="bemerkung"]').checked }));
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
