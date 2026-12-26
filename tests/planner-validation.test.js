import assert from 'node:assert/strict';
import test from 'node:test';
import { getTaskStats, isTaskOverdue, validateTaskInput } from '../src/features/planner/planner-validation.js';

const subjects = [{ id: 'math', name: 'Mathematics' }];
const validTask = {
  title: 'Finish assignment',
  description: '',
  subjectId: 'math',
  deadline: '2026-01-10',
  priority: 'high',
  status: 'pending',
  taskType: 'assignment',
  recurrence: 'none',
  estimatedMinutes: 60,
  actualMinutes: 0,
};

test('valid task input passes validation', () => {
  assert.deepEqual(validateTaskInput(validTask, subjects), {});
});

test('invalid subject references and deadlines are rejected', () => {
  const errors = validateTaskInput({ ...validTask, subjectId: 'missing', deadline: 'not-a-date' }, subjects);
  assert.equal(errors.subjectId, 'Select a valid subject.');
  assert.equal(errors.deadline, 'Enter a valid deadline.');
});

test('overdue excludes completed tasks', () => {
  const reference = new Date('2026-01-15T12:00:00Z');
  assert.equal(isTaskOverdue({ ...validTask, deadline: '2026-01-10' }, reference), true);
  assert.equal(isTaskOverdue({ ...validTask, deadline: '2026-01-10', status: 'completed' }, reference), false);
});

test('task statistics update from task data', () => {
  const stats = getTaskStats([
    { ...validTask, id: '1', deadline: '2026-01-10', estimatedMinutes: 60, actualMinutes: 30 },
    { ...validTask, id: '2', deadline: '2026-01-20', status: 'completed', estimatedMinutes: 90, actualMinutes: 90 },
  ], new Date('2026-01-15T12:00:00Z'));
  assert.deepEqual(stats, { total: 2, completed: 1, overdue: 1, estimatedMinutes: 150, actualMinutes: 120 });
});
