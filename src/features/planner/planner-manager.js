import {
  deleteRecord,
  generateId,
  insertRecord,
  readCollection,
  StorageServiceError,
  updateRecord,
} from '../../services/storage.js';
import {
  getTaskStats,
  isTaskOverdue,
  TASK_PRIORITIES,
  TASK_RECURRENCES,
  TASK_STATUSES,
  TASK_TYPES,
  validateTaskInput,
} from './planner-validation.js';
import { formatIsoDate } from '../../utils/dates.js';

const COLLECTION = 'tasks';
const escapeHtml = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
const today = () => formatIsoDate();
const labelize = (value) => String(value || '').replaceAll('-', ' ').replace(/\\b\\w/g, (letter) => letter.toUpperCase());
const minutesLabel = (minutes) => {
  const value = Number(minutes || 0);
  if (value < 60) return value + ' min';
  return Math.floor(value / 60) + 'h ' + (value % 60 ? value % 60 + 'm' : '');
};
const subjectName = (subjects, id) => subjects.find((subject) => subject.id === id)?.name || 'No subject';

const statsMarkup = (tasks) => {
  const stats = getTaskStats(tasks);
  return [
    ['Total tasks', stats.total, 'Across your planner'],
    ['Completed', stats.completed, stats.total ? Math.round((stats.completed / stats.total) * 100) + '% completion rate' : 'No tasks completed yet'],
    ['Overdue', stats.overdue, stats.overdue ? 'Needs your attention' : 'You are on track'],
    ['Study time', minutesLabel(stats.actualMinutes), 'of ' + minutesLabel(stats.estimatedMinutes) + ' estimated'],
  ].map(([label, value, meta]) => `<article class="card metric-card planner-stat"><p class="metric-card__label">${label}</p><strong class="metric-card__value">${value}</strong><p class="metric-card__meta">${meta}</p></article>`).join('');
};

const taskBadges = (task) => `<span class="badge badge--${task.priority === 'high' ? 'danger' : task.priority === 'medium' ? 'warning' : 'neutral'}">${labelize(task.priority)}</span><span class="badge badge--${task.status === 'completed' ? 'success' : 'primary'}">${labelize(task.status)}</span>`;

const taskCard = (task, subjects) => `<article class="card task-card ${isTaskOverdue(task) ? 'task-card--overdue' : ''}"><div class="task-card__topline"><div class="cluster">${taskBadges(task)}<span class="task-type">${labelize(task.taskType)}</span></div></div><h3>${escapeHtml(task.title)}</h3><p class="task-card__description">${escapeHtml(task.description || 'No description added.')}</p><div class="task-card__meta"><span>${escapeHtml(subjectName(subjects, task.subjectId))}</span><time datetime="${escapeHtml(task.deadline)}">Due ${escapeHtml(task.deadline)}</time></div><div class="task-card__footer"><label class="task-complete-toggle"><input type="checkbox" data-task-complete="${escapeHtml(task.id)}"${task.status === 'completed' ? ' checked' : ''} /><span>Mark complete</span></label><div class="table-actions"><button class="button button--ghost button--sm" type="button" data-task-edit="${escapeHtml(task.id)}">Edit</button><button class="button button--ghost button--sm" type="button" data-task-delete="${escapeHtml(task.id)}">Delete</button></div></div></article>`;

const taskTable = (tasks, subjects) => `<div class="table-wrap"><table class="table task-table"><caption class="visually-hidden">Study planner tasks</caption><thead><tr><th>Task</th><th>Subject</th><th>Deadline</th><th>Priority</th><th>Status</th><th><span class="visually-hidden">Actions</span></th></tr></thead><tbody>${tasks.map((task) => `<tr class="${isTaskOverdue(task) ? 'task-row--overdue' : ''}"><td><strong>${escapeHtml(task.title)}</strong><small>${labelize(task.taskType)} · ${minutesLabel(task.estimatedMinutes)} estimated</small></td><td>${escapeHtml(subjectName(subjects, task.subjectId))}</td><td>${escapeHtml(task.deadline)}</td><td><span class="badge badge--${task.priority === 'high' ? 'danger' : task.priority === 'medium' ? 'warning' : 'neutral'}">${labelize(task.priority)}</span></td><td><span class="badge badge--${task.status === 'completed' ? 'success' : 'primary'}">${labelize(task.status)}</span></td><td><div class="table-actions"><button class="button button--ghost button--sm" type="button" data-task-edit="${escapeHtml(task.id)}">Edit</button><button class="button button--ghost button--sm" type="button" data-task-delete="${escapeHtml(task.id)}">Delete</button></div></td></tr>`).join('')}</tbody></table></div>`;

const taskFormMarkup = (subjects, task = {}) => `<form class="task-form" data-task-form data-task-id="${escapeHtml(task.id || '')}" novalidate><div class="form-grid"><div class="field form-grid__full"><label class="field__label" for="task-title">Task title</label><input class="input" id="task-title" name="title" type="text" maxlength="120" required value="${escapeHtml(task.title)}" placeholder="e.g. Finish lab report" /></div><div class="field form-grid__full"><label class="field__label" for="task-description">Description</label><textarea class="textarea" id="task-description" name="description" maxlength="2000" placeholder="What needs to be done?">${escapeHtml(task.description)}</textarea></div><div class="field"><label class="field__label" for="task-subject">Subject</label><div class="select-wrap"><select class="select" id="task-subject" name="subjectId"><option value="">No subject</option>${subjects.map((subject) => '<option value="' + escapeHtml(subject.id) + '"' + (subject.id === task.subjectId ? ' selected' : '') + '>' + escapeHtml(subject.name) + '</option>').join('')}</select></div></div><div class="field"><label class="field__label" for="task-deadline">Deadline</label><input class="input" id="task-deadline" name="deadline" type="date" required value="${escapeHtml(task.deadline || today())}" /></div><div class="field"><label class="field__label" for="task-priority">Priority</label><div class="select-wrap"><select class="select" id="task-priority" name="priority"><option value="high"${task.priority === 'high' ? ' selected' : ''}>High</option><option value="medium"${!task.priority || task.priority === 'medium' ? ' selected' : ''}>Medium</option><option value="low"${task.priority === 'low' ? ' selected' : ''}>Low</option></select></div></div><div class="field"><label class="field__label" for="task-status">Status</label><div class="select-wrap"><select class="select" id="task-status" name="status"><option value="pending"${!task.status || task.status === 'pending' ? ' selected' : ''}>Pending</option><option value="in-progress"${task.status === 'in-progress' ? ' selected' : ''}>In Progress</option><option value="completed"${task.status === 'completed' ? ' selected' : ''}>Completed</option></select></div></div><div class="field"><label class="field__label" for="task-type">Task type</label><div class="select-wrap"><select class="select" id="task-type" name="taskType"><option value="assignment"${task.taskType === 'assignment' ? ' selected' : ''}>Assignment</option><option value="homework"${task.taskType === 'homework' ? ' selected' : ''}>Homework</option><option value="revision"${task.taskType === 'revision' ? ' selected' : ''}>Revision</option><option value="other"${!task.taskType || task.taskType === 'other' ? ' selected' : ''}>Other</option></select></div></div><div class="field"><label class="field__label" for="task-estimated">Estimated study time (minutes)</label><input class="input" id="task-estimated" name="estimatedMinutes" type="number" min="0" max="100000" step="1" value="${escapeHtml(task.estimatedMinutes ?? 60)}" /></div><div class="field"><label class="field__label" for="task-actual">Actual study time (minutes)</label><input class="input" id="task-actual" name="actualMinutes" type="number" min="0" max="100000" step="1" value="${escapeHtml(task.actualMinutes ?? 0)}" /></div><div class="field"><label class="field__label" for="task-recurrence">Recurring task</label><div class="select-wrap"><select class="select" id="task-recurrence" name="recurrence"><option value="none"${!task.recurrence || task.recurrence === 'none' ? ' selected' : ''}>Does not repeat</option><option value="daily"${task.recurrence === 'daily' ? ' selected' : ''}>Daily</option><option value="weekly"${task.recurrence === 'weekly' ? ' selected' : ''}>Weekly</option><option value="monthly"${task.recurrence === 'monthly' ? ' selected' : ''}>Monthly</option></select></div></div></div><p class="field__error task-form__error" role="alert" hidden></p><div class="modal__footer task-form__footer"><button class="button button--secondary" type="button" data-modal-close>Cancel</button><button class="button button--primary" type="submit">${task.id ? 'Save changes' : 'Add task'}</button></div></form>`;

const emptyMarkup = (message) => `<div class="empty-state empty-state--compact"><div class="empty-state__icon" aria-hidden="true">o</div><h3>No tasks to show</h3><p>${message}</p></div>`;
const taskInput = (form) => {
  const data = new FormData(form);
  return {
    title: String(data.get('title') || '').trim(),
    description: String(data.get('description') || '').trim(),
    subjectId: String(data.get('subjectId') || ''),
    deadline: String(data.get('deadline') || ''),
    priority: String(data.get('priority') || ''),
    status: String(data.get('status') || ''),
    taskType: String(data.get('taskType') || ''),
    recurrence: String(data.get('recurrence') || 'none'),
    estimatedMinutes: data.get('estimatedMinutes') === '' ? NaN : Number(data.get('estimatedMinutes')),
    actualMinutes: data.get('actualMinutes') === '' ? NaN : Number(data.get('actualMinutes')),
  };
};

export const createPlannerView = () => `<div class="page-heading planner-page-heading"><div><p class="eyebrow">FOCUS YOUR SEMESTER</p><h2>Study Planner</h2><p class="text-secondary">Turn your assignments, homework, and revision into a clear next step.</p></div><div class="cluster"><button class="button button--secondary" type="button" data-task-recurring>Recurring tasks</button><button class="button button--primary" type="button" data-task-add><span aria-hidden="true">+</span> Add task</button></div></div><section class="grid grid--four planner-stats" data-planner-stats aria-label="Task statistics"></section><section class="card planner-toolbar" aria-label="Task search and filters"><div class="field planner-search"><label class="field__label" for="task-search">Search tasks</label><input class="input" id="task-search" type="search" placeholder="Search title, description, or subject" data-task-search /></div><div class="field"><label class="field__label" for="task-status-filter">Status</label><div class="select-wrap"><select class="select" id="task-status-filter" data-task-status-filter><option value="all">All statuses</option><option value="pending">Pending</option><option value="in-progress">In Progress</option><option value="completed">Completed</option></select></div></div><div class="field"><label class="field__label" for="task-priority-filter">Priority</label><div class="select-wrap"><select class="select" id="task-priority-filter" data-task-priority-filter><option value="all">All priorities</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></div></div><div class="field"><label class="field__label" for="task-type-filter">Type</label><div class="select-wrap"><select class="select" id="task-type-filter" data-task-type-filter><option value="all">All types</option><option value="assignment">Assignments</option><option value="homework">Homework</option><option value="revision">Revision</option></select></div></div></section><section class="planner-views"><div class="planner-view-tabs" role="tablist" aria-label="Planner views"><button class="button button--secondary planner-view-tab planner-view-tab--active" type="button" data-planner-view="daily" role="tab">Daily</button><button class="button button--secondary planner-view-tab" type="button" data-planner-view="weekly" role="tab">Weekly</button><button class="button button--secondary planner-view-tab" type="button" data-planner-view="monthly" role="tab">Monthly calendar</button></div><div class="card planner-view-content" data-planner-view-content></div></section><section class="card planner-task-table"><div class="card__header"><div class="section-heading"><div><h3>All tasks</h3><p class="text-secondary" data-task-result-count></p></div></div></div><div class="card__body" data-task-table></div></section></div>`;

export const mountPlanner = ({ root, openModal, closeModal, showToast }) => {
  let tasks = readCollection(COLLECTION);
  let subjects = readCollection('subjects');
  const filters = { search: '', status: 'all', priority: 'all', taskType: 'all' };
  let view = 'daily';
  let calendarDate = new Date();

  const filteredTasks = () => tasks.filter((task) => {
    const query = filters.search.toLowerCase();
    const matchesQuery = !query || [task.title, task.description, subjectName(subjects, task.subjectId)].some((value) => String(value || '').toLowerCase().includes(query));
    return matchesQuery && (filters.status === 'all' || task.status === filters.status) && (filters.priority === 'all' || task.priority === filters.priority) && (filters.taskType === 'all' || task.taskType === filters.taskType);
  });

  const renderPlannerContent = () => {
    const result = filteredTasks();
    if (view === 'monthly') {
      const year = calendarDate.getFullYear();
      const month = calendarDate.getMonth();
      const first = new Date(year, month, 1).getDay();
      const days = new Date(year, month + 1, 0).getDate();
      const cells = [];
      for (let index = 0; index < first; index += 1) cells.push('<span class="planner-calendar__cell planner-calendar__cell--muted"></span>');
      for (let day = 1; day <= days; day += 1) {
        const date = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
        const dayTasks = result.filter((task) => task.deadline === date);
        cells.push('<button class="planner-calendar__cell ' + (dayTasks.length ? 'planner-calendar__cell--has-tasks' : '') + '" type="button" data-calendar-date="' + date + '"><strong>' + day + '</strong><small>' + (dayTasks.length ? dayTasks.length + ' task(s)' : '') + '</small></button>');
      }
      root.querySelector('[data-planner-view-content]').innerHTML = '<div class="planner-calendar"><div class="planner-calendar__heading"><button class="button button--ghost button--sm" type="button" data-calendar-prev>Previous</button><h3>' + calendarDate.toLocaleString('en-IN', { month: 'long', year: 'numeric' }) + '</h3><button class="button button--ghost button--sm" type="button" data-calendar-next>Next</button></div><div class="planner-calendar__weekdays"><span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span></div><div class="planner-calendar__grid">' + cells.join('') + '</div></div>';
      return;
    }
    const reference = view === 'daily' ? new Date() : new Date();
    const start = new Date(reference);
    if (view === 'weekly') start.setDate(reference.getDate() - reference.getDay());
    const end = new Date(start);
    if (view === 'weekly') end.setDate(start.getDate() + 6);
    const startKey = start.toISOString().slice(0, 10);
    const endKey = end.toISOString().slice(0, 10);
    const items = result.filter((task) => view === 'daily' ? task.deadline === startKey : task.deadline >= startKey && task.deadline <= endKey);
    root.querySelector('[data-planner-view-content]').innerHTML = items.length ? '<div class="task-card-grid">' + items.map((task) => taskCard(task, subjects)).join('') + '</div>' : emptyMarkup(view === 'daily' ? 'No tasks are due today.' : 'No tasks are due this week.');
  };

  const renderFilteredContent = () => {
    const filtered = filteredTasks();
    root.querySelector('[data-task-result-count]').textContent = filtered.length + ' of ' + tasks.length + ' tasks';
    root.querySelector('[data-task-table]').innerHTML = filtered.length ? taskTable(filtered, subjects) : emptyMarkup(filters.search || filters.status !== 'all' ? 'Try changing your search or filters.' : 'Add a task to begin planning your semester.');
    renderPlannerContent();
  };

  const render = () => {
    root.querySelector('[data-planner-stats]').innerHTML = statsMarkup(tasks);
    root.querySelectorAll('[data-planner-view]').forEach((tab) => { tab.classList.toggle('planner-view-tab--active', tab.dataset.plannerView === view); tab.setAttribute('aria-selected', String(tab.dataset.plannerView === view)); });
    renderFilteredContent();
  };

  const reload = () => { tasks = readCollection(COLLECTION); subjects = readCollection('subjects'); render(); };
  const showFormError = (form, message) => { const error = form.querySelector('.task-form__error'); if (error) { error.hidden = !message; error.textContent = message || ''; } };
  const openTaskForm = (task) => { openModal({ title: task ? 'Edit task' : 'Add task', body: taskFormMarkup(subjects, task) }); document.querySelector('[data-task-form] [name="title"]')?.focus(); };

  const handleClick = (event) => {
    const add = event.target.closest('[data-task-add]');
    const recurring = event.target.closest('[data-task-recurring]');
    const edit = event.target.closest('[data-task-edit]');
    const remove = event.target.closest('[data-task-delete]');
    const complete = event.target.closest('[data-task-complete]');
    const viewTab = event.target.closest('[data-planner-view]');
    const previous = event.target.closest('[data-calendar-prev]');
    const next = event.target.closest('[data-calendar-next]');
    const calendarDateButton = event.target.closest('[data-calendar-date]');
    if (recurring) {
      const recurringTasks = tasks.filter((task) => task.recurrence && task.recurrence !== 'none');
      openModal({ title: 'Recurring tasks', body: recurringTasks.length ? '<ul class="planner-recurring-list">' + recurringTasks.map((task) => '<li><strong>' + escapeHtml(task.title) + '</strong><span>' + labelize(task.recurrence) + ' · next deadline ' + escapeHtml(task.deadline) + '</span></li>').join('') + '</ul>' : '<div class="empty-state empty-state--compact"><div class="empty-state__icon" aria-hidden="true">o</div><h3>No recurring tasks</h3><p>Choose a recurrence rule when creating a task to see it here.</p></div>' });
    }
    if (add) openTaskForm();
    if (edit) { const task = tasks.find((item) => item.id === edit.dataset.taskEdit); if (task) openTaskForm(task); }
    if (remove) { const task = tasks.find((item) => item.id === remove.dataset.taskDelete); if (task) openModal({ title: 'Delete task', body: '<p>Delete <strong>' + escapeHtml(task.title) + '</strong>?</p><p class="text-secondary">This cannot be undone.</p><div class="modal__footer"><button class="button button--secondary" type="button" data-modal-close>Keep task</button><button class="button button--danger" type="button" data-task-confirm-delete="' + escapeHtml(task.id) + '">Delete task</button></div>' }); }
    const confirm = event.target.closest('[data-task-confirm-delete]');
    if (confirm) { try { deleteRecord(COLLECTION, confirm.dataset.taskConfirmDelete); closeModal(); showToast({ message: 'Task deleted.', tone: 'success' }); reload(); } catch (error) { showToast({ message: error instanceof StorageServiceError ? error.message : 'Task could not be deleted.', tone: 'danger' }); } }
    if (complete) { try { updateRecord(COLLECTION, complete.dataset.taskComplete, { status: complete.checked ? 'completed' : 'pending' }); showToast({ message: complete.checked ? 'Task completed.' : 'Task reopened.', tone: 'success' }); reload(); } catch (error) { showToast({ message: error instanceof StorageServiceError ? error.message : 'Task status could not be updated.', tone: 'danger' }); } }
    if (viewTab) { view = viewTab.dataset.plannerView; render(); }
    if (previous) { calendarDate.setMonth(calendarDate.getMonth() - 1); renderPlannerContent(); }
    if (next) { calendarDate.setMonth(calendarDate.getMonth() + 1); renderPlannerContent(); }
    if (calendarDateButton) { view = 'daily'; calendarDate = new Date(calendarDateButton.dataset.calendarDate + 'T00:00:00'); render(); }
  };

  const handleInput = (event) => {
    const target = event.target;
    if (target.matches('[data-task-search]')) { filters.search = target.value; renderFilteredContent(); }
    if (target.matches('[data-task-status-filter]')) { filters.status = target.value; renderFilteredContent(); }
    if (target.matches('[data-task-priority-filter]')) { filters.priority = target.value; renderFilteredContent(); }
    if (target.matches('[data-task-type-filter]')) { filters.taskType = target.value; renderFilteredContent(); }
  };

  const handleSubmit = (event) => {
    const form = event.target.closest('[data-task-form]');
    if (!form) return;
    event.preventDefault();
    const input = taskInput(form);
    const errors = validateTaskInput(input, subjects, tasks, form.dataset.taskId || null);
    showFormError(form, Object.values(errors)[0]);
    if (Object.keys(errors).length) return;
    try {
      if (form.dataset.taskId) updateRecord(COLLECTION, form.dataset.taskId, input);
      else insertRecord(COLLECTION, { ...input, id: generateId('task') });
      closeModal(); showToast({ message: form.dataset.taskId ? 'Task updated.' : 'Task added.', tone: 'success' }); reload();
    } catch (error) { showToast({ message: error instanceof StorageServiceError ? error.message : 'Task could not be saved.', tone: 'danger' }); }
  };

  document.addEventListener('click', handleClick);
  document.addEventListener('input', handleInput);
  document.addEventListener('change', handleInput);
  document.addEventListener('submit', handleSubmit);
  render();
  return () => { document.removeEventListener('click', handleClick); document.removeEventListener('input', handleInput); document.removeEventListener('change', handleInput); document.removeEventListener('submit', handleSubmit); };
};

