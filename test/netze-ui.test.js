import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ladeSeite } from './helfer-ui.js';
import { serializeProject } from '../src/core/io.js';
import { createProject, addDevice } from '../src/core/model.js';
import { halle } from './helfer-netze.js';

async function mitAnlage(p, { sprache } = {}) {
  const downloads = [];
  const s = await ladeSeite({ sprache, vorher: (w) => {
    const blobs = new Map();
    w.confirm = () => true; w.print = () => {};
    w.URL.createObjectURL = (b) => { const u = `blob:test/${blobs.size}`; blobs.set(u, b); return u; }; w.URL.revokeObjectURL = () => {};
    w.HTMLAnchorElement.prototype.click = function () { downloads.push({ name: this.download, blob: blobs.get(this.href) }); };
    if (p) w.localStorage.setItem('netzplan.notfall', serializeProject(p));
  } });
  s.downloads = downloads;
  s.klick(s.$('[data-reiter="netze"]'));
  s.zeile = (name) => s.$$('#tab-netze tr[data-netz]').find((tr) => tr.querySelector('[name="name"]').value === name);
  s.nat = (g) => s.$$('.nat-tabelle tbody tr').find((tr) => tr.querySelector('.nat-geraet').textContent === g);
  s.dialog = (name) => { s.klick(s.$$('#tab-geraete tr[data-device]').find((tr) => tr.querySelector('[name="name"]').value === name).querySelector('[data-aktion="bearbeiten"]')); return s.$('.dialog'); };
  s.haken = (el, an) => { el.checked = an; el.dispatchEvent(new s.w.Event('change', { bubbles: true })); };
  return s;
}
const lies = (w, blob) => new Promise((r) => { const f = new w.FileReader(); f.onload = () => r(f.result); f.readAsText(blob); });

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
  const m = s.zeile('Maschine 1');
  assert.ok(m.querySelector('[name="hinter"]').disabled);
  s.haken(m.querySelector('[name="lokal"]'), true);
  assert.deepEqual([...m.querySelectorAll('[name="hinter"] option')].map((o) => o.textContent), ['– kein Netz –', 'Prod']);
  s.setze(m.querySelector('[name="hinter"]'), s.zeile('Prod').dataset.netz);
  // Zuordnen in der Geräteliste: Maske und Gateway kommen mit.
  s.setze(s.$('#tab-geraete tr[data-device] [name="netz"]'), s.zeile('Prod').dataset.netz);
  const g = s.$('#tab-geraete tr[data-device]');
  assert.deepEqual([g.querySelector('[name="maske"]').value, g.querySelector('[name="gateway"]').value, g.querySelector('[name="maske"]').readOnly], ['255.255.255.0 /24', '10.10.20.1', true]);
  assert.equal(s.zeile('Prod').querySelector('.anzahl').textContent, '1');
  s.klick(s.zeile('Prod').querySelector('[data-aktion="netz-loeschen"]'));
  assert.equal(s.$$('tr[data-netz]').length, 1);
  assert.equal(s.$('#tab-geraete [name="gateway"]').value, '10.10.20.1');
  s.taste('z', { ctrlKey: true });
  assert.equal(s.zeile('Maschine 1').querySelector('[name="hinter"]').value, s.zeile('Prod').dataset.netz);
});

test('NAT-Adressen: IP außen eintragen, auf dem Blatt und in der NAT-Liste', async () => {
  const s = await mitAnlage(halle({ mitAussen: false }).p);
  assert.equal(s.$$('.nat-tabelle tbody tr').length, 6);
  s.klick(s.$('[data-aktion="export"]')); s.klick(s.$('[data-menue="nat-csv"]'));
  assert.equal(s.downloads.length, 0); assert.match(s.$('#meldung').textContent, /IP außen/);
  s.setze(s.nat('SPS 1').querySelector('input'), 'xyz');
  assert.equal(s.nat('SPS 1').querySelector('input').value, '');
  s.setze(s.nat('SPS 1').querySelector('input'), '10.10.20.150');
  assert.match(s.$('#blatt').textContent, /außen 10\.10\.20\.150/);
  s.klick(s.$('[data-aktion="export"]')); s.klick(s.$('[data-menue="nat-csv"]'));
  assert.equal(s.downloads[0].name, 'Halle-NAT-Liste.csv');
  assert.match(await lies(s.w, s.downloads[0].blob), /Maschine 1;SPS 1;X2;10\.10\.20\.150;192\.168\.0\.1;Prod;20/);
});

test('Gerätedialog: Netz wählen setzt Maske, Zone und Gateway; „IP außen“ nur bei lokalem Netz hinter NAT', async () => {
  const s = await mitAnlage(halle().p);
  const d = s.dialog('SPS 1');
  const [x1, x2] = d.querySelectorAll('fieldset.anschluss');
  const f = (b, k) => b.querySelector(`[name="${k}"]`);
  assert.equal(x1.querySelector('.aussen').hidden, true);
  assert.deepEqual([x2.querySelector('.aussen').hidden, x2.querySelector('.aussen span').textContent, f(x2, 'ipAussen').value, f(x2, 'zone').readOnly], [false, 'IP außen (NAT, Prod)', '10.10.20.150', true]);
  s.setze(f(x1, 'netz'), s.zeile('Server').dataset.netz);
  assert.deepEqual([f(x1, 'gateway').value, f(x1, 'zone').value], ['10.10.10.1', 'Server']);
  f(x2, 'ipAussen').value = 'abc'; s.klick(d.querySelector('[data-aktion="ok"]'));
  assert.match(d.querySelector('.fehler').textContent, /X2: /);
  f(x2, 'ipAussen').value = '10.10.20.151'; s.klick(d.querySelector('[data-aktion="ok"]'));
  assert.equal(s.$('.dialog'), null);
  assert.equal(s.nat('SPS 1').querySelector('input').value, '10.10.20.151');
  // Neuer Anschluss im Dialog bietet die Netze auch an.
  s.klick(s.dialog('SPS 2').querySelector('[data-aktion="anschluss-plus"]'));
  assert.equal(s.$$('.dialog [name="netz"]').length, 3); assert.equal(s.$$('.dialog .aussen')[2].hidden, true);
});

test('Vorschläge aus vorhandenen Adressen: lokale Maschinennetze hinter einem neuen Netz', async () => {
  let p = createProject();
  for (const [name, ip, zone] of [['Server', '10.0.0.5', 'Prod'], ['M1', '192.168.0.1', 'Zelle 1'], ['M2', '192.168.0.1', 'Zelle 2']]) p = addDevice(p, { name, ip, zone, maske: 24 }).project;
  const s = await mitAnlage(p);
  s.klick(s.$('[data-aktion="netze-vorschlagen"]'));
  const z = s.$$('tr[data-vorschlag]');
  assert.deepEqual(z.map((tr) => [tr.querySelector('[name="name"]').value, tr.querySelector('[name="lokal"]').checked]), [['Prod', false], ['Zelle 1', true], ['Zelle 2', true]]);
  s.setze(z[1].querySelector('[name="hinter"]'), 'Prod');
  s.setze(z[2].querySelector('[name="hinter"]'), 'Prod');
  s.klick(s.$('.dialog [data-aktion="ok"]'));
  assert.equal(s.$('.dialog'), null);
  assert.equal(s.$$('tr[data-netz]').length, 3); assert.equal(s.$$('.nat-tabelle tbody tr').length, 2);
  s.taste('z', { ctrlKey: true }); assert.equal(s.$$('tr[data-netz]').length, 0, 'ein Schritt');
  s.taste('y', { ctrlKey: true });
  s.klick(s.$('[data-aktion="netze-vorschlagen"]')); assert.equal(s.$('.dialog'), null); assert.match(s.$('#meldung').textContent, /Keine Vorschläge/);
});

test('Prüfen: Klick auf „Netze überschneiden sich“ öffnet den Reiter Netze; Duplizieren nennt das neue Netz', async () => {
  const s = await mitAnlage(halle().p);
  s.setze(s.zeile('Server').querySelector('[name="gateway"]'), ''); s.setze(s.zeile('Server').querySelector('[name="bereich"]'), '10.10.0.0/16');
  s.klick(s.$('[data-reiter="geraete"]'));
  s.klick(s.$('[data-aktion="pruefen"]'));
  s.klick(s.$$('[data-befund]').find((b) => /überschneiden/.test(b.textContent)));
  assert.equal(s.$('#tab-netze').hidden, false);
  const li = (n) => s.$$('li[data-device]').find((x) => x.querySelector('.name').textContent === n);
  for (const [i, n] of ['SPS 1', 'Panel 1', 'Router 1'].entries()) li(n).dispatchEvent(new s.w.MouseEvent('click', { bubbles: true, ctrlKey: i > 0 }));
  s.taste('d', { ctrlKey: true });
  assert.match(s.$('#meldung').textContent, /Neues Netz: Maschine 3/);
  assert.ok(s.zeile('Maschine 3')); assert.equal(s.$$('.nat-tabelle tbody tr').length, 9);
});

test('Englisch: Reiter, Dialoge und Menü ohne deutsche Texte', async () => {
  const s = await mitAnlage(halle().p, { sprache: 'en-US' });
  const DEUTSCH = /[äöüß]|\b(und|nicht|der|die|das|mit|Netz|Netze|Anschluss|Bereich|Lokal|Hinter)\b/;
  const texte = (el) => [el.textContent, ...[...el.querySelectorAll('[title],[placeholder],[aria-label]')].map((e) => `${e.title} ${e.getAttribute('placeholder') ?? ''} ${e.getAttribute('aria-label') ?? ''}`)].join(' ');
  assert.doesNotMatch(texte(s.$('#tab-netze')), DEUTSCH);
  assert.doesNotMatch(texte(s.dialog('SPS 1')), DEUTSCH);
});
