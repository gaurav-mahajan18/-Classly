import test from 'node:test';
import assert from 'node:assert/strict';
import { formatIsoDate } from '../src/utils/dates.js';

test('formatIsoDate formats a local calendar date', () => {
  assert.equal(formatIsoDate(new Date(2026, 11, 26, 12, 0)), '2026-12-26');
});
