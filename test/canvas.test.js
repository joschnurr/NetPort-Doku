import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ladeSeite } from './helfer-ui.js';

// Maus auf dem Blatt: getBoundingClientRect liefert in jsdom 0/0, Zoom 1 → Bildschirm = Welt.
// Das Blatt hört auf Pointer-Events (Maus, Finger, Stift); 'mousedown' usw. werden umgesetzt.
const ZEIGER = { mousedown: 'pointerdown', mousemove: 'pointermove', mouseup: 'pointerup' };
function maus(s, el, typ, x, y, { pointerId = 1, pointerType = 'mouse' } = {}) {
  el.dispatchEvent(new s.w.PointerEvent(ZEIGER[typ] ?? typ, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId, pointerType }));
}
const finger = (s, el, typ, x, y, pointerId = 1) => maus(s, el, typ, x, y, { pointerId, pointerType: 'touch' });
function zieh(s, el, [x1, y1], [x2, y2]) {
  maus(s, el, 'mousedown', x1, y1);
  maus(s, s.w.document, 'mousemove', (x1 + x2) / 2, (y1 + y2) / 2);
  maus(s, s.w.document, 'mousemove', x2, y2);
  maus(s, s.w.document, 'mouseup', x2, y2);
}
const geraet = (s, name) => s.$$('#blatt g[data-device]').find((g) => g.querySelector('.name').textContent === name);
const rechteck = (g) => ({ x: Number(g.querySelector('rect').getAttribute('x')), y: Number(g.querySelector('rect').getAttribute('y')) });

async function zweiGeraete() {
  const s = await ladeSeite();
  s.klick(s.$('[data-typ="Server"]'));
  s.klick(s.$('[data-typ="SPS"]'));
  return s;
}

test('Geräte erscheinen als Kästen mit Name und Eingangsports', async () => {
  const s = await zweiGeraete();
  assert.equal(s.$$('#blatt g[data-device]').length, 2);
  assert.match(geraet(s, 'SPS').textContent, /102/);
  assert.ok(geraet(s, 'Server').querySelector('[data-anschluss]'));
});

test('Gerät ziehen verschiebt es, ein Strg+Z setzt den ganzen Zug zurück', async () => {
  const s = await zweiGeraete();
  const vorher = rechteck(geraet(s, 'Server'));
  zieh(s, geraet(s, 'Server').querySelector('rect'), [vorher.x + 20, vorher.y + 10], [vorher.x + 120, vorher.y + 210]);
  assert.deepEqual(rechteck(geraet(s, 'Server')), { x: vorher.x + 100, y: vorher.y + 200 });
  s.taste('z', { ctrlKey: true });
  assert.deepEqual(rechteck(geraet(s, 'Server')), vorher);
});

test('Vom Anschluss auf ein Gerät ziehen → Dialog, zwei Ports → zwei Verbindungen', async () => {
  const s = await zweiGeraete();
  const ziel = rechteck(geraet(s, 'SPS'));
  const anschluss = geraet(s, 'Server').querySelector('[data-anschluss]');
  zieh(s, anschluss, [Number(anschluss.getAttribute('cx')), Number(anschluss.getAttribute('cy'))], [ziel.x + 30, ziel.y + 15]);
  const dlg = s.$('.dialog');
  assert.ok(dlg, 'Dialog offen');
  s.klick(dlg.querySelector('input[type="checkbox"][value="102"]'));
  s.setze(dlg.querySelector('[name="freierPort"]'), '2001');
  s.setze(dlg.querySelector('[name="zweck"]'), 'Produktion');
  s.klick(dlg.querySelector('[data-aktion="ok"]'));
  assert.equal(s.$('.dialog'), null);
  assert.equal(s.$$('tr[data-connection]').length, 2);
  assert.equal(s.$('#blatt [data-gruppe] .label').textContent, '102, 2001/TCP');
});

test('Verbindungsdialog meldet Duplikate einzeln und legt den Rest an', async () => {
  const s = await zweiGeraete();
  const verbinde = (ports, frei = '') => {
    const ziel = rechteck(geraet(s, 'SPS'));
    const a = geraet(s, 'Server').querySelector('[data-anschluss]');
    zieh(s, a, [Number(a.getAttribute('cx')), Number(a.getAttribute('cy'))], [ziel.x + 30, ziel.y + 15]);
    const dlg = s.$('.dialog');
    for (const p of ports) s.klick(dlg.querySelector(`input[type="checkbox"][value="${p}"]`));
    s.setze(dlg.querySelector('[name="freierPort"]'), frei);
    s.klick(dlg.querySelector('[data-aktion="ok"]'));
  };
  verbinde(['102']);
  verbinde(['102'], '443');
  assert.match(s.$('#meldung').textContent, /gibt es schon/);
  assert.equal(s.$$('tr[data-connection]').length, 2);
});

test('Ohne gewählten Port bleibt der Verbindungsdialog offen', async () => {
  const s = await zweiGeraete();
  const ziel = rechteck(geraet(s, 'SPS'));
  const a = geraet(s, 'Server').querySelector('[data-anschluss]');
  zieh(s, a, [Number(a.getAttribute('cx')), Number(a.getAttribute('cy'))], [ziel.x + 30, ziel.y + 15]);
  s.klick(s.$('.dialog [data-aktion="ok"]'));
  assert.ok(s.$('.dialog'));
  assert.notEqual(s.$('.dialog .fehler').textContent, '');
});

test('Pool-Typ aufs Blatt fallen lassen legt das Gerät an der Stelle an', async () => {
  const s = await ladeSeite();
  const svg = s.$('#blatt svg');
  const drop = new s.w.Event('drop', { bubbles: true, cancelable: true });
  Object.assign(drop, { clientX: 400, clientY: 300 });
  Object.defineProperty(drop, 'dataTransfer', { value: { getData: (t) => (t === 'text/x-netzplan-typ' ? 'Webcam' : '') } });
  svg.dispatchEvent(drop);
  const g = geraet(s, 'Webcam');
  assert.ok(g);
  const r = rechteck(g);
  assert.ok(r.x < 400 && r.x > 250 && r.y < 300 && r.y > 250, JSON.stringify(r));
});

test('Klick auf Gerät wählt es aus – auch in der Geräteliste; Klick auf Pfeil wählt Tabellenzeile', async () => {
  const s = await zweiGeraete();
  const id = geraet(s, 'SPS').dataset.device;
  maus(s, geraet(s, 'SPS').querySelector('rect'), 'mousedown', 1, 1);
  maus(s, s.w.document, 'mouseup', 1, 1);
  assert.ok(geraet(s, 'SPS').classList.contains('ausgewaehlt'));
  assert.ok(s.$(`li[data-device="${id}"]`).classList.contains('ausgewaehlt'));

  const zeile = s.$('[data-rolle="neue-verbindung"]');
  s.setze(zeile.querySelector('[name="von"]'), geraet(s, 'Server').dataset.device);
  s.setze(zeile.querySelector('[name="nach"]'), id);
  s.setze(zeile.querySelector('[name="port"]'), '102');
  s.klick(zeile.querySelector('[data-aktion="verbindung-hinzufuegen"]'));
  s.klick(s.$('#blatt [data-gruppe] .treffer'));
  assert.ok(s.$('tr[data-connection]').classList.contains('ausgewaehlt'));
  assert.ok(s.$('#blatt [data-gruppe]').classList.contains('ausgewaehlt'));
});

test('Mehrere Ports an einem Pfeil: Klick auf eine Portnummer wählt genau diese Verbindung', async () => {
  const s = await zweiGeraete();
  for (const port of ['102', '2001']) {
    const zeile = s.$('[data-rolle="neue-verbindung"]'); // wird nach jedem Hinzufügen neu gebaut
    s.setze(zeile.querySelector('[name="von"]'), geraet(s, 'Server').dataset.device);
    s.setze(zeile.querySelector('[name="nach"]'), geraet(s, 'SPS').dataset.device);
    s.setze(zeile.querySelector('[name="port"]'), port);
    s.klick(zeile.querySelector('[data-aktion="verbindung-hinzufuegen"]'));
  }
  assert.equal(s.$$('#blatt [data-gruppe]').length, 1, 'ein Pfeil für beide');
  const teil = (text) => s.$$('#blatt [data-gruppe] [data-connection]').find((t) => t.textContent === text);
  const zeileMitPort = (port) => s.$$('tr[data-connection]').find((tr) => tr.querySelector('[name="port"]').value === port);

  s.klick(teil('2001'));
  assert.ok(zeileMitPort('2001').classList.contains('ausgewaehlt'));
  assert.ok(!zeileMitPort('102').classList.contains('ausgewaehlt'));
  assert.ok(teil('2001').classList.contains('ausgewaehlt'), 'gewählter Port hervorgehoben');

  s.klick(s.$('#blatt [data-gruppe] .treffer')); // Linie: Auswahl innerhalb des Pfeils bleibt
  assert.ok(zeileMitPort('2001').classList.contains('ausgewaehlt'));

  teil('2001').dispatchEvent(new s.w.MouseEvent('dblclick', { bubbles: true }));
  assert.equal(s.$('.dialog [name="port"]').value, '2001');
});

test('Gerät mit Verbindung löschen nimmt Pfeil und Zeile mit, Strg+Z holt beides zurück', async () => {
  const s = await zweiGeraete();
  const zeile = s.$('[data-rolle="neue-verbindung"]');
  s.setze(zeile.querySelector('[name="von"]'), geraet(s, 'Server').dataset.device);
  s.setze(zeile.querySelector('[name="nach"]'), geraet(s, 'SPS').dataset.device);
  s.setze(zeile.querySelector('[name="port"]'), '102');
  s.klick(zeile.querySelector('[data-aktion="verbindung-hinzufuegen"]'));
  maus(s, geraet(s, 'SPS').querySelector('rect'), 'mousedown', 1, 1);
  maus(s, s.w.document, 'mouseup', 1, 1);
  s.taste('Delete');
  assert.equal(s.$$('#blatt [data-gruppe]').length, 0);
  assert.equal(s.$$('tr[data-connection]').length, 0);
  s.taste('z', { ctrlKey: true });
  assert.equal(s.$$('#blatt [data-gruppe]').length, 1);
  assert.equal(s.$$('tr[data-connection]').length, 1);
});

test('Touch: Gerät mit einem Finger ziehen verschiebt es', async () => {
  const s = await zweiGeraete();
  const vorher = rechteck(geraet(s, 'Server'));
  const rect = geraet(s, 'Server').querySelector('rect');
  finger(s, rect, 'pointerdown', vorher.x + 20, vorher.y + 10);
  finger(s, s.w.document, 'pointermove', vorher.x + 70, vorher.y + 60);
  finger(s, s.w.document, 'pointermove', vorher.x + 120, vorher.y + 110);
  finger(s, s.w.document, 'pointerup', vorher.x + 120, vorher.y + 110);
  assert.deepEqual(rechteck(geraet(s, 'Server')), { x: vorher.x + 100, y: vorher.y + 100 });
});

test('Touch: zwei Finger auseinander zoomen das Blatt, ein Gerätezug bricht dabei ab', async () => {
  const s = await zweiGeraete();
  const svg = s.$('#blatt svg');
  const vorher = rechteck(geraet(s, 'Server'));
  finger(s, geraet(s, 'Server').querySelector('rect'), 'pointerdown', vorher.x + 20, vorher.y + 10, 1);
  finger(s, svg, 'pointerdown', vorher.x + 120, vorher.y + 10, 2); // zweiter Finger: jetzt Zoom
  finger(s, s.w.document, 'pointermove', vorher.x - 30, vorher.y + 10, 1);
  finger(s, s.w.document, 'pointermove', vorher.x + 170, vorher.y + 10, 2); // Abstand 100 → 200
  finger(s, s.w.document, 'pointerup', vorher.x - 30, vorher.y + 10, 1);
  finger(s, s.w.document, 'pointerup', vorher.x + 170, vorher.y + 10, 2);
  assert.match(s.$('#blatt g.welt').getAttribute('transform'), /scale\(2\)/);
  assert.deepEqual(rechteck(geraet(s, 'Server')), vorher, 'Gerät nicht verschoben');
});

test('Touch: Doppeltipp auf ein Gerät öffnet den Gerätedialog', async () => {
  const s = await zweiGeraete();
  const tippe = () => {
    const rect = geraet(s, 'SPS').querySelector('rect'); // wird nach jedem Tipp neu gezeichnet
    finger(s, rect, 'pointerdown', 5, 5);
    finger(s, rect, 'pointerup', 5, 5);
  };
  tippe();
  assert.equal(s.$('.dialog'), null, 'ein Tipp wählt nur aus');
  tippe();
  assert.ok(s.$('.dialog'), 'zweiter Tipp öffnet den Dialog');
  assert.equal(s.$('.dialog [name="name"]').value, 'SPS');
});

test('Mausrad zoomt das Blatt', async () => {
  const s = await ladeSeite();
  const svg = s.$('#blatt svg');
  svg.dispatchEvent(new s.w.WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -100, clientX: 0, clientY: 0 }));
  assert.match(s.$('#blatt g.welt').getAttribute('transform'), /scale\((?!1\))/);
});

test('Klick aufs Blatt nimmt den Fokus aus Tabellenfeldern – Entf löscht dann das Gerät, nicht Text', async () => {
  const s = await zweiGeraete();
  const feld = s.$('[data-rolle="neue-verbindung"] [name="zweck"]');
  feld.focus();
  maus(s, geraet(s, 'SPS').querySelector('rect'), 'mousedown', 1, 1);
  maus(s, s.w.document, 'mouseup', 1, 1);
  assert.notEqual(s.w.document.activeElement, feld);
  s.taste('Delete');
  assert.equal(s.$$('li[data-device]').length, 1);
});

test('Zoomleiste: −/+ um die Blattmitte, Prozentzahl läuft mit, Klick darauf setzt auf 100 %', async () => {
  const s = await ladeSeite();
  const svg = s.$('#blatt svg');
  Object.defineProperty(svg, 'clientWidth', { value: 800 });
  Object.defineProperty(svg, 'clientHeight', { value: 400 });
  const knopf = (art) => s.$(`.zoom [data-zoom="${art}"]`);
  const lage = () => s.$('.welt').getAttribute('transform').match(/-?[\d.]+/g).map(Number);
  assert.equal(knopf('normal').textContent, '100 %');
  s.klick(knopf('groesser'));
  assert.deepEqual(lage(), [-100, -50, 1.25]); // Mitte (400, 200) bleibt stehen
  assert.equal(knopf('normal').textContent, '125 %');
  s.klick(knopf('normal'));
  assert.deepEqual(lage(), [0, 0, 1]);
  for (let i = 0; i < 12; i += 1) s.klick(knopf('kleiner'));
  assert.equal(knopf('normal').textContent, '20 %');
  assert.equal(knopf('kleiner').disabled, true);
  svg.dispatchEvent(new s.w.WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -100 }));
  assert.equal(knopf('normal').textContent, '22 %');
  assert.equal(knopf('kleiner').disabled, false);
});

test('Doppelklick mit der Maus auf ein Gerät öffnet den Dialog, auch ohne dblclick vom Browser; Ziehen und zwei ferne Klicks nicht', async () => {
  const { ladeSeite } = await import('./helfer-ui.js');
  const s = await ladeSeite();
  s.klick(s.$('[data-typ="Server"]'));
  const zeig = (typ, x, y) => s.$('.geraet rect').dispatchEvent(new s.w.PointerEvent(typ, { bubbles: true, cancelable: true, button: 0, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse' }));
  const klick = (x, y) => { zeig('pointerdown', x, y); zeig('pointerup', x, y); };
  klick(50, 50); assert.equal(s.$('.dialog'), null);
  klick(90, 50); assert.equal(s.$('.dialog'), null, 'zwei Klicks an verschiedenen Stellen');
  zeig('pointerdown', 90, 50); zeig('pointerup', 120, 50); klick(120, 50); assert.equal(s.$('.dialog'), null, 'Ziehen zählt nicht als erster Klick');
  klick(120, 50); assert.equal(s.$$('.dialog').length, 1);
  assert.ok(s.$('.dialog [name="hostname"]'));
});
