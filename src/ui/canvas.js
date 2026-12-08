// Blatt: Geräte als Kästen, Verbindungen als Pfeile (eine Linie je Richtung und Gerätepaar).
// Grafische Eingabe: Gerät ziehen = verschieben, vom Anschluss (Kreis rechts) auf ein anderes
// Gerät ziehen = Verbindung, Pool-Typ fallen lassen = Gerät, Rad/leere Fläche = Zoom/Verschieben.
// Alles läuft über den Store – die Tabelle zeigt dieselben Daten.
import { esc } from './texte.js';
import { updateDevice } from '../core/model.js';
import { geraetRechteck, geraetZeilen, gruppiereVerbindungen, kantenPunkte, GERAET_BREITE } from '../core/geometry.js';
import { legeGeraetAn } from './pool-panel.js';
import { bearbeiteGeraet, bearbeiteVerbindung, verbindeGeraete } from './dialogs.js';

const NS = 'http://www.w3.org/2000/svg';
const RASTER = 10;
const GEGENVERSATZ = 7;
const raster = (v) => Math.round(v / RASTER) * RASTER;

export function mountCanvas(el, store) {
  el.innerHTML = `<svg xmlns="${NS}" class="blatt" tabindex="-1">
    <defs><marker id="pfeil" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
      <path d="M0,0 L10,5 L0,10 z" fill="#57606a"/></marker></defs>
    <g class="welt"><g class="kanten"></g><g class="geraete"></g><line class="vorschau" visibility="hidden" marker-end="url(#pfeil)"/></g></svg>`;
  const svg = el.querySelector('svg');
  const welt = svg.querySelector('.welt');
  const vorschau = svg.querySelector('.vorschau');
  const ansicht = { x: 0, y: 0, k: 1 };
  let verschoben = null; // { id, x, y } während eines Zugs – erst beim Loslassen in den Store

  const setzeAnsicht = () => welt.setAttribute('transform', `translate(${ansicht.x} ${ansicht.y}) scale(${ansicht.k})`);
  const inWelt = (e) => {
    const r = svg.getBoundingClientRect();
    return { x: (e.clientX - r.left - ansicht.x) / ansicht.k, y: (e.clientY - r.top - ansicht.y) / ansicht.k };
  };
  const mitZug = (d) => (verschoben?.id === d.id ? { ...d, x: verschoben.x, y: verschoben.y } : d);

  const zeichne = () => {
    const { project, auswahl } = store.get();
    const devices = project.devices.map(mitZug);
    const rechtecke = new Map(devices.map((d) => [d.id, geraetRechteck(d)]));
    const gruppen = gruppiereVerbindungen(project);
    const paare = new Set(gruppen.map((g) => `${g.von}\u0000${g.nach}`));

    svg.querySelector('.kanten').innerHTML = gruppen.filter((g) => rechtecke.has(g.von) && rechtecke.has(g.nach)).map((g) => {
      const versatz = paare.has(`${g.nach}\u0000${g.von}`) ? GEGENVERSATZ : 0;
      const k = kantenPunkte(rechtecke.get(g.von), rechtecke.get(g.nach), versatz);
      const breite = g.label.length * 6.6 + 8;
      const aus = auswahl?.art === 'connection' && g.ids.includes(auswahl.id);
      // Jeder Port ist ein eigenes tspan mit der Verbindungs-ID: Klick wählt genau diese
      // Verbindung (bei mehreren Ports an einem Pfeil), Doppelklick bearbeitet sie.
      const teile = g.teile.map((t) => `<tspan class="teil${aus && auswahl.id === t.id ? ' ausgewaehlt' : ''}" data-connection="${esc(t.id)}">${esc(t.text)}</tspan>`).join(', ');
      return `<g class="kante${aus ? ' ausgewaehlt' : ''}" data-gruppe="${esc(g.ids[0])}" data-ids="${esc(g.ids.join(' '))}">
        <line class="treffer" x1="${k.x1}" y1="${k.y1}" x2="${k.x2}" y2="${k.y2}"/>
        <line class="strich" x1="${k.x1}" y1="${k.y1}" x2="${k.x2}" y2="${k.y2}" marker-end="url(#pfeil)"/>
        <rect class="label-hg" x="${k.lx - breite / 2}" y="${k.ly - 9}" width="${breite}" height="18" rx="3"/>
        <text class="label" x="${k.lx}" y="${k.ly + 4}" text-anchor="middle">${teile}${esc(g.suffix)}</text></g>`;
    }).join('');

    svg.querySelector('.geraete').innerHTML = devices.map((d) => {
      const r = rechtecke.get(d.id);
      const aus = auswahl?.art === 'device' && auswahl.id === d.id;
      const zeilen = geraetZeilen(d).map((t, i) => `<text class="${i ? 'zeile' : 'name'}" x="${r.x + 10}" y="${r.y + 22 + i * 16}">${esc(t)}</text>`).join('');
      return `<g class="geraet${aus ? ' ausgewaehlt' : ''}" data-device="${esc(d.id)}">
        <rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="5"/>${zeilen}
        <circle data-anschluss="1" cx="${r.x + r.w}" cy="${r.y + r.h / 2}" r="6"><title>Ziehen = Verbindung</title></circle></g>`;
    }).join('');
  };

  const treffer = (punkt, ausser) => store.get().project.devices.find((d) => {
    if (d.id === ausser) return false;
    const r = geraetRechteck(d);
    return punkt.x >= r.x && punkt.x <= r.x + r.w && punkt.y >= r.y && punkt.y <= r.y + r.h;
  });

  // Ein Zug (mousedown → mousemove … → mouseup); fertig(bewegt, e) entscheidet am Ende.
  const zug = (start, bewegen, fertig) => {
    let bewegt = false;
    const move = (e) => {
      if (Math.abs(e.clientX - start.clientX) + Math.abs(e.clientY - start.clientY) > 2) bewegt = true;
      if (bewegt) bewegen(e);
    };
    const up = (e) => {
      document.removeEventListener('mousemove', move);
      document.removeEventListener('mouseup', up);
      fertig(bewegt, e);
    };
    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', up);
  };

  svg.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    // preventDefault unten verhindert das normale Fokuswechseln – sonst bliebe ein Tabellenfeld
    // fokussiert und Entf würde dort Text löschen statt das ausgewählte Gerät.
    document.activeElement?.blur?.();
    svg.focus?.({ preventScroll: true });
    const start = { clientX: e.clientX, clientY: e.clientY };
    const p0 = inWelt(e);
    const g = e.target.closest('[data-device]');
    if (e.target.closest('[data-anschluss]') && g) {
      e.preventDefault();
      const von = g.dataset.device;
      const r = geraetRechteck(store.get().project.devices.find((d) => d.id === von));
      const ax = r.x + r.w; const ay = r.y + r.h / 2;
      zug(start, (ev) => {
        const p = inWelt(ev);
        for (const [k, v] of Object.entries({ x1: ax, y1: ay, x2: p.x, y2: p.y })) vorschau.setAttribute(k, v);
        vorschau.setAttribute('visibility', 'visible');
      }, (bewegt, ev) => {
        vorschau.setAttribute('visibility', 'hidden');
        const ziel = bewegt && treffer(inWelt(ev), von);
        if (ziel) verbindeGeraete(store, von, ziel.id);
      });
    } else if (g) {
      e.preventDefault();
      const id = g.dataset.device;
      const d = store.get().project.devices.find((x) => x.id === id);
      zug(start, (ev) => {
        const p = inWelt(ev);
        verschoben = { id, x: raster(d.x + p.x - p0.x), y: raster(d.y + p.y - p0.y) };
        zeichne();
      }, (bewegt) => {
        const ziel = verschoben;
        verschoben = null;
        if (bewegt && ziel && (ziel.x !== d.x || ziel.y !== d.y)) store.apply((p) => updateDevice(p, id, { x: ziel.x, y: ziel.y }));
        else zeichne();
        store.setAuswahl({ art: 'device', id });
      });
    } else if (!e.target.closest('[data-gruppe]')) {
      const a0 = { x: ansicht.x, y: ansicht.y };
      zug(start, (ev) => {
        ansicht.x = a0.x + ev.clientX - start.clientX;
        ansicht.y = a0.y + ev.clientY - start.clientY;
        setzeAnsicht();
      }, (bewegt) => { if (!bewegt) store.setAuswahl(null); });
    }
  });

  // Welche Verbindung eines Pfeils gemeint ist: der angeklickte Port; sonst die schon
  // gewählte, wenn sie zu diesem Pfeil gehört; sonst die erste.
  const verbindungAmPfeil = (ziel) => {
    const kante = ziel.closest('[data-gruppe]');
    if (!kante) return null;
    const teil = ziel.closest('[data-connection]');
    if (teil) return teil.dataset.connection;
    const a = store.get().auswahl;
    return a?.art === 'connection' && kante.dataset.ids.split(' ').includes(a.id) ? a.id : kante.dataset.gruppe;
  };

  svg.addEventListener('click', (e) => {
    const id = verbindungAmPfeil(e.target);
    if (id) store.setAuswahl({ art: 'connection', id });
  });
  const doppelt = (ziel) => {
    const id = verbindungAmPfeil(ziel);
    const g = ziel.closest('[data-device]');
    if (id) bearbeiteVerbindung(store, id);
    else if (g) bearbeiteGeraet(store, g.dataset.device);
  };
  svg.addEventListener('dblclick', (e) => doppelt(e.target));

  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = inWelt(e);
    const k = Math.min(4, Math.max(0.2, ansicht.k * 1.1 ** (-e.deltaY / 100)));
    ansicht.x += (ansicht.k - k) * p.x;
    ansicht.y += (ansicht.k - k) * p.y;
    ansicht.k = k;
    setzeAnsicht();
  }, { passive: false });

  svg.addEventListener('dragover', (e) => e.preventDefault());
  svg.addEventListener('drop', (e) => {
    const typ = e.dataTransfer?.getData('text/x-netzplan-typ');
    if (!typ) return;
    e.preventDefault();
    const p = inWelt(e);
    legeGeraetAn(store, typ, { x: raster(p.x - GERAET_BREITE / 2), y: raster(p.y - 20) });
  });

  setzeAnsicht();
  store.subscribe(zeichne);
  zeichne();
  return { svgElement: () => svg };
}
