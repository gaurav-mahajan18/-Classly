import test from 'node:test';
import assert from 'node:assert/strict';
import { createBackupPayload, parseBackup, previewBackup } from '../src/services/backup.js';
import { createDefaultData } from '../src/services/storage.js';

test('backup payload round trips through schema validation and preview', () => {
  const data = createDefaultData();
  data.subjects.push({ id: 'subject-1', name: 'Mathematics' });
  const parsed = parseBackup(createBackupPayload(data));
  assert.equal(parsed.subjects.length, 1);
  assert.equal(previewBackup(createBackupPayload(data)).counts.subjects, 1);
});

test('backup parser rejects newer schemas and malformed JSON', () => {
  assert.throws(() => parseBackup('{bad json'), /valid JSON/);
  assert.throws(() => parseBackup(JSON.stringify({ schemaVersion: 99 })), /newer Classly version/);
});
