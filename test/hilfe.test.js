import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ladeSeite } from './helfer-ui.js';

const escape = (s, el) => el.dispatchEvent(new s.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

test('Handbuch: Knopf ? öffnet es mit Inhaltsverzeichnis, × und Esc schließen, F1 öffnet', async () => {
  const s = await ladeSeite();
  s.klick(s.$('[data-aktion="hilfe"]'));
  assert.ok(s.$('.hilfe'), 'Handbuch offen');
  assert.ok(s.$$('.hilfe-inhalt a').length >= 8);
  assert.ok(s.$('.hilfe-text #schnellstart'));
  assert.match(s.$('.hilfe-text').textContent, /Regel-Freigabeliste/);
  // Klick ins Inhaltsverzeichnis ändert die Adresse der Seite nicht.
  const vorher = s.w.location.href;
  s.klick(s.$('.hilfe-inhalt a[data-ziel="bibliothek"]'));
  assert.equal(s.w.location.href, vorher);
  // Ein zweiter Klick öffnet kein zweites Fenster.
  s.klick(s.$('[data-aktion="hilfe"]'));
  assert.equal(s.$$('.hilfe').length, 1);
  s.klick(s.$('.hilfe [data-aktion="schliessen"]'));
  assert.equal(s.$('.hilfe'), null);
  s.taste('F1');
  assert.ok(s.$('.hilfe'), 'F1 öffnet das Handbuch');
  escape(s, s.$('.hilfe'));
  assert.equal(s.$('.hilfe'), null);
});

test('Handbuch: solange es offen ist, wirken Tastenkürzel nicht aufs Blatt', async () => {
  const s = await ladeSeite();
  s.klick(s.$('[data-typ="Server"]'));
  s.taste('F1');
  s.$('.hilfe').dispatchEvent(new s.w.KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
  s.taste('Delete');
  assert.equal(s.$$('#pool .geraete li').length, 1, 'Gerät noch da');
});

test('Handbuch nennt alle Knöpfe der Kopfzeile', async () => {
  const s = await ladeSeite();
  s.klick(s.$('[data-aktion="hilfe"]'));
  const text = s.$('.hilfe-text').textContent;
  const knoepfe = s.$$('.kopf .aktionen button').map((b) => b.textContent.trim()).filter((t) => t.length > 1);
  assert.ok(knoepfe.length >= 8);
  for (const k of knoepfe) assert.ok(text.includes(k), `„${k}“ fehlt im Handbuch`);
});
