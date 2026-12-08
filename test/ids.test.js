import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newId } from '../src/core/ids.js';

test('newId liefert 1000 verschiedene Werte', () => {
  const ids = new Set(Array.from({ length: 1000 }, () => newId('d')));
  assert.equal(ids.size, 1000);
  for (const id of ids) assert.match(id, /^d-[a-z0-9]+$/);
});
