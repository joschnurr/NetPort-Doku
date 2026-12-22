import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ladeSeite } from './helfer-ui.js';

// Mehrfachauswahl, Duplizieren und Zwischenablage in der Oberfläche (seit 0.9).
async function mitZweiGeraeten() {
  const s = await ladeSeite();
  s.klick(s.$('[data-typ="Server"]'));
  s.klick(s.$('[data-typ="SPS"]'));
  return s;
}
const geraetId = (s, name) => s.$$('li[data-device]').find((li) => li.querySelector('.name').textContent === name).dataset.device;
const geraeteNamen = (s) => s.$$('li[data-device] .name').map((n) => n.textContent);
const gewaehlt = (s) => s.$$('li[data-device].ausgewaehlt .name').map((n) => n.textContent);
const strgKlick = (s, el) => el.dispatchEvent(new s.w.MouseEvent('click', { bubbles: true, ctrlKey: true }));

function neueVerbindung(s, { von, nach, port, zweck = '' }) {
  const zeile = s.$('[data-rolle="neue-verbindung"]');
  s.setze(zeile.querySelector('[name="von"]'), von);
  s.setze(zeile.querySelector('[name="nach"]'), nach);
  s.setze(zeile.querySelector('[name="port"]'), port);
  s.setze(zeile.querySelector('[name="zweck"]'), zweck);
  s.klick(zeile.querySelector('[data-aktion="verbindung-hinzufuegen"]'));
}

// Zwischenablage-Attrappe: was die Seite bei „copy“ ablegt, liefert sie bei „paste“ wieder.
function ablage(s, inhalt = new Map()) {
  const daten = { setData: (t, v) => inhalt.set(t, v), getData: (t) => inhalt.get(t) ?? '' };
  const feuer = (typ, ziel = s.w.document.body) => {
    const e = new s.w.Event(typ, { bubbles: true, cancelable: true });
    Object.defineProperty(e, 'clipboardData', { value: daten });
    ziel.dispatchEvent(e);
    return e;
  };
  return { inhalt, kopieren: (ziel) => feuer('copy', ziel), einfuegen: (ziel) => feuer('paste', ziel) };
}

test('Mehrfachauswahl: Strg+Klick, Strg+A, Strg+D dupliziert mit Verbindung, Entf löscht alle, Strg+Z holt sie zurück', async () => {
  const s = await mitZweiGeraeten();
  neueVerbindung(s, { von: geraetId(s, 'Server'), nach: geraetId(s, 'SPS'), port: '102' });
  s.klick(s.$(`li[data-device="${geraetId(s, 'Server')}"]`));
  strgKlick(s, s.$(`li[data-device="${geraetId(s, 'SPS')}"]`));
  assert.deepEqual(gewaehlt(s), ['Server', 'SPS']);
  assert.equal(s.$$('#blatt .geraet.ausgewaehlt').length, 2);
  strgKlick(s, s.$(`li[data-device="${geraetId(s, 'Server')}"]`));
  assert.deepEqual(gewaehlt(s), ['SPS']);
  s.taste('d', { ctrlKey: true });
  assert.deepEqual(geraeteNamen(s), ['Server', 'SPS', 'SPS 2']);
  assert.deepEqual(gewaehlt(s), ['SPS 2']);
  assert.equal(s.$$('tr[data-connection]').length, 2, 'Verbindung Server → SPS 2 mit dupliziert');
  assert.match(s.$('#meldung').textContent, /1 Gerät und 1 Verbindung eingefügt/);
  s.taste('a', { ctrlKey: true });
  assert.deepEqual(gewaehlt(s), ['Server', 'SPS', 'SPS 2']);
  s.taste('Delete');
  assert.deepEqual(geraeteNamen(s), []);
  s.taste('z', { ctrlKey: true });
  assert.deepEqual(geraeteNamen(s), ['Server', 'SPS', 'SPS 2']);
});

test('⧉ am Eintrag: gehört er zur Auswahl, wird die ganze Auswahl dupliziert, sonst nur er', async () => {
  const s = await mitZweiGeraeten();
  s.klick(s.$('[data-typ="Router"]'));
  s.klick(s.$(`li[data-device="${geraetId(s, 'Server')}"]`));
  strgKlick(s, s.$(`li[data-device="${geraetId(s, 'SPS')}"]`));
  s.klick(s.$(`li[data-device="${geraetId(s, 'SPS')}"] [data-aktion="duplizieren"]`));
  assert.deepEqual(geraeteNamen(s), ['Server', 'SPS', 'Router', 'Server 2', 'SPS 2']);
  s.klick(s.$(`li[data-device="${geraetId(s, 'Router')}"] [data-aktion="duplizieren"]`));
  assert.deepEqual(geraeteNamen(s).slice(5), ['Router 2']);
});

test('Umschalt+Ziehen auf dem Blatt wählt die Geräte im Rahmen; Ziehen eines gewählten verschiebt alle', async () => {
  const s = await mitZweiGeraeten();
  s.klick(s.$('[data-typ="Router"]'));
  const lage = () => s.$$('#blatt .geraet > rect').map((r) => [Number(r.getAttribute('x')), Number(r.getAttribute('y'))]);
  const [a, b, c] = lage();
  const zieh = (el, von, nach, opts = {}) => {
    for (const [typ, [x, y], ziel] of [['pointerdown', von, el], ['pointermove', nach, s.w.document], ['pointerup', nach, s.w.document]]) {
      ziel.dispatchEvent(new s.w.PointerEvent(typ, { bubbles: true, button: 0, clientX: x, clientY: y, pointerId: 1, ...opts }));
    }
  };
  zieh(s.$('#blatt svg'), [a[0] - 5, a[1] - 5], [b[0] + 20, b[1] + 20], { shiftKey: true });
  assert.deepEqual(gewaehlt(s), ['Server', 'SPS']);
  zieh(s.$$('#blatt .geraet > rect')[1], [b[0] + 5, b[1] + 5], [b[0] + 45, b[1] + 105]);
  assert.deepEqual(lage(), [[a[0] + 40, a[1] + 100], [b[0] + 40, b[1] + 100], c]);
  assert.deepEqual(gewaehlt(s), ['Server', 'SPS'], 'Auswahl bleibt');
  s.taste('z', { ctrlKey: true });
  assert.deepEqual(lage(), [a, b, c], 'ein Rückgängig-Schritt');
});

test('Strg+C / Strg+V: Geräte mit Verbindung in eine zweite Seite (anderes Fenster) einfügen; Eingabefelder und fremder Text bleiben unberührt', async () => {
  const s = await mitZweiGeraeten();
  neueVerbindung(s, { von: geraetId(s, 'Server'), nach: geraetId(s, 'SPS'), port: '102', zweck: 'Wartung' });
  const zw = ablage(s);
  s.klick(s.$('tr[data-connection]'));
  assert.equal(zw.kopieren().defaultPrevented, false, 'ohne Geräteauswahl nichts kopieren');
  s.taste('a', { ctrlKey: true });
  assert.equal(zw.kopieren(s.$('[data-meta="name"]')).defaultPrevented, false, 'im Eingabefeld normales Kopieren');
  assert.equal(zw.kopieren().defaultPrevented, true);
  assert.match(s.$('#meldung').textContent, /2 Geräte kopiert/);
  assert.match(zw.inhalt.get('text/plain'), /^Name\tTyp\tHostname\tAnschluss/);
  assert.match(zw.inhalt.get('text/html'), /^<table data-netport-doku="\{&quot;kennung/);

  const t = await ladeSeite();
  t.klick(t.$('[data-typ="Router"]'));
  const html = `<html><body><!--StartFragment-->${zw.inhalt.get('text/html')}<!--EndFragment--></body></html>`;
  assert.equal(ablage(t, new Map([['text/html', html]])).einfuegen().defaultPrevented, true, 'auch nur aus dem HTML-Teil');
  assert.deepEqual(geraeteNamen(t), ['Router', 'Server', 'SPS']);
  assert.deepEqual(gewaehlt(t), ['Server', 'SPS']);
  assert.equal(t.$$('tr[data-connection]').length, 1);
  assert.ok(t.$$('.legende input').some((i) => i.dataset.zweck === 'Wartung'));
  ablage(t, zw.inhalt).einfuegen();
  assert.deepEqual(geraeteNamen(t), ['Router', 'Server', 'SPS', 'Server 2', 'SPS 2']);
  t.taste('z', { ctrlKey: true });
  assert.deepEqual(geraeteNamen(t), ['Router', 'Server', 'SPS']);
  assert.equal(ablage(t, new Map([['text/plain', 'irgendwas']])).einfuegen().defaultPrevented, false, 'fremder Text: nicht abgefangen');
  assert.equal(ablage(t, zw.inhalt).einfuegen(t.$('[data-meta="kunde"]')).defaultPrevented, false, 'im Eingabefeld normales Einfügen');
});
