export const SYLLABUS_STATUSES = Object.freeze(['not-started', 'in-progress', 'completed']);
export const REVISION_STATUSES = Object.freeze(['not-reviewed', 'needs-revision', 'revised']);

export const validateUnitInput = (unit, subjects) => {
  const errors = {};
  if (!unit.title) errors.title = 'Unit title is required.';
  else if (unit.title.length > 120) errors.title = 'Unit title must be 120 characters or fewer.';
  if (!subjects.some((subject) => subject.id === unit.subjectId)) errors.subjectId = 'Select a valid subject.';
  if (unit.description.length > 1000) errors.description = 'Description must be 1,000 characters or fewer.';
  return errors;
};

export const validateTopicInput = (topic, units, subjects) => {
  const errors = {};
  const unit = units.find((item) => item.id === topic.unitId);
  if (!unit) errors.unitId = 'Select a valid unit.';
  if (unit && !subjects.some((subject) => subject.id === unit.subjectId)) errors.unitId = 'The selected unit has an invalid subject.';
  if (!topic.title) errors.title = 'Topic title is required.';
  else if (topic.title.length > 160) errors.title = 'Topic title must be 160 characters or fewer.';
  if (!SYLLABUS_STATUSES.includes(topic.status)) errors.status = 'Select a valid topic status.';
  if (!REVISION_STATUSES.includes(topic.revisionStatus)) errors.revisionStatus = 'Select a valid revision status.';
  if (topic.notes.length > 2000) errors.notes = 'Topic notes must be 2,000 characters or fewer.';
  return errors;
};

export const calculateUnitProgress = (unitId, topics) => {
  const unitTopics = topics.filter((topic) => topic.unitId === unitId);
  if (!unitTopics.length) return 0;
  return (unitTopics.filter((topic) => topic.status === 'completed').length / unitTopics.length) * 100;
};

export const calculateSubjectProgress = (subjectId, units, topics) => {
  const subjectUnitIds = new Set(units.filter((unit) => unit.subjectId === subjectId).map((unit) => unit.id));
  const subjectTopics = topics.filter((topic) => subjectUnitIds.has(topic.unitId));
  if (!subjectTopics.length) return 0;
  return (subjectTopics.filter((topic) => topic.status === 'completed').length / subjectTopics.length) * 100;
};

export const topicBelongsToSubject = (topic, unit, subjectId) => Boolean(unit && topic.unitId === unit.id && unit.subjectId === subjectId);

