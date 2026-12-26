import test from 'node:test';
import assert from 'node:assert/strict';
import { getProductivityStats, getStudyStreak, isValidGoal } from '../src/features/productivity/productivity-validation.js';

test('productivity statistics use persisted session minutes and dates', () => {
  const referenceDate = new Date('2026-12-26T10:00:00');
  const sessions = [{ id: 'one', date: '2026-12-25', durationMinutes: 25 }, { id: 'two', date: '2026-12-26', durationMinutes: 50 }];
  const stats = getProductivityStats(sessions, referenceDate);
  assert.equal(stats.totalMinutes, 75);
  assert.equal(stats.todayMinutes, 50);
  assert.equal(stats.streak, 2);
});

test('study streak counts consecutive dates ending on the reference date', () => {
  const sessions = [{ date: '2026-12-24' }, { date: '2026-12-25' }, { date: '2026-12-26' }];
  assert.equal(getStudyStreak(sessions, new Date('2026-12-26T10:00:00')), 3);
});

test('goal validation enforces practical limits', () => {
  assert.equal(isValidGoal(120, 1440), true);
  assert.equal(isValidGoal(0, 1440), false);
  assert.equal(isValidGoal(1441, 1440), false);
  assert.equal(isValidGoal(12.5, 1440), false);
});
