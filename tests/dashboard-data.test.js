import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDashboardData, getCurrentStudyStreak } from '../src/features/dashboard/dashboard-data.js';

test('dashboard aggregates real collections without inventing values', () => {
  const data = buildDashboardData({ subjects: [{ id: 'math', name: 'Math' }], attendanceRecords: [{ id: 'a', subjectId: 'math', date: '2026-12-20', status: 'present' }, { id: 'b', subjectId: 'math', date: '2026-12-21', status: 'absent' }], tasks: [{ id: 't1', title: 'Read', status: 'pending', deadline: '2026-12-26' }, { id: 't2', title: 'Done', status: 'completed', deadline: '2026-12-25' }], exams: [], timetableEntries: [], syllabusUnits: [], syllabusTopics: [], studySessions: [{ date: '2026-12-26', durationMinutes: 90 }] }, { attendanceTarget: 75 }, new Date('2026-12-26T10:00:00'));
  assert.equal(data.subjects.length, 1);
  assert.equal(data.attendance.percentage, 50);
  assert.equal(data.taskStats.completed, 1);
  assert.equal(data.todayTasks.length, 1);
  assert.equal(data.totalStudyHours, 1.5);
  assert.equal(data.activityCount, 5);
});

test('study streak counts consecutive recorded dates ending today', () => {
  const sessions = [{ date: '2026-12-24' }, { date: '2026-12-25' }, { date: '2026-12-26' }];
  assert.equal(getCurrentStudyStreak(sessions, new Date('2026-12-26T10:00:00')), 3);
});
