export const EXAM_PRIORITIES = Object.freeze(['high', 'medium', 'low']);
export const PREPARATION_STATUSES = Object.freeze(['not-started', 'in-progress', 'completed']);

export const isValidExamDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
};

const dateNumber = (value) => {
  const [year, month, day] = value.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / 86400000;
};

const currentDateNumber = (referenceDate) => Date.UTC(
  referenceDate.getFullYear(),
  referenceDate.getMonth(),
  referenceDate.getDate(),
) / 86400000;

export const daysRemaining = (examDate, referenceDate = new Date()) => {
  if (!isValidExamDate(examDate)) return null;
  return dateNumber(examDate) - currentDateNumber(referenceDate);
};

export const preparationProgress = (exam) => {
  if (exam.preparationStatus === 'completed') return 100;
  const checklist = Array.isArray(exam.checklist) ? exam.checklist : [];
  if (!checklist.length) return 0;
  return (checklist.filter((item) => item.completed).length / checklist.length) * 100;
};

export const validateExamInput = (exam, subjects) => {
  const errors = {};
  if (!exam.name) errors.name = 'Exam name is required.';
  else if (exam.name.length > 120) errors.name = 'Exam name must be 120 characters or fewer.';
  if (!subjects.some((subject) => subject.id === exam.subjectId)) errors.subjectId = 'Select a valid subject.';
  if (!isValidExamDate(exam.examDate)) errors.examDate = 'Enter a valid exam date.';
  if (exam.examTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(exam.examTime)) errors.examTime = 'Enter a valid exam time.';
  if (!EXAM_PRIORITIES.includes(exam.priority)) errors.priority = 'Select a valid priority.';
  if (!PREPARATION_STATUSES.includes(exam.preparationStatus)) errors.preparationStatus = 'Select a valid preparation status.';
  if (!Array.isArray(exam.checklist)) errors.checklist = 'Revision checklist must be a list.';
  return errors;
};

