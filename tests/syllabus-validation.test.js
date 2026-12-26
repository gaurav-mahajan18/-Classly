import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateSubjectProgress, calculateUnitProgress, validateTopicInput, validateUnitInput } from '../src/features/syllabus/syllabus-validation.js';

const subjects = [{ id: 'math', name: 'Mathematics' }];
const units = [{ id: 'unit-1', subjectId: 'math', title: 'Foundations' }];

test('unit and topic validation rejects invalid references', () => {
  assert.equal(validateUnitInput({ title: '', subjectId: 'missing', description: '' }, subjects).subjectId, 'Select a valid subject.');
  const errors = validateTopicInput({ title: '', unitId: 'missing', status: 'unknown', revisionStatus: 'unknown', notes: '' }, units, subjects);
  assert.equal(errors.unitId, 'Select a valid unit.');
  assert.equal(errors.title, 'Topic title is required.');
});

test('unit progress is derived from completed topics', () => {
  const topics = [
    { id: '1', unitId: 'unit-1', status: 'completed' },
    { id: '2', unitId: 'unit-1', status: 'in-progress' },
  ];
  assert.equal(calculateUnitProgress('unit-1', topics), 50);
  assert.equal(calculateUnitProgress('missing', topics), 0);
});

test('subject progress combines topics across all subject units', () => {
  const subjectUnits = [...units, { id: 'unit-2', subjectId: 'math', title: 'Advanced' }, { id: 'unit-3', subjectId: 'science', title: 'Physics' }];
  const topics = [
    { id: '1', unitId: 'unit-1', status: 'completed' },
    { id: '2', unitId: 'unit-2', status: 'completed' },
    { id: '3', unitId: 'unit-3', status: 'not-started' },
  ];
  assert.equal(calculateSubjectProgress('math', subjectUnits, topics), 100);
  assert.equal(calculateSubjectProgress('science', subjectUnits, topics), 0);
});
