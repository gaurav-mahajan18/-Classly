import assert from 'node:assert/strict';
import test from 'node:test';
import { findFreePeriods, getTodayDayKey, hasTimeConflict, validateTimetableEntry } from '../src/features/timetable/timetable-validation.js';

const subjects = [{ id: 'math', name: 'Mathematics' }];
const entries = [{ id: '1', subjectId: 'math', day: 'monday', startTime: '09:00', endTime: '10:00', cancelled: false }];

test('overlapping lectures on the same day are rejected', () => {
  const candidate = { subjectId: 'math', day: 'monday', startTime: '09:30', endTime: '10:30', facultyName: '', classroom: '', cancelled: false };
  assert.equal(hasTimeConflict(candidate, entries), true);
  assert.equal(validateTimetableEntry(candidate, subjects, entries).conflict, 'This lecture overlaps another lecture on the same day.');
});

test('adjacent lectures and multiple lectures for a subject are allowed', () => {
  const candidate = { subjectId: 'math', day: 'monday', startTime: '10:00', endTime: '11:00', facultyName: '', classroom: '', cancelled: false };
  assert.equal(hasTimeConflict(candidate, entries), false);
  assert.deepEqual(validateTimetableEntry(candidate, subjects, entries), {});
});

test('free periods are calculated around active lectures and ignore cancelled lectures', () => {
  const free = findFreePeriods([
    ...entries,
    { id: '2', subjectId: 'math', day: 'monday', startTime: '12:00', endTime: '13:00', cancelled: true },
  ], 'monday', '08:00', '14:00');
  assert.deepEqual(free, [{ startTime: '08:00', endTime: '09:00' }, { startTime: '10:00', endTime: '14:00' }]);
});

test('today maps Sunday to the final weekly column', () => {
  assert.equal(getTodayDayKey(new Date(2026, 0, 4)), 'sunday');
  assert.equal(getTodayDayKey(new Date(2026, 0, 5)), 'monday');
});
