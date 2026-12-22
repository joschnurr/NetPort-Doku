// Auswahlfelder: Die Aufklappliste zeigt immer alle vorhandenen Werte – auch wenn im Feld schon
// etwas steht (die Liste des Browsers zeigt dann nur noch Passendes).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ladeSeite } from './helfer-ui.js';

const offen = (s) => s.$$('.vorschlaege [role="option"]').map((o) => o.dataset.wert);
const zeile = (s, name) => s.$$('#tab-geraete tr[data-device]').find((tr) => tr.querySelector('[name="name"]').value === name);
const druecke = (s, el, key) => {
  const e = new s.w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  el.dispatchEvent(e);
  return e;
};
const tippe = (s, el, text) => {
  el.value = text;
  el.dispatchEvent(new s.w.Event('input', { bubbles: true }));
};
const oeffne = (s, el) => { el.focus(); s.klick(el); };

async function mitZonen() {
  const s = await ladeSeite();
  for (const typ of ['Server', 'SPS', 'Webcam']) s.klick(s.$(`[data-typ="${typ}"]`));
  s.klick(s.$('[data-reiter="geraete"]'));
  s.setze(zeile(s, 'Server').querySelector('[name="zone"]'), 'Büro');
  s.setze(zeile(s, 'SPS').querySelector('[name="zone"]'), 'Maschine');
  s.setze(zeile(s, 'Webcam').querySelector('[name="zone"]'), 'Halle Büro');
  return s;
}

test('Ausgefülltes Feld anklicken zeigt alle Werte, der eigene ist markiert', async () => {
  const s = await mitZonen();
  oeffne(s, zeile(s, 'SPS').querySelector('[name="zone"]'));
  assert.deepEqual(offen(s), ['Büro', 'Halle Büro', 'Maschine']);
  assert.equal(s.$('.vorschlaege .aktuell').dataset.wert, 'Maschine');
});

test('Beim Tippen rücken Treffer nach oben, die übrigen Werte bleiben sichtbar', async () => {
  const s = await mitZonen();
  const feld = zeile(s, 'SPS').querySelector('[name="zone"]');
  feld.focus();
  tippe(s, feld, 'hall');
  assert.deepEqual(offen(s), ['Halle Büro', 'Büro', 'Maschine']);
  tippe(s, feld, 'büro');
  assert.deepEqual(offen(s), ['Büro', 'Halle Büro', 'Maschine'], 'Anfang vor Mitte');
});

test('Anklicken übernimmt den Wert ins Projekt und schließt die Liste', async () => {
  const s = await mitZonen();
  const feld = zeile(s, 'SPS').querySelector('[name="zone"]');
  oeffne(s, feld);
  s.klick(s.$('.vorschlaege [data-wert="Büro"]'));
  assert.equal(feld.value, 'Büro');
  assert.equal(s.$('.vorschlaege'), null);
  assert.deepEqual(s.$$('#geraete-zonen option').map((o) => o.value), ['Büro', 'Halle Büro'], 'im Projekt angekommen');
});

test('Pfeiltasten und Enter wählen, Enter schickt den Dialog dabei nicht ab', async () => {
  const s = await mitZonen();
  s.klick(zeile(s, 'SPS').querySelector('[data-aktion="bearbeiten"]'));
  const feld = s.$('.dialog [name="zone"]');
  feld.focus();
  druecke(s, feld, 'ArrowDown');
  assert.deepEqual(offen(s), ['Büro', 'Halle Büro', 'Maschine']);
  druecke(s, feld, 'ArrowDown');
  const enter = druecke(s, feld, 'Enter');
  assert.equal(enter.defaultPrevented, true);
  assert.equal(feld.value, 'Büro', 'nach dem aktuellen Wert geht es oben weiter');
  assert.ok(s.$('.dialog'));
  assert.equal(druecke(s, feld, 'Enter').defaultPrevented, false, 'ohne offene Liste gehört Enter dem Dialog');
});

test('Esc schließt zuerst nur die Liste, dann den Dialog', async () => {
  const s = await mitZonen();
  s.klick(zeile(s, 'SPS').querySelector('[data-aktion="bearbeiten"]'));
  const feld = s.$('.dialog [name="zone"]');
  oeffne(s, feld);
  druecke(s, feld, 'Escape');
  assert.equal(s.$('.vorschlaege'), null);
  assert.ok(s.$('.dialog'));
  druecke(s, feld, 'Escape');
  assert.equal(s.$('.dialog'), null);
});

test('Verlassen des Feldes schließt die Liste; gesperrte Felder öffnen keine', async () => {
  const s = await mitZonen();
  const feld = zeile(s, 'SPS').querySelector('[name="zone"]');
  oeffne(s, feld);
  zeile(s, 'SPS').querySelector('[name="bemerkung"]').focus();
  assert.equal(s.$('.vorschlaege'), null);
  feld.readOnly = true;
  oeffne(s, feld);
  assert.equal(s.$('.vorschlaege'), null);
});

test('Typ: auch eingetragene Typen, die nicht in der Bibliothek stehen, werden angeboten', async () => {
  const s = await mitZonen();
  s.setze(zeile(s, 'Webcam').querySelector('[name="typ"]'), 'Sondergerät');
  oeffne(s, zeile(s, 'SPS').querySelector('[name="typ"]'));
  assert.ok(offen(s).includes('Sondergerät'));
  assert.ok(offen(s).includes('Server'));
  s.klick(zeile(s, 'SPS').querySelector('[data-aktion="bearbeiten"]'));
  oeffne(s, s.$('.dialog [name="typ"]'));
  assert.ok(offen(s).includes('Sondergerät'));
});

test('Port: Vorschlag zeigt Port und Dienst; die Liste des Browsers ist überall abgelöst', async () => {
  const s = await mitZonen();
  s.klick(s.$('[data-reiter="verbindungen"]'));
  const neu = s.$('[data-rolle="neue-verbindung"]');
  const id = (name) => zeile(s, name).dataset.device;
  s.setze(neu.querySelector('[name="von"]'), id('Server'));
  s.setze(neu.querySelector('[name="nach"]'), id('SPS'));
  const port = neu.querySelector('[name="port"]');
  tippe(s, port, '1');
  assert.ok(offen(s).includes('102'));
  assert.match(s.$('.vorschlaege [data-wert="102"]').textContent, /TCP/);
  assert.equal(s.$$('input[list]').length, 0);
  assert.ok(s.$$('input[data-liste]').every((f) => f.getAttribute('autocomplete') === 'off'));
});

test('Ein ganz neuer Wert schließt die Liste, damit sie die Felder darunter nicht verdeckt', async () => {
  const s = await mitZonen();
  const feld = zeile(s, 'SPS').querySelector('[name="zone"]');
  oeffne(s, feld);
  tippe(s, feld, 'Lager');
  assert.equal(s.$('.vorschlaege'), null);
  s.klick(feld);
  assert.deepEqual(offen(s), ['Büro', 'Halle Büro', 'Maschine'], 'Klick zeigt wieder alle');
});

test('Verwendung aus der Zeile für neue Verbindungen steht sofort in den anderen Zeilen zur Auswahl', async () => {
  const s = await mitZonen();
  const id = (name) => zeile(s, name).dataset.device;
  const [server, sps] = [id('Server'), id('SPS')];
  s.klick(s.$('[data-reiter="verbindungen"]'));
  const neu = (name) => s.$(`[data-rolle="neue-verbindung"] [name="${name}"]`);
  for (const [name, wert] of [['von', server], ['nach', sps], ['port', '2001'], ['zweck', 'Backup']]) s.setze(neu(name), wert);
  s.klick(s.$('[data-aktion="verbindung-hinzufuegen"]'));
  s.setze(neu('zweck'), 'Fernwartung');
  oeffne(s, s.$('tr[data-connection] [name="zweck"]'));
  assert.deepEqual(offen(s), ['Backup', 'Fernwartung']);
  oeffne(s, neu('zweck'));
  assert.deepEqual(offen(s), ['Backup'], 'der eigene, noch nicht gespeicherte Text ist kein Vorschlag');
});

test('Gerätedialog: neue Zone am ersten Anschluss steht beim zweiten zur Auswahl', async () => {
  const s = await mitZonen();
  s.klick(zeile(s, 'SPS').querySelector('[data-aktion="bearbeiten"]'));
  s.klick(s.$('.dialog [data-aktion="anschluss-plus"]'));
  const [erste, zweite] = s.$$('.dialog [name="zone"]');
  tippe(s, erste, 'Lager');
  oeffne(s, zweite);
  assert.ok(offen(s).includes('Lager'));
  assert.equal(offen(s).filter((w) => w === 'Büro').length, 1, 'keine Doppelten');
});
