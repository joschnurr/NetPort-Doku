// Linke Leiste: Gerätetypen des Pools (Klick legt ein Gerät an) und die Geräte der Anlage.
import { ipMitPraefix } from '../core/netz.js';
import { T, esc } from './texte.js';
import { addDevice, freierName, removeDevice, updateDevice } from '../core/model.js';
import { gewaehlteGeraete } from '../core/store.js';
import { dupliziereAuswahl, umschalten } from './kopieren.js';
import { anschluesseFuerTyp, symbolFuerTyp, entferneTyp, dupliziereTyp } from '../core/pool.js';
import { symbolIcon } from '../core/symbole.js';
import { bearbeiteGeraet, bearbeiteTyp, speicherePool } from './dialogs.js';

export function legeGeraetAn(store, typName, pos) {
  let neueId;
  store.apply((p) => {
    const n = p.devices.length;
    const r = addDevice(p, {
      name: freierName(p.devices, typName), typ: typName, anschluesse: anschluesseFuerTyp(store.get().pool, typName), symbol: symbolFuerTyp(store.get().pool, typName),
      x: pos?.x ?? 40 + (n % 6) * 150, y: pos?.y ?? 40 + Math.floor(n / 6) * 110,
    });
    neueId = r.id;
    return r;
  });
  store.setAuswahl({ art: 'device', id: neueId });
  return neueId;
}

const portText = (ports) => ports.map((p) => `${p.port}/${p.protokoll}`).join(', ');
// „⇢ ein · ↗ aus“ – Eingänge und ausgehende Verbindungen eines Geräts oder Typs.
const portZeile = (x) => [x.ports?.length ? `⇢ ${portText(x.ports)}` : '', x.ausgangsports?.length ? `↗ ${portText(x.ausgangsports)}` : ''].filter(Boolean).join(' · ');

export function mountPoolPanel(el, store) {
  // Während ein Name direkt in der Liste geändert wird, nicht neu zeichnen – das Eingabefeld
  // ginge sonst verloren; gezeichnet wird beim Abschluss.
  let umbenennen = null;
  const render = () => {
    if (umbenennen) return;
    const { project, pool, auswahl } = store.get();
    const gewaehlt = new Set(gewaehlteGeraete(auswahl));
    el.innerHTML = `<h2>${T.geraetepool}</h2>
      <ul class="typen">${pool.typen.map((t) => `<li>
        <button class="typ" data-typ="${esc(t.name)}" draggable="true" title="${esc(portZeile(t))}">${symbolIcon(t.symbol, 16)}<span>${esc(t.name)}</span></button>
        <button data-aktion="typ-bearbeiten" data-name="${esc(t.name)}" title="${T.bearbeiten}">✎</button>
        <button data-aktion="typ-duplizieren" data-name="${esc(t.name)}" title="${T.duplizieren}">⧉</button>
        <button data-aktion="typ-loeschen" data-name="${esc(t.name)}" title="${T.loeschen}">×</button></li>`).join('')}</ul>
      <button data-aktion="typ-neu">${T.typHinzufuegen}</button>
      <h2>${T.geraete}</h2>
      ${project.devices.length ? '' : `<p class="leer">${T.keineGeraete}</p>`}
      <ul class="geraete">${project.devices.map((d) => `<li data-device="${esc(d.id)}"${gewaehlt.has(d.id) ? ' class="ausgewaehlt"' : ''}>
        <div class="kopfzeile">${symbolIcon(d.symbol, 16)}<span class="name" title="${T.umbenennenTitel}">${esc(d.name)}</span><span class="ip">${esc(ipMitPraefix(d))}</span>
        <button data-aktion="bearbeiten" title="${T.bearbeiten}">✎</button><button data-aktion="duplizieren" title="${T.duplizieren}">⧉</button><button data-aktion="loeschen" title="${T.geraetLoeschen}">×</button></div>
        <div class="ports">${esc(portZeile(d))}</div></li>`).join('')}</ul>`;
  };

  el.addEventListener('click', (e) => {
    const typ = e.target.closest('[data-typ]');
    if (typ) return void legeGeraetAn(store, typ.dataset.typ);
    const ziel = e.target.closest('[data-aktion]');
    const aktion = ziel?.dataset.aktion;
    const geraet = e.target.closest('[data-device]')?.dataset.device;
    if (aktion === 'typ-neu') bearbeiteTyp(store);
    else if (aktion === 'typ-bearbeiten') bearbeiteTyp(store, ziel.dataset.name);
    else if (aktion === 'typ-duplizieren') speicherePool(store, dupliziereTyp(store.get().pool, ziel.dataset.name));
    else if (aktion === 'typ-loeschen') {
      if (window.confirm(T.typLoeschenFrage(ziel.dataset.name))) speicherePool(store, entferneTyp(store.get().pool, ziel.dataset.name));
    } else if (aktion === 'bearbeiten' && geraet) bearbeiteGeraet(store, geraet);
    else if (aktion === 'duplizieren' && geraet) dupliziereAuswahl(store, geraet);
    else if (aktion === 'loeschen' && geraet) store.apply((p) => removeDevice(p, geraet)); // Strg+Z holt es zurück
    else if (geraet && !e.target.closest('input') && (e.ctrlKey || e.metaKey)) umschalten(store, geraet);
    else if (geraet && !e.target.closest('input')) store.setAuswahl({ art: 'device', id: geraet });
  });
  // Doppelklick auf den Namen = direkt umbenennen; sonst auf dem Eintrag = Dialog.
  el.addEventListener('dblclick', (e) => {
    const geraet = e.target.closest('[data-device]')?.dataset.device;
    if (!geraet || e.target.closest('button, input')) return;
    if (e.target.closest('.name')) starteUmbenennen(e.target.closest('.name'), geraet);
    else bearbeiteGeraet(store, geraet);
  });

  const starteUmbenennen = (span, id) => {
    const alt = store.get().project.devices.find((d) => d.id === id)?.name ?? '';
    const feld = document.createElement('input');
    feld.className = 'umbenennen';
    feld.value = alt;
    feld.setAttribute('aria-label', T.name);
    umbenennen = id;
    span.replaceWith(feld);
    feld.focus();
    feld.select();
    let fertig = false;
    const ende = (uebernehmen) => {
      if (fertig) return;
      fertig = true;
      umbenennen = null;
      const neu = feld.value.trim();
      if (uebernehmen && neu && neu !== alt) store.apply((p) => updateDevice(p, id, { name: neu }));
      else render();
    };
    feld.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') ende(true);
      else if (e.key === 'Escape') ende(false);
    });
    feld.addEventListener('blur', () => ende(true));
  };
  el.addEventListener('dragstart', (e) => {
    const typ = e.target.closest?.('[data-typ]');
    if (typ) e.dataTransfer?.setData('text/x-netzplan-typ', typ.dataset.typ);
  });

  store.subscribe(render);
  render();
}
