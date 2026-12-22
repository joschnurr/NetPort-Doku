import { test } from 'node:test';
import assert from 'node:assert/strict';
import { einreihen, ZULETZT_MAX } from '../src/ui/zuletzt.js';
import { ladeSeite } from './helfer-ui.js';

const gleich = async (a, b) => a === b;

test('Liste: neueste zuerst, jede Datei einmal, höchstens fünf', async () => {
  let l = [];
  for (const h of ['a', 'b', 'c', 'a', 'd', 'e', 'f']) l = await einreihen(l, { name: h, handle: h }, gleich);
  assert.equal(ZULETZT_MAX, 5);
  assert.deepEqual(l.map((e) => e.name), ['f', 'e', 'd', 'a', 'c']);
});

test('Browser ohne Dateiverweise: ▾ erklärt, warum die Liste leer ist', async () => {
  const s = await ladeSeite();
  s.klick(s.$('.kopf [data-aktion="zuletzt"]')); await new Promise((r) => setTimeout(r, 20));
  assert.match(s.$('.menue').textContent, /Chrome und Edge/);
});
