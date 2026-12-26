import test from 'node:test';
import assert from 'node:assert/strict';
import { validateNoteInput } from '../src/features/notes/notes-validation.js';

const subjects = [{ id: 'subject-1', name: 'Mathematics' }];

test('accepts a note with an optional valid subject', () => {
  const result = validateNoteInput({ title: 'Limits', content: 'Revision notes', subjectId: 'subject-1', category: 'Revision' }, subjects);
  assert.equal(result.valid, true);
  assert.equal(result.value.subjectId, 'subject-1');
});

test('rejects missing titles and invalid subject references', () => {
  const result = validateNoteInput({ title: '', content: '', subjectId: 'missing', category: 'Lecture' }, subjects);
  assert.equal(result.valid, false);
  assert.equal(result.errors.title, 'A note title is required.');
  assert.equal(result.errors.subjectId, 'Choose an existing subject.');
});

test('rejects unsupported categories and oversized content', () => {
  const result = validateNoteInput({ title: 'Test', content: 'x'.repeat(50001), category: 'Unknown' }, subjects);
  assert.equal(result.valid, false);
  assert.equal(result.errors.category, 'Choose a valid note category.');
  assert.equal(result.errors.content, 'Note content must be 50,000 characters or fewer.');
});
