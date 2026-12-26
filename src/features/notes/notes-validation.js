export const NOTE_CATEGORIES = Object.freeze(['Lecture', 'Assignment', 'Revision', 'Reference', 'Personal']);

export const validateNoteInput = (input, subjects = []) => {
  const title = String(input?.title ?? '').trim();
  const content = String(input?.content ?? '');
  const subjectId = String(input?.subjectId ?? '').trim();
  const category = String(input?.category ?? '').trim();
  const errors = {};
  if (!title) errors.title = 'A note title is required.';
  else if (title.length > 120) errors.title = 'Note titles must be 120 characters or fewer.';
  if (content.length > 50000) errors.content = 'Note content must be 50,000 characters or fewer.';
  if (category && !NOTE_CATEGORIES.includes(category)) errors.category = 'Choose a valid note category.';
  if (subjectId && !subjects.some((subject) => subject.id === subjectId)) errors.subjectId = 'Choose an existing subject.';
  return { valid: Object.keys(errors).length === 0, errors, value: { title, content, subjectId, category: category || NOTE_CATEGORIES[0], pinned: Boolean(input?.pinned) } };
};
