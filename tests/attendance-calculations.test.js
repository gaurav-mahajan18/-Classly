import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateRequiredPresent,
  calculateSafeAbsences,
  summarizeAttendanceRecords,
} from '../src/features/attendance/attendance-calculations.js';

test('35/40 at a 75% target allows 6 safe absences', () => {
  assert.equal(calculateSafeAbsences(35, 40, 75), 6);
});

test('30/40 at a 75% target allows no safe absences', () => {
  assert.equal(calculateSafeAbsences(30, 40, 75), 0);
});

test('28/40 at a 75% target requires 8 present lectures', () => {
  assert.equal(calculateRequiredPresent(28, 40, 75), 8);
});

test('40/40 at a 75% target allows 13 safe absences', () => {
  assert.equal(calculateSafeAbsences(40, 40, 75), 13);
});

test('cancelled and invalid records are excluded from eligible attendance', () => {
  const summary = summarizeAttendanceRecords([
    { id: '1', subjectId: 'math', date: '2026-01-01', status: 'present' },
    { id: '2', subjectId: 'math', date: '2026-01-02', status: 'absent' },
    { id: '3', subjectId: 'math', date: '2026-01-03', status: 'cancelled' },
    { id: '4', subjectId: 'math', date: 'not-a-date', status: 'present' },
  ], 75);

  assert.deepEqual(
    { attended: summary.attended, absent: summary.absent, cancelled: summary.cancelled, eligible: summary.eligible, invalidRecords: summary.invalidRecords },
    { attended: 1, absent: 1, cancelled: 1, eligible: 2, invalidRecords: 1 },
  );
});

test('100% target reports impossible recovery when a lecture was missed', () => {
  assert.equal(calculateRequiredPresent(39, 40, 100), Infinity);
  assert.equal(calculateRequiredPresent(40, 40, 100), 0);
});

test('zero lectures produce zero attendance and no required lectures', () => {
  const summary = summarizeAttendanceRecords([], 75);
  assert.equal(summary.percentage, 0);
  assert.equal(summary.safeAbsences, 0);
  assert.equal(summary.requiredPresent, 0);
});

test('overall attendance is weighted by total eligible lectures', () => {
  const summary = summarizeAttendanceRecords([
    { id: '1', subjectId: 'math', date: '2026-01-01', status: 'present' },
    { id: '2', subjectId: 'science', date: '2026-01-01', status: 'absent' },
    { id: '3', subjectId: 'science', date: '2026-01-02', status: 'absent' },
    { id: '4', subjectId: 'science', date: '2026-01-03', status: 'absent' },
  ], 75);
  assert.equal(summary.attended, 1);
  assert.equal(summary.eligible, 4);
  assert.equal(summary.percentage, 25);
});

test('multiple lectures on the same date remain separate eligible records', () => {
  const summary = summarizeAttendanceRecords([
    { id: '1', subjectId: 'math', date: '2026-01-01', status: 'present', slot: '1' },
    { id: '2', subjectId: 'math', date: '2026-01-01', status: 'absent', slot: '2' },
  ], 75);
  assert.equal(summary.eligible, 2);
  assert.equal(summary.attended, 1);
});

test('attendance targets below 1 or above 100 are rejected', () => {
  assert.throws(() => calculateSafeAbsences(1, 1, 0), /between 1 and 100/);
  assert.throws(() => calculateRequiredPresent(1, 1, 101), /between 1 and 100/);
});
