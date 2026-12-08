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
