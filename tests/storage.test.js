import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultData, migrateData, readApplicationData, saveApplicationData, validateApplicationData } from '../src/services/storage.js';

test('storage migration adds current settings without removing collections', () => {
  const legacy = { schemaVersion: 1, profile: { studentName: 'A' }, settings: { attendanceTarget: 80, theme: 'dark' }, subjects: [{ id: 'subject-1' }] };
  const migrated = migrateData(legacy);
  assert.equal(migrated.settings.attendanceTarget, 80);
  assert.equal(migrated.settings.dailyStudyGoalMinutes, 120);
  assert.deepEqual(migrated.subjects, legacy.subjects);
  assert.deepEqual(migrated.tasks, []);
});

test('storage validation rejects duplicate IDs and malformed settings', () => {
  const data = createDefaultData();
  data.subjects = [{ id: 'duplicate' }, { id: 'duplicate' }];
  data.settings.accentColor = 'not-a-color';
  const result = validateApplicationData(data);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes('duplicate')));
  assert.ok(result.errors.some((error) => error.includes('accentColor')));
});

test('saved records remain available through a fresh storage read', () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => store.has(key) ? store.get(key) : null,
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };

  const data = createDefaultData();
  data.subjects = [{ id: 'subject-persisted', name: 'Operating Systems' }];
  saveApplicationData(data);
  const reloaded = readApplicationData();

  assert.equal(reloaded.subjects[0].id, 'subject-persisted');
  assert.equal(reloaded.subjects[0].name, 'Operating Systems');
  delete globalThis.localStorage;
});
