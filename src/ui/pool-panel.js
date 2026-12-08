// Linke Leiste: Gerätetypen des Pools (Klick legt ein Gerät an) und die Geräte der Anlage.
import { T, esc } from './texte.js';
import { addDevice } from '../core/model.js';
import { portsFuerTyp, entferneTyp } from '../core/pool.js';
import { bearbeiteGeraet, bearbeiteTyp } from './dialogs.js';

// „Server“, „Server 2“, „Server 3“ … – Namen bleiben in der Freigabeliste unterscheidbar.
function freierName(devices, basis) {
  const namen = new Set(devices.map((d) => d.name));
  if (!namen.has(basis)) return basis;
  let n = 2;
  while (namen.has(`${basis} ${n}`)) n += 1;
  return `${basis} ${n}`;
}

export function legeGeraetAn(store, typName, pos) {
  let neueId;
  store.apply((p) => {
    const n = p.devices.length;
    const r = addDevice(p, {
      name: freierName(p.devices, typName), typ: typName, ports: portsFuerTyp(store.get().pool, typName),
      x: pos?.x ?? 40 + (n % 6) * 150, y: pos?.y ?? 40 + Math.floor(n / 6) * 110,
    });
    neueId = r.id;
    return r;
  });
  store.setAuswahl({ art: 'device', id: neueId });
  return neueId;
}

const portText = (ports) => ports.map((p) => `${p.port}/${p.protokoll}`).join(', ');

export function mountPoolPanel(el, store) {
  const render = () => {
    const { project, pool, auswahl } = store.get();
    el.innerHTML = `<h2>${T.geraetepool}</h2>
      <ul class="typen">${pool.typen.map((t) => `<li>
        <button class="typ" data-typ="${esc(t.name)}" draggable="true" title="${esc(portText(t.ports))}">${esc(t.name)}</button>
        <button data-aktion="typ-bearbeiten" data-name="${esc(t.name)}" title="${T.bearbeiten}">✎</button>
        <button data-aktion="typ-loeschen" data-name="${esc(t.name)}" title="${T.loeschen}">×</button></li>`).join('')}</ul>
      <button data-aktion="typ-neu">${T.typHinzufuegen}</button>
      <h2>${T.geraete}</h2>
      ${project.devices.length ? '' : `<p class="leer">${T.keineGeraete}</p>`}
      <ul class="geraete">${project.devices.map((d) => `<li data-device="${esc(d.id)}"${auswahl?.art === 'device' && auswahl.id === d.id ? ' class="ausgewaehlt"' : ''}>
        <span class="name">${esc(d.name)}</span> <span class="ip">${esc(d.ip)}</span>
        <button data-aktion="bearbeiten" title="${T.bearbeiten}">✎</button>
        <div class="ports">${esc(portText(d.ports))}</div></li>`).join('')}</ul>`;
  };

  el.addEventListener('click', (e) => {
    const typ = e.target.closest('[data-typ]');
    if (typ) return void legeGeraetAn(store, typ.dataset.typ);
    const ziel = e.target.closest('[data-aktion]');
    const aktion = ziel?.dataset.aktion;
    const geraet = e.target.closest('[data-device]')?.dataset.device;
    if (aktion === 'typ-neu') bearbeiteTyp(store);
    else if (aktion === 'typ-bearbeiten') bearbeiteTyp(store, ziel.dataset.name);
    else if (aktion === 'typ-loeschen') {
      if (window.confirm(T.typLoeschenFrage(ziel.dataset.name))) store.setPool(entferneTyp(store.get().pool, ziel.dataset.name));
    } else if (aktion === 'bearbeiten' && geraet) bearbeiteGeraet(store, geraet);
    else if (geraet) store.setAuswahl({ art: 'device', id: geraet });
  });
  el.addEventListener('dblclick', (e) => {
    const geraet = e.target.closest('[data-device]')?.dataset.device;
    if (geraet) bearbeiteGeraet(store, geraet);
  });
  el.addEventListener('dragstart', (e) => {
    const typ = e.target.closest?.('[data-typ]');
    if (typ) e.dataTransfer?.setData('text/x-netzplan-typ', typ.dataset.typ);
  });

  store.subscribe(render);
  render();
}
