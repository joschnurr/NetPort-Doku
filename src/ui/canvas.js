// Blatt: Geräte als Kästen, Verbindungen als Pfeile (eine Linie je Richtung und Gerätepaar).
// Grafische Eingabe: Gerät ziehen = verschieben, vom Anschluss (Kreis rechts) auf ein anderes
// Gerät ziehen = Verbindung, Pool-Typ fallen lassen = Gerät, Rad/leere Fläche = Zoom/Verschieben.
// Alles läuft über den Store – die Tabelle zeigt dieselben Daten.
import { T, esc } from './texte.js';
import { updateDevice, verschiebeZiel } from '../core/model.js';
import { zweckFarbe, zweckListe, setzeZweckFarbe } from '../core/zwecke.js';
import { symbolSvg } from '../core/symbole.js';
import { geraetRechteck, geraetLayout, gruppiereVerbindungen, geradePunkte, anschlussRechteck, andockPunkte, portFarben, portStuecke, GERAET_BREITE, TRENN } from '../core/geometry.js';
import { gruppenRahmen, belegteRechtecke, anordnungsWahl, faechertAuf } from '../core/anordnung.js';
import { rundPfad, schwungVerlauf } from '../core/linienform.js';
import { umgehePunkte, faechereAuf, einfachePunkte } from '../core/linienfuehrung.js';
import { platziereBeschriftungen } from '../core/beschriftung.js';
import { darstellungsWerte, zeigtBemerkung } from '../core/darstellung.js';
import { legeGeraetAn } from './pool-panel.js';
import { dienstName } from '../core/pool.js';
import { anschluesseVon, sicht, hatMehrere } from '../core/anschluesse.js';
import { gewaehlteGeraete } from '../core/store.js';
import { waehleGeraete, umschalten } from './kopieren.js';
import { bearbeiteGeraet, bearbeiteVerbindung, verbindeGeraete, zeigeFehler, zeigeHinweis } from './dialogs.js';

const NS = 'http://www.w3.org/2000/svg';
const RASTER = 10;
const GEGENVERSATZ = 7;
const SYMBOL_GROESSE = 22;
const ZOOM_MIN = 0.2;
const ZOOM_MAX = 4;
const ZOOM_SCHRITT = 1.25; // je Klick auf − / +
const begrenzt = (k) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, k));
const raster = (v) => Math.round(v / RASTER) * RASTER;
const spitzeId = (farbe) => `pfeil-${farbe.slice(1)}`;

export function mountCanvas(el, store) {
  el.innerHTML = `<svg xmlns="${NS}" class="blatt" tabindex="-1">
    <defs><marker id="pfeil" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
      <path class="spitze" d="M0,0 L10,5 L0,10 z"/></marker></defs>
    <g class="welt"><g class="rahmen"></g><g class="kanten"></g><g class="geraete"></g><line class="vorschau" visibility="hidden" marker-end="url(#pfeil)"/><rect class="lasso" visibility="hidden"/></g></svg>
    <div class="legende" hidden></div>
    <div class="zoom" role="group" aria-label="${T.zoom}"><button data-zoom="kleiner" title="${T.zoomKleiner}">−</button><button data-zoom="normal" class="stufe" title="${T.zoomNormal}">100 %</button><button data-zoom="groesser" title="${T.zoomGroesser}">+</button><button data-zoom="einpassen" title="${T.einpassen}"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M1 5V1h4M9 1h4v4M13 9v4H9M5 13H1V9"/></svg></button></div><div class="tipp" role="tooltip" hidden></div>`;
  const svg = el.querySelector('svg');
  const welt = svg.querySelector('.welt');
  const vorschau = svg.querySelector('.vorschau');
  const lasso = svg.querySelector('.lasso');
  const ansicht = { x: 0, y: 0, k: 1 };
  let verschoben = null; // { ids: Set, dx, dy } während eines Zugs – erst beim Loslassen in den Store
  // Ausweichende Linien sind teurer: Wege je Lage aller Geräte zwischenspeichern. Während
  // eines Zugs laufen die Pfeile des gezogenen Geräts einfach rechtwinklig; die übrigen
  // behalten ihren Weg, bis das Gerät losgelassen ist.
  let wege = { lage: '', karte: new Map() };
  let schilderCache = { schluessel: '', plaetze: [] };
  // Vorschau (Dialog „Verbindungslinien“): fn(project) → vorläufiges Projekt, nur zum Zeichnen.
  let vorschauFn = null;

  const zoomLeiste = el.querySelector('.zoom');
  const setzeAnsicht = () => {
    welt.setAttribute('transform', `translate(${ansicht.x} ${ansicht.y}) scale(${ansicht.k})`);
    zoomLeiste.querySelector('.stufe').textContent = `${Math.round(ansicht.k * 100)} %`;
    zoomLeiste.querySelector('[data-zoom="kleiner"]').disabled = ansicht.k <= ZOOM_MIN;
    zoomLeiste.querySelector('[data-zoom="groesser"]').disabled = ansicht.k >= ZOOM_MAX;
  };
  // Auf Stufe k zoomen; der Punkt (x, y) des Blatts (Bildschirmpixel) bleibt dabei stehen.
  const zoomeAuf = (stufe, x, y) => {
    const k = begrenzt(stufe);
    ansicht.x = x - ((x - ansicht.x) / ansicht.k) * k;
    ansicht.y = y - ((y - ansicht.y) / ansicht.k) * k;
    ansicht.k = k;
    setzeAnsicht();
  };
  const inWelt = (e) => {
    const r = svg.getBoundingClientRect();
    return { x: (e.clientX - r.left - ansicht.x) / ansicht.k, y: (e.clientY - r.top - ansicht.y) / ansicht.k };
  };
  const mitZug = (d) => (verschoben?.ids.has(d.id) ? { ...d, x: d.x + verschoben.dx, y: d.y + verschoben.dy } : d);

  const zeichne = () => {
    const { project: gespeichert, auswahl } = store.get();
    const project = vorschauFn ? vorschauFn(gespeichert) : gespeichert;
    // Strichstärken als CSS-Variablen am SVG – der Klon für PNG/Druck nimmt sie mit. Die Größe
    // der Pfeilspitzen zählt in Einheiten der Linienstärke (markerUnits strokeWidth).
    const dw = darstellungsWerte(project);
    const mitBemerkung = zeigtBemerkung(project);
    svg.style.setProperty('--rahmen-breite', String(dw.rahmen));
    svg.style.setProperty('--linien-breite', String(dw.linie));
    const spitzeGroesse = String(Math.round((dw.spitze / dw.linie) * 100) / 100);
    for (const a of ['markerWidth', 'markerHeight']) svg.querySelector('#pfeil').setAttribute(a, spitzeGroesse);
    const devices = project.devices.map(mitZug);
    const rechtecke = new Map(devices.map((d) => [d.id, geraetRechteck(d, mitBemerkung)]));
    const gruppen = gruppiereVerbindungen(project);
    const paare = new Set(gruppen.map((g) => `${g.von}\u0000${g.nach}`));
    const verbindung = new Map(project.connections.map((c) => [c.id, c]));
    const farbeVon = (id) => zweckFarbe(project, verbindung.get(id)?.zweck);
    // Pfeilspitzen erben die Linienfarbe nicht – je verwendeter Farbe ein eigener Marker.
    const spitzen = new Set();
    const wahl = anordnungsWahl(project);
    // Rechtwinkliger, ausweichender Weg auch für abgerundete Ecken; der Knickabstand gehört zur Lage.
    const eckig = wahl.linien === 'eckig' || wahl.linien === 'rund';
    const { knick } = wahl;
    const lage = `${knick}|${project.devices.map((d) => { const q = geraetRechteck(d, mitBemerkung); return `${q.x},${q.y},${q.w},${q.h}`; }).join(';')}`;
    if (eckig && !verschoben && wege.lage !== lage) wege = { lage, karte: new Map() };
    const hindernisse = eckig ? [...rechtecke.values()] : [];
    const linie = (a, b, versatz, g) => {
      if (wahl.linien === 'schwung') return schwungVerlauf(a, b, versatz, knick);
      if (eckig) {
        if (verschoben && (verschoben.ids.has(g.von) || verschoben.ids.has(g.nach))) return einfachePunkte(a, b, versatz, knick);
        const schluessel = `${g.von}:${g.vonAnschluss}>${g.nach}:${g.nachAnschluss}>${versatz}>${a.andock?.y ?? ''}>${b.andock?.y ?? ''}`;
        if (!wege.karte.has(schluessel) || (!verschoben && wege.lage !== lage)) wege.karte.set(schluessel, umgehePunkte(a, b, hindernisse, versatz, knick));
        return wege.karte.get(schluessel);
      }
      return geradePunkte(a, b, versatz, knick);
    };

    const sichtbar = gruppen.filter((g) => rechtecke.has(g.von) && rechtecke.has(g.nach));
    // Geräte mit mehreren Anschlüssen: Pfeile kommen links am Streifen ihres Anschlusses an und gehen
    // rechts davon ab (Andockpunkte); Geräte mit einem Anschluss: ganzer Kasten, günstigste Seite.
    const geraetVon = new Map(devices.map((d) => [d.id, d]));
    // Identische Pfeile (gleiche Ports und Verwendung) teilen sich den Andockplatz und laufen
    // als ein Strang hinein.
    const gleich = (g) => `${g.label}\u0000${[...new Set(g.ids.map((id) => verbindung.get(id)?.zweck ?? ''))].sort().join('\u0000')}`;
    const andock = andockPunkte(sichtbar, geraetVon, gleich, { alle: wahl.seitlich, mitBemerkung });
    const platz = (p) => (p ? `@${p.x},${p.y}` : '');
    const buendel = sichtbar.map((g, n) => (andock[n].von || andock[n].nach ? `${gleich(g)}${andock[n].nach ? `>${platz(andock[n].nach)}` : `<${platz(andock[n].von)}`}` : undefined));
    const ende = (id, punkt) => (punkt ? { ...rechtecke.get(id), andock: punkt } : rechtecke.get(id));
    let verlaeufe = sichtbar.map((g, n) => linie(ende(g.von, andock[n].von), ende(g.nach, andock[n].nach), paare.has(`${g.nach}\u0000${g.von}`) ? GEGENVERSATZ : 0, g));
    if (faechertAuf(wahl)) verlaeufe = faechereAuf(verlaeufe, buendel);
    if (wahl.linien === 'rund') verlaeufe = verlaeufe.map((v) => ({ ...v, pfad: rundPfad(v.punkte, wahl.radius) }));
    // Beschriftungen gemeinsam platzieren: keine Überlappung untereinander und mit Geräten.
    const breiteVon = (g) => g.label.length * 6.6 + 8;
    // Während eines Zugs bleiben die Schilder an ihrer einfachen Stelle (flüssiges Ziehen);
    // sonst wird nur neu gerechnet, wenn sich Linien, Texte oder Geräte geändert haben.
    let plaetze;
    if (verschoben) plaetze = verlaeufe.map((v) => ({ lx: v.lx, ly: v.ly }));
    else {
      const schluessel = JSON.stringify([verlaeufe.map((v) => [v.punkte, v.lx, v.ly]), sichtbar.map((g) => g.label), lage]);
      if (schilderCache.schluessel !== schluessel) {
        schilderCache = { schluessel, plaetze: platziereBeschriftungen(verlaeufe, sichtbar.map((g) => ({ breite: breiteVon(g), hoehe: 18 })), [...rechtecke.values()]) };
      }
      plaetze = schilderCache.plaetze;
    }
    // Griff an der Spitze des ausgewählten Pfeils: ziehen = alle Verbindungen des Pfeils umhängen.
    const griff = (punkte, ids) => `<circle class="griff" data-griff="${esc(ids.join(' '))}" cx="${punkte.at(-1)[0]}" cy="${punkte.at(-1)[1]}" r="7"><title>${T.zielZiehen}</title></circle>`;
    const kanten = sichtbar.map((g, nr) => {
      const k = { ...verlaeufe[nr], ...plaetze[nr] };
      // Abgerundet/geschwungen: <path>, sonst <polyline> (Punkte bleiben im Attribut lesbar).
      const form = k.pfad ? `path d="${k.pfad}"` : `polyline points="${k.punkte.map((p) => p.join(',')).join(' ')}"`;
      const breite = g.label.length * 6.6 + 8;
      const aus = auswahl?.art === 'connection' && g.ids.includes(auswahl.id);
      // Jeder Port ist ein eigenes tspan mit der Verbindungs-ID: Klick wählt genau diese
      // Verbindung (bei mehreren Ports an einem Pfeil), Doppelklick bearbeitet sie.
      // Farbe des Pfeils: die gemeinsame Zweck-Farbe; bei gemischten Zwecken neutral, dann
      // trägt jeder Port seine eigene Farbe.
      const farben = new Set(g.ids.map(farbeVon));
      const farbe = farben.size === 1 ? [...farben][0] : null;
      if (farbe) spitzen.add(farbe);
      const teile = g.teile.map((t) => {
        const f = farbe ? null : farbeVon(t.id);
        return `<tspan class="teil${aus && auswahl.id === t.id ? ' ausgewaehlt' : ''}" data-connection="${esc(t.id)}"${f ? ` fill="${f}"` : ''}>${esc(t.text)}</tspan>`;
      }).join(', ');
      return `<g class="kante${aus ? ' ausgewaehlt' : ''}" data-gruppe="${esc(g.ids[0])}" data-ids="${esc(g.ids.join(' '))}"${farbe ? ` style="--farbe:${farbe}"` : ''}>
        <${form} class="treffer"/>
        <${form} class="strich" marker-end="url(#${farbe ? spitzeId(farbe) : 'pfeil'})"/>
        <rect class="label-hg" x="${k.lx - breite / 2}" y="${k.ly - 9}" width="${breite}" height="18" rx="3"/>
        <text class="label" x="${k.lx}" y="${k.ly + 4}" text-anchor="middle">${teile}${esc(g.suffix)}</text>${aus && !verschoben ? griff(k.punkte, g.ids) : ''}</g>`;
    }).join('');
    svg.querySelector('.kanten').innerHTML = `<defs>${[...spitzen].map((f) => `<marker id="${spitzeId(f)}" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="${spitzeGroesse}" markerHeight="${spitzeGroesse}" orient="auto-start-reverse">
      <path d="M0,0 L10,5 L0,10 z" fill="${f}"/></marker>`).join('')}</defs>${kanten}`;
    zeigeLegende(project);
    // Gruppenrahmen hinter Pfeilen und Geräten; folgen auch einem Gerät, das gerade gezogen wird.
    svg.querySelector('.rahmen').innerHTML = gruppenRahmen({ ...project, devices }).map((r) => `<g class="gruppe-rahmen"${r.farbe ? ` style="--farbe:${r.farbe}"` : ''}>
      <rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="8"/><text x="${r.x + 10}" y="${r.y + 15}">${esc(r.gruppe)}</text></g>`).join('');

    const gewaehlt = new Set(gewaehlteGeraete(auswahl));
    svg.querySelector('.geraete').innerHTML = devices.map((d) => {
      const r = rechtecke.get(d.id);
      const aus = gewaehlt.has(d.id);
      // Mit Symbol links oben rücken die Textzeilen ein.
      const symbol = symbolSvg(d.symbol, r.x + 8, r.y + 8, SYMBOL_GROESSE);
      const layout = geraetLayout(d, mitBemerkung);
      const tx = r.x + (symbol ? layout.einzug : 10);
      // Ports in der Farbe der Verwendung ihrer Verbindung – wie am Pfeil.
      const farben = portFarben(project, d);
      const text = (z) => (z.ports ? portStuecke(z.text).map((st) => {
        const f = st.port && farben.get(`${z.anschluss}|${z.ports}|${st.port}`);
        return f ? `<tspan class="port-farbig" fill="${f}">${esc(st.text)}</tspan>` : esc(st.text);
      }).join('') : esc(z.text));
      const zeilen = layout.zeilen.map((z) => `<text class="${z.art}${z.voll ? ' gekuerzt' : ''}" x="${tx}" y="${r.y + z.y + 12}">${z.voll ? `<title>${esc(z.voll)}</title>` : ''}${text(z)}</text>`).join('');
      const trenner = layout.trenner.map((y) => `<line class="trenner" x1="${r.x}" x2="${r.x + r.w}" y1="${r.y + y}" y2="${r.y + y}"/>`).join('');
      // Ziehkreise rechts: je Anschluss einer (Verbindung von genau diesem Anschluss), sonst einer mittig.
      const kreise = hatMehrere(d)
        ? anschluesseVon(d).map((a) => { const s = anschlussRechteck(d, a.id, mitBemerkung); return `<circle data-anschluss="${esc(a.id)}" cx="${r.x + r.w}" cy="${s.y + s.h / 2}" r="5"><title>${esc(T.verbindungVon(a.name))}</title></circle>`; }).join('')
        : `<circle data-anschluss="" cx="${r.x + r.w}" cy="${r.y + r.h / 2}" r="6"><title>${T.verbindungZiehen}</title></circle>`;
      return `<g class="geraet${aus ? ' ausgewaehlt' : ''}" data-device="${esc(d.id)}">
        <rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="5"/>${trenner}${symbol}${zeilen}${kreise}</g>`;
    }).join('');
  };

  // Legende: verwendete Zwecke mit Farbfeld; nur neu bauen, wenn sich etwas geändert hat,
  // sonst schlösse sich ein offener Farbwähler bei jedem Neuzeichnen.
  const legende = el.querySelector('.legende');
  let letzteLegende = '';
  const zeigeLegende = (project) => {
    const eintraege = zweckListe(project).map((z) => [z, zweckFarbe(project, z) ?? '#57606a']);
    const schluessel = JSON.stringify(eintraege);
    if (schluessel === letzteLegende) return;
    letzteLegende = schluessel;
    legende.hidden = !eintraege.length;
    legende.innerHTML = `<h3>${T.legende}</h3>${eintraege.map(([z, f]) => `<label title="${esc(T.farbeAendern(z))}">
      <input type="color" value="${f}" data-zweck="${esc(z)}"> ${esc(z)}</label>`).join('')}`;
  };
  legende.addEventListener('change', (e) => {
    const z = e.target.dataset?.zweck;
    if (z === undefined) return;
    const r = store.apply((p) => setzeZweckFarbe(p, z, e.target.value));
    if (r.error) zeigeFehler(r.error);
  });
  legende.addEventListener('keydown', (e) => e.stopPropagation());

  // Pfeilende vom Griff auf ein anderes Gerät ziehen (seit 0.8): Vorschau vom Pfeilanfang zum
  // Zeiger; losgelassen über einem Gerät hängt das Ziel aller Verbindungen des Pfeils um – auf den
  // Anschluss-Streifen unter dem Zeiger. Ein Rückgängig-Schritt.
  const zieheZiel = (e, start, griffEl) => {
    e.preventDefault();
    const ids = griffEl.dataset.griff.split(' ');
    const erste = store.get().project.connections.find((c) => c.id === ids[0]);
    if (!erste) return;
    const strich = griffEl.closest('.kante').querySelector('.strich');
    const [ax, ay] = (strich.getAttribute('points') ?? strich.getAttribute('d')).match(/-?[\d.]+/g).slice(0, 2).map(Number); // <polyline> oder <path>
    const weg = () => vorschau.setAttribute('visibility', 'hidden');
    zug(start, (ev) => {
      const p = inWelt(ev);
      for (const [k, v] of Object.entries({ x1: ax, y1: ay, x2: p.x, y2: p.y })) vorschau.setAttribute(k, v);
      vorschau.setAttribute('visibility', 'visible');
    }, (bewegt, ev) => {
      weg();
      if (!bewegt) return;
      const punkt = inWelt(ev);
      const ziel = treffer(punkt);
      if (!ziel) return;
      if (ziel.id === erste.von) return void zeigeHinweis(T.zielIstQuelle);
      const anschluss = anschlussUnter(ziel, punkt);
      if (ziel.id === erste.nach && (!anschluss || anschluss === erste.nachAnschluss)) return;
      const r = verschiebeZiel(store.get().project, ids, ziel.id, anschluss);
      if (r.verschoben) store.apply(() => r.project);
      if (r.uebersprungen) zeigeHinweis(T.zielUebersprungen(r.uebersprungen));
    }, weg);
  };

  // Anschluss-Streifen eines Geräts unter dem Punkt (bei einem Anschluss: undefined → Vorschlag).
  const anschlussUnter = (d, punkt) => (anschluesseVon(d).length < 2 ? undefined : anschluesseVon(d).find((a) => {
    const r = anschlussRechteck(d, a.id, zeigtBemerkung(store.get().project));
    return punkt.y >= r.y - TRENN / 2 && punkt.y <= r.y + r.h + TRENN / 2;
  })?.id);

  const treffer = (punkt, ausser) => store.get().project.devices.find((d) => {
    if (d.id === ausser) return false;
    const r = geraetRechteck(d, zeigtBemerkung(store.get().project));
    return punkt.x >= r.x && punkt.x <= r.x + r.w && punkt.y >= r.y && punkt.y <= r.y + r.h;
  });

  // Ein Zug (pointerdown → pointermove … → pointerup) eines Zeigers – Maus, Finger oder Stift.
  // fertig(bewegt, e) entscheidet am Ende; abbruch() räumt auf, wenn ein zweiter Finger
  // dazukommt (dann wird gezoomt) oder der Browser den Zeiger abbricht.
  let laufenderZug = null;
  const SCHWELLE = { mouse: 2, pen: 4, touch: 8 }; // Finger zittern mehr als die Maus
  const zug = (start, bewegen, fertig, abbruch = () => {}) => {
    let bewegt = false;
    const gleicherZeiger = (e) => e.pointerId === start.pointerId;
    const move = (e) => {
      if (!gleicherZeiger(e)) return;
      if (Math.abs(e.clientX - start.clientX) + Math.abs(e.clientY - start.clientY) > (SCHWELLE[start.pointerType] ?? 2)) bewegt = true;
      if (bewegt) bewegen(e);
    };
    const ende = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', cancel);
      laufenderZug = null;
    };
    const up = (e) => { if (gleicherZeiger(e)) { ende(); fertig(bewegt, e); } };
    const cancel = (e) => { if (gleicherZeiger(e)) { ende(); abbruch(); } };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', cancel);
    laufenderZug = { abbrechen: () => { ende(); abbruch(); } };
  };

  // Zwei Finger: zoomen (Abstand) und verschieben (Mittelpunkt). Startet, sobald der zweite
  // Finger aufsetzt; ein laufender Zug des ersten Fingers wird dann abgebrochen.
  const finger = new Map(); // pointerId → { x, y } in Bildschirmkoordinaten relativ zum Blatt
  let zweiFinger = null;
  const relativ = (e) => { const r = svg.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const fingerLage = () => {
    const [a, b] = [...finger.values()];
    return { abstand: Math.hypot(b.x - a.x, b.y - a.y) || 1, mitte: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  };
  document.addEventListener('pointermove', (e) => {
    if (!finger.has(e.pointerId)) return;
    finger.set(e.pointerId, relativ(e));
    if (!zweiFinger || finger.size !== 2) return;
    const { abstand, mitte } = fingerLage();
    const k = begrenzt(zweiFinger.k * (abstand / zweiFinger.abstand));
    ansicht.k = k;
    ansicht.x = mitte.x - zweiFinger.welt.x * k;
    ansicht.y = mitte.y - zweiFinger.welt.y * k;
    setzeAnsicht();
  });
  const fingerWeg = (e) => {
    finger.delete(e.pointerId);
    if (finger.size < 2) zweiFinger = null;
  };
  document.addEventListener('pointerup', fingerWeg);
  document.addEventListener('pointercancel', fingerWeg);

  // Doppeltipp bzw. Doppelklick selbst erkennen: Der erste Klick auf ein Gerät zeichnet das Blatt neu,
  // das angeklickte Element verschwindet – dafür meldet der Browser dann kein dblclick. Wo er es doch
  // meldet (Pfeile), wird es kurz danach ignoriert, damit der Dialog nicht zweimal aufgeht.
  let letzterTipp = null;
  let dblclickIgnorierenBis = 0;
  const tippStart = new Map(); // pointerId → { x, y, zeit }
  svg.addEventListener('pointerup', (e) => {
    const s = tippStart.get(e.pointerId);
    tippStart.delete(e.pointerId);
    const mitFinger = e.pointerType === 'touch';
    if (!s || Math.hypot(e.clientX - s.x, e.clientY - s.y) > (mitFinger ? SCHWELLE.touch : 4)) { letzterTipp = null; return; }
    const jetzt = Date.now();
    if (letzterTipp && jetzt - letzterTipp.zeit < 400 && Math.hypot(e.clientX - letzterTipp.x, e.clientY - letzterTipp.y) < (mitFinger ? 30 : 6)) {
      letzterTipp = null;
      dblclickIgnorierenBis = jetzt + 700;
      doppelt(e.target);
    } else letzterTipp = { x: e.clientX, y: e.clientY, zeit: jetzt };
  });

  svg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    tippStart.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (e.pointerType === 'touch') {
      finger.set(e.pointerId, relativ(e));
      if (finger.size >= 2) {
        e.preventDefault();
        laufenderZug?.abbrechen();
        if (finger.size === 2) {
          const { abstand, mitte } = fingerLage();
          zweiFinger = { abstand, k: ansicht.k, welt: { x: (mitte.x - ansicht.x) / ansicht.k, y: (mitte.y - ansicht.y) / ansicht.k } };
        }
        return;
      }
    }
    // preventDefault unten verhindert das normale Fokuswechseln – sonst bliebe ein Tabellenfeld
    // fokussiert und Entf würde dort Text löschen statt das ausgewählte Gerät.
    document.activeElement?.blur?.();
    svg.focus?.({ preventScroll: true });
    // Eine Textmarkierung auf der Seite aufheben: Strg+C kopiert danach die gewählten Geräte.
    window.getSelection?.()?.removeAllRanges?.();
    const start = { clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId, pointerType: e.pointerType };
    const griffEl = e.target.closest('[data-griff]');
    if (griffEl) return void zieheZiel(e, start, griffEl);
    const p0 = inWelt(e);
    const g = e.target.closest('[data-device]');
    const kreis = e.target.closest('[data-anschluss]');
    if (kreis && g) {
      e.preventDefault();
      const von = g.dataset.device;
      const vonAnschluss = kreis.dataset.anschluss || undefined;
      const ax = Number(kreis.getAttribute('cx')); const ay = Number(kreis.getAttribute('cy'));
      zug(start, (ev) => {
        const p = inWelt(ev);
        for (const [k, v] of Object.entries({ x1: ax, y1: ay, x2: p.x, y2: p.y })) vorschau.setAttribute(k, v);
        vorschau.setAttribute('visibility', 'visible');
      }, (bewegt, ev) => {
        vorschau.setAttribute('visibility', 'hidden');
        const punkt = inWelt(ev);
        const ziel = bewegt && treffer(punkt, von);
        if (ziel) verbindeGeraete(store, von, ziel.id, { vonAnschluss, nachAnschluss: anschlussUnter(ziel, punkt) });
      }, () => vorschau.setAttribute('visibility', 'hidden'));
    } else if (g) {
      e.preventDefault();
      const id = g.dataset.device;
      const d = store.get().project.devices.find((x) => x.id === id);
      const strg = e.ctrlKey || e.metaKey;
      // Gehört das Gerät zur Mehrfachauswahl, wandern alle gewählten mit.
      const gewaehlt = gewaehlteGeraete(store.get().auswahl);
      const ids = new Set(gewaehlt.includes(id) ? gewaehlt : [id]);
      zug(start, (ev) => {
        const p = inWelt(ev);
        verschoben = { ids, dx: raster(d.x + p.x - p0.x) - d.x, dy: raster(d.y + p.y - p0.y) - d.y };
        zeichne();
      }, (bewegt) => {
        const ziel = verschoben;
        verschoben = null;
        if (bewegt && ziel && (ziel.dx || ziel.dy)) {
          store.apply((p) => p.devices.filter((x) => ids.has(x.id)).reduce((q, x) => updateDevice(q, x.id, { x: x.x + ziel.dx, y: x.y + ziel.dy }), p));
        } else zeichne();
        if (strg && !bewegt) umschalten(store, id);
        else if (ids.size > 1) waehleGeraete(store, [...ids], id);
        else store.setAuswahl({ art: 'device', id });
      }, () => { verschoben = null; zeichne(); });
    } else if (e.shiftKey && !e.target.closest('[data-gruppe]')) {
      // Umschalt+Ziehen auf leerer Fläche: Rahmen aufziehen, die berührten Geräte werden gewählt.
      e.preventDefault(); // sonst markiert Umschalt+Ziehen Text der Seite
      const rahmen = (ev) => { const p = inWelt(ev); return { x: Math.min(p.x, p0.x), y: Math.min(p.y, p0.y), w: Math.abs(p.x - p0.x), h: Math.abs(p.y - p0.y) }; };
      const weg = () => lasso.setAttribute('visibility', 'hidden');
      zug(start, (ev) => {
        const r = rahmen(ev);
        for (const [k, v] of Object.entries({ x: r.x, y: r.y, width: r.w, height: r.h })) lasso.setAttribute(k, v);
        lasso.setAttribute('visibility', 'visible');
      }, (bewegt, ev) => {
        weg();
        if (!bewegt) return void store.setAuswahl(null);
        const r = rahmen(ev);
        const mit = zeigtBemerkung(store.get().project);
        const ids = store.get().project.devices.filter((x) => {
          const q = geraetRechteck(x, mit);
          return q.x < r.x + r.w && q.x + q.w > r.x && q.y < r.y + r.h && q.y + q.h > r.y;
        }).map((x) => x.id);
        waehleGeraete(store, ids);
      }, weg);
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
  svg.addEventListener('dblclick', (e) => { if (Date.now() >= dblclickIgnorierenBis) doppelt(e.target); });

  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = relativ(e);
    zoomeAuf(ansicht.k * 1.1 ** (-e.deltaY / 100), p.x, p.y);
  }, { passive: false });

  svg.addEventListener('dragover', (e) => e.preventDefault());
  svg.addEventListener('drop', (e) => {
    const typ = e.dataTransfer?.getData('text/x-netzplan-typ');
    if (!typ) return;
    e.preventDefault();
    const p = inWelt(e);
    legeGeraetAn(store, typ, { x: raster(p.x - GERAET_BREITE / 2), y: raster(p.y - 20) });
  });

  // Ansicht so zoomen/verschieben, dass alle Geräte sichtbar sind (höchstens 100 %).
  const einpassen = () => {
    const r = belegteRechtecke(store.get().project);
    const breite = svg.clientWidth; const hoehe = svg.clientHeight;
    if (!r.length || !breite || !hoehe) return;
    const x0 = Math.min(...r.map((q) => q.x)) - 30; const y0 = Math.min(...r.map((q) => q.y)) - 30;
    const x1 = Math.max(...r.map((q) => q.x + q.w)) + 30; const y1 = Math.max(...r.map((q) => q.y + q.h)) + 30;
    const k = Math.max(ZOOM_MIN, Math.min(1, breite / (x1 - x0), hoehe / (y1 - y0)));
    ansicht.k = k;
    ansicht.x = (breite - (x1 - x0) * k) / 2 - x0 * k;
    ansicht.y = (hoehe - (y1 - y0) * k) / 2 - y0 * k;
    setzeAnsicht();
  };

  // Gerät oder Verbindung auswählen und in die Blattmitte holen (Zoom bleibt).
  const springeZu = ({ geraet, verbindung }) => {
    const { project } = store.get();
    const c = project.connections.find((x) => x.id === verbindung);
    const mit = zeigtBemerkung(project);
    const r = project.devices.filter((d) => (c ? d.id === c.von || d.id === c.nach : d.id === geraet)).map((d) => geraetRechteck(d, mit));
    if (!r.length) return;
    store.setAuswahl(c ? { art: 'connection', id: c.id } : { art: 'device', id: geraet });
    const mx = (Math.min(...r.map((q) => q.x)) + Math.max(...r.map((q) => q.x + q.w))) / 2;
    const my = (Math.min(...r.map((q) => q.y)) + Math.max(...r.map((q) => q.y + q.h))) / 2;
    ansicht.x = svg.clientWidth / 2 - mx * ansicht.k;
    ansicht.y = svg.clientHeight / 2 - my * ansicht.k;
    setzeAnsicht();
  };

  // Zoomleiste unten rechts: − / + um die Blattmitte, Klick auf die Prozentzahl = 100 %.
  zoomLeiste.addEventListener('click', (e) => {
    const art = e.target.closest('[data-zoom]')?.dataset.zoom;
    if (!art) return;
    if (art === 'einpassen') return void einpassen();
    const stufe = { kleiner: ansicht.k / ZOOM_SCHRITT, normal: 1, groesser: ansicht.k * ZOOM_SCHRITT }[art];
    zoomeAuf(stufe, svg.clientWidth / 2, svg.clientHeight / 2);
  });

  // Tooltip über einem Port am Pfeil: Port/Dienst, Zweck und vor allem die Bemerkung der
  // Verbindung. Nur mit Maus/Stift (Finger haben kein „darüber“); weg bei Klick oder Zug.
  const tipp = el.querySelector('.tipp');
  const versteckeTipp = () => { tipp.hidden = true; };
  svg.addEventListener('pointerover', (e) => {
    const teil = e.pointerType === 'touch' ? null : e.target.closest?.('.teil[data-connection]');
    if (!teil || verschoben) return;
    const { project } = store.get();
    const c = project.connections.find((x) => x.id === teil.dataset.connection);
    if (!c) return versteckeTipp();
    const von = project.devices.find((d) => d.id === c.von); const nach = project.devices.find((d) => d.id === c.nach);
    const dienst = von && nach ? dienstName(sicht(nach, c.nachAnschluss).ports, c.port, c.protokoll, sicht(von, c.vonAnschluss).ausgangsports) : '';
    tipp.innerHTML = `<div class="kopf-zeile">${esc(`${c.port}/${c.protokoll}`)}${dienst ? ` · ${esc(dienst)}` : ''} <span class="richtung">${esc(von?.name ?? '?')} → ${esc(nach?.name ?? '?')}</span></div>
      ${c.zweck ? `<div><span class="etikett">${T.zweck}:</span> ${esc(c.zweck)}</div>` : ''}
      <div class="bemerkung${c.bemerkung ? '' : ' leer'}"><span class="etikett">${T.bemerkung}:</span> ${c.bemerkung ? esc(c.bemerkung) : T.keineBemerkung}</div>`;
    tipp.hidden = false;
    Object.assign(tipp.style, { left: `${e.clientX + 14}px`, top: `${e.clientY + 16}px` });
  });
  svg.addEventListener('pointermove', (e) => {
    if (!tipp.hidden) Object.assign(tipp.style, { left: `${e.clientX + 14}px`, top: `${e.clientY + 16}px` });
  });
  svg.addEventListener('pointerout', (e) => { if (e.target.closest?.('.teil[data-connection]')) versteckeTipp(); });
  svg.addEventListener('pointerdown', versteckeTipp);
  svg.addEventListener('wheel', versteckeTipp, { passive: true });

  setzeAnsicht();
  store.subscribe(zeichne);
  zeichne();
  const setzeVorschau = (fn) => { vorschauFn = fn; zeichne(); };
  return { svgElement: () => svg, einpassen, springeZu, vorschau: setzeVorschau };
}
