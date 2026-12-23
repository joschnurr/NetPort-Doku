import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ladeSeite } from './helfer-ui.js';
import { serializeProject } from '../src/core/io.js';
import { createProject, addDevice } from '../src/core/model.js';
import { halle } from './helfer-netze.js';

async function mitAnlage(p, { sprache } = {}) {
  const s = await ladeSeite({ sprache, vorher: (w) => {
    w.confirm = () => true;
    if (p) w.localStorage.setItem('netzplan.notfall', serializeProject(p));
  } });
  s.klick(s.$('[data-reiter="netze"]'));
  s.zeile = (name) => s.$$('#tab-netze tr[data-netz]').find((tr) => tr.querySelector('[name="name"]').value === name);
  s.dialog = (name) => { s.klick(s.$$('#tab-geraete tr[data-device]').find((tr) => tr.querySelector('[name="name"]').value === name).querySelector('[data-aktion="bearbeiten"]')); return s.$('.dialog'); };
  return s;
}
test('Reiter „Netze“: anlegen, ändern, Fehler, löschen, Strg+Z; ohne Netze keine Spalte und kein Feld', async () => {
  const s = await mitAnlage();
  s.klick(s.$('[data-typ="SPS"]'));
  assert.ok(s.$('.netze-leer')); assert.equal(s.$('#tab-geraete [name="netz"]'), null);
  assert.equal(s.dialog('SPS').querySelector('[name="netz"]'), null); s.klick(s.$('.dialog [data-aktion="abbrechen"]'));
  const neu = (name, bereich) => { const z = s.$('[data-rolle="neues-netz"]'); z.querySelector('[name="name"]').value = name; z.querySelector('[name="bereich"]').value = bereich; s.klick(s.$('[data-aktion="netz-hinzufuegen"]')); };
  neu('Prod', 'abc'); assert.match(s.$('#meldung').textContent, /Bereich/); assert.equal(s.$$('tr[data-netz]').length, 0);
  neu('Prod', '10.10.20.7/24'); neu('Maschine 1', '192.168.0.0/24');
  assert.equal(s.zeile('Prod').querySelector('[name="bereich"]').value, '10.10.20.0/24');
  s.setze(s.zeile('Prod').querySelector('[name="gateway"]'), '1.1.1.1');
  assert.equal(s.zeile('Prod').querySelector('[name="gateway"]').value, '', 'falsches Gateway wird zurückgesetzt');
  s.setze(s.zeile('Prod').querySelector('[name="gateway"]'), '10.10.20.1');
  // Zuordnen in der Geräteliste: Maske und Gateway kommen mit.
  s.setze(s.$('#tab-geraete tr[data-device] [name="netz"]'), s.zeile('Prod').dataset.netz);
  const g = s.$('#tab-geraete tr[data-device]');
  assert.deepEqual([g.querySelector('[name="maske"]').value, g.querySelector('[name="gateway"]').value, g.querySelector('[name="maske"]').readOnly], ['255.255.255.0 /24', '10.10.20.1', true]);
  assert.equal(s.zeile('Prod').querySelector('.anzahl').textContent, '1');
  s.klick(s.zeile('Prod').querySelector('[data-aktion="netz-loeschen"]'));
  assert.equal(s.$$('tr[data-netz]').length, 1);
  assert.equal(s.$('#tab-geraete [name="gateway"]').value, '10.10.20.1');
  s.taste('z', { ctrlKey: true });
  assert.ok(s.zeile('Prod'));
});

test('Gerätedialog: Netz wählen setzt Maske, Zone und Gateway', async () => {
  const s = await mitAnlage(halle().p);
  const d = s.dialog('SPS 1');
  const [x1, x2] = d.querySelectorAll('fieldset.anschluss');
  const f = (b, k) => b.querySelector(`[name="${k}"]`);
  assert.equal(f(x2, 'zone').readOnly, true);
  s.setze(f(x1, 'netz'), s.zeile('Server').dataset.netz);
  assert.deepEqual([f(x1, 'gateway').value, f(x1, 'zone').value], ['10.10.10.1', 'Server']);
  s.klick(d.querySelector('[data-aktion="ok"]'));
  assert.equal(s.$('.dialog'), null);
  assert.equal(s.zeile('Server').querySelector('.anzahl').textContent, '2');
  // Neuer Anschluss im Dialog bietet die Netze auch an.
  s.klick(s.dialog('SPS 2').querySelector('[data-aktion="anschluss-plus"]'));
  assert.equal(s.$$('.dialog [name="netz"]').length, 3);
});

test('Vorschläge aus vorhandenen Adressen: je Bereich und Zone ein Netz', async () => {
  let p = createProject();
  for (const [name, ip, zone] of [['Server', '10.0.0.5', 'Prod'], ['M1', '192.168.0.1', 'Zelle 1'], ['M2', '192.168.0.1', 'Zelle 2']]) p = addDevice(p, { name, ip, zone, maske: 24 }).project;
  const s = await mitAnlage(p);
  s.klick(s.$('[data-aktion="netze-vorschlagen"]'));
  const z = s.$$('tr[data-vorschlag]');
  assert.deepEqual(z.map((tr) => tr.querySelector('[name="name"]').value), ['Prod', 'Zelle 1', 'Zelle 2']);
  s.klick(s.$('.dialog [data-aktion="ok"]'));
  assert.equal(s.$('.dialog'), null);
  assert.equal(s.$$('tr[data-netz]').length, 3);
  s.taste('z', { ctrlKey: true }); assert.equal(s.$$('tr[data-netz]').length, 0, 'ein Schritt');
  s.taste('y', { ctrlKey: true });
  s.klick(s.$('[data-aktion="netze-vorschlagen"]')); assert.equal(s.$('.dialog'), null); assert.match(s.$('#meldung').textContent, /Keine Vorschläge/);
});

test('Ohne NAT: kein Haken „Lokal“, kein „Hinter“, keine IP außen, kein Menüpunkt', async () => {
  const s = await mitAnlage(halle().p);
  s.klick(s.$('[data-aktion="export"]'));
  assert.equal(s.$('[data-menue="nat-csv"]'), null);
  s.dialog('SPS 1');
  assert.equal(s.$$('[name="lokal"], [name="hinter"], [name="ipAussen"], .nat-tabelle').length, 0);
});

test('Englisch: Reiter, Dialoge und Menü ohne deutsche Texte', async () => {
  const s = await mitAnlage(halle().p, { sprache: 'en-US' });
  const DEUTSCH = /[äöüß]|\b(und|nicht|der|die|das|mit|Netz|Netze|Anschluss|Bereich|Lokal|Hinter)\b/;
  const texte = (el) => [el.textContent, ...[...el.querySelectorAll('[title],[placeholder],[aria-label]')].map((e) => `${e.title} ${e.getAttribute('placeholder') ?? ''} ${e.getAttribute('aria-label') ?? ''}`)].join(' ');
  assert.doesNotMatch(texte(s.$('#tab-netze')), DEUTSCH);
  assert.doesNotMatch(texte(s.dialog('SPS 1')), DEUTSCH);
});
