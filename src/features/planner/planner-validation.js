export const TASK_PRIORITIES = Object.freeze(['high', 'medium', 'low']);
export const TASK_STATUSES = Object.freeze(['pending', 'in-progress', 'completed']);
export const TASK_TYPES = Object.freeze(['assignment', 'homework', 'revision', 'other']);
export const TASK_RECURRENCES = Object.freeze(['none', 'daily', 'weekly', 'monthly']);

export const isValidTaskDate = (value) => typeof value === 'string'
  && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && !Number.isNaN(new Date(value + 'T00:00:00Z').getTime());

export const validateTaskInput = (task, subjects, existingTasks = [], editingId = null) => {
  const errors = {};
  if (!task.title) errors.title = 'Task title is required.';
  else if (task.title.length > 120) errors.title = 'Task title must be 120 characters or fewer.';
  if (task.description.length > 2000) errors.description = 'Description must be 2,000 characters or fewer.';
  if (task.subjectId && !subjects.some((subject) => subject.id === task.subjectId)) errors.subjectId = 'Select a valid subject.';
  if (!isValidTaskDate(task.deadline)) errors.deadline = 'Enter a valid deadline.';
  if (!TASK_PRIORITIES.includes(task.priority)) errors.priority = 'Select a valid priority.';
  if (!TASK_STATUSES.includes(task.status)) errors.status = 'Select a valid status.';
  if (!TASK_TYPES.includes(task.taskType)) errors.taskType = 'Select a valid task type.';
  if (!TASK_RECURRENCES.includes(task.recurrence)) errors.recurrence = 'Select a valid recurrence rule.';
  if (!Number.isFinite(task.estimatedMinutes) || task.estimatedMinutes < 0 || task.estimatedMinutes > 100000) errors.estimatedMinutes = 'Estimated study time must be between 0 and 100,000 minutes.';
  if (!Number.isFinite(task.actualMinutes) || task.actualMinutes < 0 || task.actualMinutes > 100000) errors.actualMinutes = 'Actual study time must be between 0 and 100,000 minutes.';

  const duplicateId = existingTasks.some((item) => item.id === task.id && item.id !== editingId);
  if (duplicateId) errors.id = 'Task ID already exists.';
  return errors;
};

export const isTaskOverdue = (task, referenceDate = new Date()) => {
  if (!task || task.status === 'completed' || !isValidTaskDate(task.deadline)) return false;
  const today = new Date(referenceDate);
  const currentDate = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
  return task.deadline < currentDate;
};

export const getTaskStats = (tasks = [], referenceDate = new Date()) => ({
  total: tasks.length,
  completed: tasks.filter((task) => task.status === 'completed').length,
  overdue: tasks.filter((task) => isTaskOverdue(task, referenceDate)).length,
  estimatedMinutes: tasks.reduce((sum, task) => sum + Number(task.estimatedMinutes || 0), 0),
  actualMinutes: tasks.reduce((sum, task) => sum + Number(task.actualMinutes || 0), 0),
});

