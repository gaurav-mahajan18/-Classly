import assert from 'node:assert/strict';
import test from 'node:test';
import { daysRemaining, preparationProgress, validateExamInput } from '../src/features/exams/exam-validation.js';

const subjects = [{ id: 'math', name: 'Mathematics' }];

test('exam countdown handles past, today, and future without timezone drift', () => {
  const reference = new Date(2026, 0, 15, 12, 0, 0);
  assert.equal(daysRemaining('2026-01-14', reference), -1);
  assert.equal(daysRemaining('2026-01-15', reference), 0);
  assert.equal(daysRemaining('2026-01-17', reference), 2);
});

test('exam validation rejects missing or invalid subject and date', () => {
  const errors = validateExamInput({
    name: '', subjectId: 'missing', examDate: 'invalid', examTime: '25:90',
    priority: 'urgent', preparationStatus: 'unknown', checklist: [],
  }, subjects);
  assert.equal(errors.name, 'Exam name is required.');
  assert.equal(errors.subjectId, 'Select a valid subject.');
  assert.equal(errors.examDate, 'Enter a valid exam date.');
  assert.equal(errors.examTime, 'Enter a valid exam time.');
});

test('preparation progress is based on completed revision items', () => {
  assert.equal(preparationProgress({ preparationStatus: 'not-started', checklist: [] }), 0);
  assert.equal(preparationProgress({ preparationStatus: 'in-progress', checklist: [{ completed: true }, { completed: false }] }), 50);
  assert.equal(preparationProgress({ preparationStatus: 'completed', checklist: [] }), 100);
});
