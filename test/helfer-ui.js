// Lädt die gebaute Seite in jsdom – Ersatz für den Browser in automatischen Tests.
import { JSDOM } from 'jsdom';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../build.mjs';

let html;
// sprache: Spracheinstellung des simulierten Browsers (jsdom meldet sonst en-US).
export async function ladeSeite({ url = 'http://localhost/netzplan.html', vorher, sprache = 'de-DE' } = {}) {
  html ??= await build(join(mkdtempSync(join(tmpdir(), 'netzplan-ui-')), 'netzplan.html'));
  const dom = new JSDOM(html, {
    url, runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(window) {
      Object.defineProperty(window.navigator, 'language', { value: sprache, configurable: true });
      // jsdom fehlt structuredClone (Chrome/Edge haben es seit Version 98) – aus Node durchreichen.
      window.structuredClone ??= globalThis.structuredClone;
      // TextDecoder (Zeichensatz beim CSV-Import) haben alle Browser; jsdom reicht Node durch.
      window.TextDecoder ??= globalThis.TextDecoder;
      // Excel-Dateien: Textkodierung und Entpacken haben alle aktuellen Browser.
      window.TextEncoder ??= globalThis.TextEncoder;
      window.DecompressionStream ??= globalThis.DecompressionStream;
      // jsdom kennt keine Pointer-Events (Chrome/Edge seit Version 55) – schmaler Ersatz.
      window.PointerEvent ??= class PointerEvent extends window.MouseEvent {
        constructor(typ, init = {}) {
          super(typ, init);
          this.pointerId = init.pointerId ?? 1;
          this.pointerType = init.pointerType ?? 'mouse';
          this.isPrimary = init.isPrimary ?? true;
        }
      };
      vorher?.(window);
    },
  });
  await new Promise((r) => setTimeout(r, 0));
  const w = dom.window;
  const $ = (sel) => w.document.querySelector(sel);
  const $$ = (sel) => [...w.document.querySelectorAll(sel)];
  const klick = (el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const setze = (el, wert) => {
    el.value = wert;
    el.dispatchEvent(new w.Event('input', { bubbles: true }));
    el.dispatchEvent(new w.Event('change', { bubbles: true }));
  };
  const taste = (key, opts = {}) => w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key, bubbles: true, ...opts }));
  return { dom, w, $, $$, klick, setze, taste };
}
