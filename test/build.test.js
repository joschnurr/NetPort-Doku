import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../build.mjs';

test('build erzeugt eine eigenständige Datei', async () => {
  const ziel = join(mkdtempSync(join(tmpdir(), 'netzplan-')), 'netzplan.html');
  const html = await build(ziel);
  assert.equal(readFileSync(ziel, 'utf8'), html);
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.match(html, /<script>[\s\S]+\S[\s\S]*<\/script>/);
  assert.ok(!html.includes('/*JS*/'));
  assert.ok(!html.includes('/*CSS*/'));
  assert.ok(!/(src|href)=["']https?:/.test(html));
  assert.ok(!html.includes('fetch('));
});

test('Icon steckt in der Datei: SVG für den Tab, PNG für den Homebildschirm', async () => {
  const html = await build(join(mkdtempSync(join(tmpdir(), 'netzplan-')), 'netzplan.html'));
  assert.ok(!html.includes('<!--ICON-->'));
  const svg = /<link rel="icon" type="image\/svg\+xml" href="data:image\/svg\+xml;base64,([^"]+)">/.exec(html);
  assert.ok(svg, 'SVG-Icon fehlt');
  assert.match(Buffer.from(svg[1], 'base64').toString('utf8'), /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 64 64">/);
  const png = /<link rel="apple-touch-icon" href="data:image\/png;base64,([^"]+)">/.exec(html);
  assert.ok(png, 'PNG-Icon fehlt');
  assert.deepEqual([...Buffer.from(png[1], 'base64').subarray(1, 4)], [0x50, 0x4e, 0x47]); // „PNG“
});
