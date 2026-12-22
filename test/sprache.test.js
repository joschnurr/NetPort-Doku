import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DE } from '../src/ui/texte.js';
import { EN } from '../src/ui/texte-en.js';
import { ermittleSprache, KEY_SPRACHE } from '../src/core/sprache.js';
import { markdownZuHtml } from '../src/core/markdown.js';
import { importiereCsv, importiereMappe } from '../src/core/csvimport.js';
import { leseXlsx } from '../src/core/xlsx.js';
import { createProject } from '../src/core/model.js';
import { STANDARD_POOL } from '../src/core/pool.js';
import { ladeSeite } from './helfer-ui.js';

const lies = (w, blob) => new Promise((ok) => { const r = new w.FileReader(); r.onload = () => ok(new Uint8Array(r.result)); r.readAsArrayBuffer(blob); });
const DEUTSCH = /[äöüß]|\b(und|nicht|der|die|das|mit|Gerät|Anschluss|Verbindung|Speichern|Quelle|Ziel|bitte)\b/;

test('Englische Tabelle: dieselben Schlüssel und Arten wie die deutsche', () => {
  const art = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v && typeof v === 'object' ? art(v) : typeof v]).sort());
  assert.deepEqual(art(EN), art(DE));
});

test('Sprachwahl: fest vor Browser; Browser deutsch → de, sonst en', () => {
  assert.deepEqual([['auto', 'de-AT'], ['auto', 'en-US'], ['auto', 'fr'], ['de', 'en-US'], ['en', 'de-DE'], ['auto', undefined]].map((x) => ermittleSprache(...x)), ['de', 'en', 'en', 'de', 'en', 'de']);
});

test('Handbücher: gleicher Aufbau in beiden Sprachen, keine deutschen Reste', () => {
  const [de, en] = ['handbuch', 'manual'].map((n) => markdownZuHtml(readFileSync(new URL(`../docs/${n}.md`, import.meta.url), 'utf8')));
  const aufbau = (h) => [...h.html.matchAll(/<(h[123]|table)\b/g)].map((m) => m[1]);
  assert.deepEqual(aufbau(en), aufbau(de));
  assert.doesNotMatch(en.html, DEUTSCH); assert.doesNotMatch(en.html, /\*\*|`/);
});

test('Englische Oberfläche: Knöpfe, Dialoge, Menüs und Handbuch ohne deutsche Texte', async () => {
  const s = await ladeSeite({ sprache: 'en-US' });
  assert.equal(s.w.document.documentElement.lang, 'en');
  const texte = () => [s.w.document.body.textContent, ...s.$$('[title], [placeholder], [aria-label]').map((e) => `${e.title} ${e.getAttribute('placeholder') ?? ''} ${e.getAttribute('aria-label') ?? ''}`)].join('\n').replace(s.$('body script')?.textContent ?? '', '');
  const pruefe = (wo) => { const m = DEUTSCH.exec(texte().replaceAll(EN.sprache, '').replaceAll('Deutsch', '')); assert.equal(m && `${wo}: …${m.input.slice(Math.max(0, m.index - 40), m.index + 40)}…`, null); };
  pruefe('Start');
  s.klick(s.$('[data-typ="Server"]')); s.klick(s.$('[data-typ="PLC"]')); pruefe('Geräte');
  s.klick(s.$('.geraete-tabelle [data-aktion="bearbeiten"]')); pruefe('Gerätedialog'); s.klick(s.$('.dialog [data-aktion="abbrechen"]'));
  for (const m of ['bibliothek', 'import', 'export', 'anordnen', 'thema', 'sprache']) { s.klick(s.$(`.kopf [data-aktion="${m}"]`)); pruefe(m); }
  s.klick(s.$('.kopf [data-aktion="pruefen"]')); pruefe('Prüfen'); s.klick(s.$('.dialog [data-aktion="ok"]'));
  s.klick(s.$('.kopf [data-aktion="hilfe"]'));
  assert.match(s.$('.hilfe-text').textContent, /Firewall rule list/i);
  for (const k of s.$$('.kopf .aktionen button').map((b) => b.textContent.trim()).filter((t) => t.length > 1 && t !== 'EN')) assert.ok(s.$('.hilfe-text').textContent.includes(k), `“${k}” fehlt im englischen Handbuch`);
});

test('Englische Exporte lassen sich auf Deutsch wieder einlesen', async () => {
  const downloads = [];
  const s = await ladeSeite({ sprache: 'en-GB', vorher: (w) => { const blobs = new Map(); w.URL.createObjectURL = (b) => { const u = `blob:${blobs.size}`; blobs.set(u, b); return u; }; w.URL.revokeObjectURL = () => {}; w.HTMLAnchorElement.prototype.click = function () { downloads.push([this.download, blobs.get(this.href)]); }; } });
  s.klick(s.$('[data-typ="Server"]')); s.klick(s.$('[data-typ="PLC"]'));
  const f = (n) => s.$(`.geraete-tabelle tbody [name="${n}"]`);
  s.setze(f('ip'), '192.0.2.5'); s.setze(f('hostname'), 'srv01'); f('dhcp').checked = true; f('dhcp').dispatchEvent(new s.w.Event('change', { bubbles: true })); s.setze(f('bemerkung'), 'a, b');
  const id = (n) => s.$$('li[data-device]').find((li) => li.querySelector('.name').textContent === n).dataset.device;
  const z = s.$('[data-rolle="neue-verbindung"]');
  s.setze(z.querySelector('[name="von"]'), id('PLC')); s.setze(z.querySelector('[name="nach"]'), id('Server')); s.setze(z.querySelector('[name="port"]'), '443'); s.klick(z.querySelector('[data-aktion="verbindung-hinzufuegen"]'));
  for (const m of ['csv', 'geraete-csv', 'xlsx']) { s.klick(s.$('.kopf [data-aktion="export"]')); s.klick(s.$(`.menue [data-menue="${m}"]`)); await new Promise((r) => setTimeout(r, 30)); }
  assert.deepEqual(downloads.map(([n]) => n), ['Plant-firewall-rules.csv', 'Plant-devices.csv', 'Plant.xlsx']);
  const text = async (i) => new TextDecoder().decode(await lies(s.w, downloads[i][1]));
  const [regeln, geraete] = [await text(0), await text(1)];
  assert.ok(regeln.includes('No.,Source,Source type,Source host name,Source interface,Source IP,Source DHCP,Source subnet mask,Source gateway,Source zone,Destination,'), regeln.slice(0, 200));
  assert.ok(geraete.includes('Name,Type,Host name,Interface,IP,DHCP,Subnet mask,Gateway,Zone,Inbound ports,Outbound ports,Comment')); assert.ok(geraete.includes('"a, b"'));
  const mappe = await leseXlsx(await lies(s.w, downloads[2][1]));
  assert.deepEqual(mappe.map((b) => b.name), ['Rules', 'Devices']);
  for (const r of [importiereCsv(createProject(), regeln, STANDARD_POOL), importiereMappe(createProject(), mappe, STANDARD_POOL)]) {
    assert.deepEqual(r.bericht.fehler, []); assert.equal(r.project.connections.length, 1);
    const srv = r.project.devices.find((d) => d.name === 'Server'); assert.deepEqual([srv.ip, srv.hostname, srv.dhcp], ['192.0.2.5', 'srv01', true]);
  }
});

test('Sprachwechsel nimmt den ungespeicherten Stand mit und fragt danach nicht nach einer Notfallkopie', async () => {
  const s = await ladeSeite();
  s.klick(s.$('[data-typ="Server"]'));
  s.klick(s.$('.kopf [data-aktion="sprache"]')); s.klick(s.$('.menue [data-menue="en"]'));
  const stand = s.w.sessionStorage.getItem('netzplan.neuladen');
  assert.equal(s.w.localStorage.getItem(KEY_SPRACHE), 'en');
  assert.equal(Object.keys(s.w.localStorage).filter((k) => k.startsWith('netzplan.notfall')).length, 0);
  const fragen = [];
  const n = await ladeSeite({ vorher: (w) => { w.localStorage.setItem(KEY_SPRACHE, 'en'); w.sessionStorage.setItem('netzplan.neuladen', stand); w.confirm = (f) => { fragen.push(f); return false; }; } });
  assert.deepEqual(fragen, []); assert.equal(n.w.document.documentElement.lang, 'en');
  assert.equal(n.$('li[data-device] .name').textContent, 'Server');
  assert.equal(n.w.sessionStorage.getItem('netzplan.neuladen'), null);
  const e = new n.w.Event('beforeunload', { cancelable: true }); n.w.dispatchEvent(e); assert.equal(e.defaultPrevented, true, 'gilt weiter als ungespeichert');
});
