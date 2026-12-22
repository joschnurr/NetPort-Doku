// Eingebautes Handbuch: docs/handbuch.md wird beim Bauen als Text eingebunden (esbuild-Loader
// „text“), hier umgesetzt und in einem großen Fenster mit Inhaltsverzeichnis gezeigt. So gibt es
// das Handbuch je Sprache nur einmal – auf GitHub und offline in der App ist es derselbe Text.
import handbuchDe from '../../docs/handbuch.md';
import handbuchEn from '../../docs/manual.md';
import { tr } from '../core/sprache.js';
import { markdownZuHtml } from '../core/markdown.js';
import { T, esc } from './texte.js';

let umgesetzt;

export function zeigeHilfe() {
  if (document.querySelector('.hilfe')) return;
  umgesetzt ??= markdownZuHtml(tr(handbuchDe, handbuchEn));
  const { html, inhalt } = umgesetzt;
  const hinter = document.createElement('div');
  hinter.className = 'dialog-hintergrund';
  hinter.innerHTML = `<div class="dialog hilfe" role="dialog" aria-modal="true" aria-label="${esc(T.handbuch)}" tabindex="-1">
    <nav class="hilfe-inhalt"><h2>${esc(T.inhalt)}</h2><ul>${inhalt.map((a) => `<li><a href="#${a.id}" data-ziel="${a.id}">${esc(a.titel)}</a></li>`).join('')}</ul></nav>
    <article class="hilfe-text">${html}</article>
    <button type="button" class="hilfe-zu" data-aktion="schliessen" title="${esc(T.schliessen)} (Esc)">×</button></div>`;
  const dlg = hinter.querySelector('.hilfe');
  const text = dlg.querySelector('.hilfe-text');
  const schliessen = () => hinter.remove();
  dlg.addEventListener('click', (e) => {
    const ziel = e.target.closest('[data-ziel]')?.dataset.ziel;
    if (ziel) {
      // Nicht über den Anker springen: das änderte die Adresse der Seite (file://…#…).
      e.preventDefault();
      text.querySelector(`#${ziel}`)?.scrollIntoView?.({ block: 'start' });
    } else if (e.target.closest('[data-aktion="schliessen"]')) schliessen();
  });
  // Klick auf den Schleier neben dem Fenster schließt ebenfalls.
  hinter.addEventListener('mousedown', (e) => { if (e.target === hinter) schliessen(); });
  dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape') schliessen(); e.stopPropagation(); });
  document.body.append(hinter);
  dlg.focus();
  return dlg;
}
