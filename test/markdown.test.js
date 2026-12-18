import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { markdownZuHtml, anker, inline } from '../src/core/markdown.js';

test('Überschriften bekommen Anker; ## bildet das Inhaltsverzeichnis, doppelte Titel eindeutig', () => {
  const { html, inhalt } = markdownZuHtml('# Titel\n\n## Speichern und Öffnen\n\n### Unterpunkt\n\n## Größe\n\n## Größe');
  assert.deepEqual(inhalt, [{ id: 'speichern-und-oeffnen', titel: 'Speichern und Öffnen' }, { id: 'groesse', titel: 'Größe' }, { id: 'groesse-2', titel: 'Größe' }]);
  assert.match(html, /<h1 id="titel">Titel<\/h1>/);
  assert.match(html, /<h3 id="unterpunkt">/);
  assert.equal(anker('Export und Druck'), 'export-und-druck');
});

test('Fett, Code, und HTML aus der Datei bleibt Text', () => {
  assert.equal(inline('**fett** und `a **b** <c>`'), '<strong>fett</strong> und <code>a **b** &lt;c&gt;</code>');
  assert.equal(markdownZuHtml('<script>alert(1)</script>').html, '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
});

test('Listen, nummerierte Listen, Tabellen und Hinweise', () => {
  const { html } = markdownZuHtml('- eins\n- zwei\n  weiter\n\n1. a\n2. b\n\n| A | B |\n|---|---|\n| x | `y` |\n\n> Achtung\n> zweite Zeile');
  assert.match(html, /<ul><li>eins<\/li><li>zwei weiter<\/li><\/ul>/);
  assert.match(html, /<ol><li>a<\/li><li>b<\/li><\/ol>/);
  assert.match(html, /<table><thead><tr><th>A<\/th><th>B<\/th><\/tr><\/thead><tbody><tr><td>x<\/td><td><code>y<\/code><\/td><\/tr><\/tbody><\/table>/);
  assert.match(html, /<aside class="hinweis">Achtung zweite Zeile<\/aside>/);
});

test('Absatzzeilen stehen untereinander (Frage/Antwort)', () => {
  assert.equal(markdownZuHtml('**Frage?**\nAntwort.').html, '<p><strong>Frage?</strong><br>Antwort.</p>');
});

test('Das Handbuch lässt sich umsetzen und enthält die Hauptabschnitte', () => {
  const { html, inhalt } = markdownZuHtml(readFileSync(new URL('../docs/handbuch.md', import.meta.url), 'utf8'));
  const titel = inhalt.map((a) => a.titel);
  for (const t of ['Schnellstart', 'Geräte', 'Verbindungen', 'Anordnen und Darstellung', 'Speichern und Öffnen', 'Import', 'Export und Druck', 'Bibliothek', 'Tastenkürzel']) {
    assert.ok(titel.includes(t), `Abschnitt „${t}“ fehlt`);
  }
  assert.doesNotMatch(html, /\*\*|`/, 'keine unverarbeiteten Markdown-Zeichen');
});
