import {
  deleteRecord,
  generateId,
  insertRecord,
  readCollection,
  StorageServiceError,
  updateRecord,
} from '../../services/storage.js';
import {
  daysRemaining,
  preparationProgress,
  validateExamInput,
} from './exam-validation.js';

const COLLECTION = 'exams';
const escapeHtml = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
const labelize = (value) => String(value || '').replaceAll('-', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
const subjectName = (subjects, id) => subjects.find((subject) => subject.id === id)?.name || 'Unknown subject';
const countdownLabel = (days) => days === 0 ? 'Today' : days < 0 ? Math.abs(days) + ' days ago' : days + (days === 1 ? ' day' : ' days');
const priorityTone = (priority) => priority === 'high' ? 'danger' : priority === 'medium' ? 'warning' : 'neutral';
const prepTone = (status) => status === 'completed' ? 'success' : status === 'in-progress' ? 'primary' : 'neutral';
const formatDate = (value) => new Date(value + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const checklistFromText = (text) => String(text || '').split(/\r?\n/).map((item) => item.trim()).filter(Boolean).map((text) => ({ id: generateId('revision'), text, completed: false }));
const checklistText = (checklist = []) => checklist.map((item) => item.text).join('\n');

const examFormMarkup = (subjects, exam = {}) => `<form class="exam-form" data-exam-form data-exam-id="${escapeHtml(exam.id || '')}" novalidate><div class="form-grid"><div class="field form-grid__full"><label class="field__label" for="exam-name">Exam name</label><input class="input" id="exam-name" name="name" maxlength="120" required value="${escapeHtml(exam.name)}" placeholder="e.g. Data Structures Final" /></div><div class="field"><label class="field__label" for="exam-subject">Subject</label><div class="select-wrap"><select class="select" id="exam-subject" name="subjectId" required><option value="">Select subject</option>${subjects.map((subject) => '<option value="' + escapeHtml(subject.id) + '"' + (subject.id === exam.subjectId ? ' selected' : '') + '>' + escapeHtml(subject.name) + '</option>').join('')}</select></div></div><div class="field"><label class="field__label" for="exam-date">Exam date</label><input class="input" id="exam-date" name="examDate" type="date" required value="${escapeHtml(exam.examDate)}" /></div><div class="field"><label class="field__label" for="exam-time">Exam time</label><input class="input" id="exam-time" name="examTime" type="time" value="${escapeHtml(exam.examTime)}" /></div><div class="field"><label class="field__label" for="exam-priority">Priority</label><div class="select-wrap"><select class="select" id="exam-priority" name="priority"><option value="high"${exam.priority === 'high' ? ' selected' : ''}>High</option><option value="medium"${!exam.priority || exam.priority === 'medium' ? ' selected' : ''}>Medium</option><option value="low"${exam.priority === 'low' ? ' selected' : ''}>Low</option></select></div></div><div class="field"><label class="field__label" for="exam-preparation">Preparation status</label><div class="select-wrap"><select class="select" id="exam-preparation" name="preparationStatus"><option value="not-started"${!exam.preparationStatus || exam.preparationStatus === 'not-started' ? ' selected' : ''}>Not Started</option><option value="in-progress"${exam.preparationStatus === 'in-progress' ? ' selected' : ''}>In Progress</option><option value="completed"${exam.preparationStatus === 'completed' ? ' selected' : ''}>Completed</option></select></div></div><div class="field form-grid__full"><label class="field__label" for="exam-checklist">Revision checklist <span class="text-secondary">(one item per line)</span></label><textarea class="textarea" id="exam-checklist" name="checklist" placeholder="Review chapter 1&#10;Practice past papers">${escapeHtml(checklistText(exam.checklist))}</textarea></div></div><p class="field__error exam-form__error" role="alert" hidden></p><div class="modal__footer exam-form__footer"><button class="button button--secondary" type="button" data-modal-close>Cancel</button><button class="button button--primary" type="submit">${exam.id ? 'Save changes' : 'Add exam'}</button></div></form>`;

const examCard = (exam, subjects) => {
  const remaining = daysRemaining(exam.examDate);
  const progress = preparationProgress(exam);
  return `<article class="card exam-card ${remaining < 0 ? 'exam-card--past' : ''}"><div class="exam-card__countdown"><strong>${countdownLabel(remaining)}</strong><span>${formatDate(exam.examDate)}${exam.examTime ? ' · ' + escapeHtml(exam.examTime) : ''}</span></div><div class="exam-card__body"><div class="exam-card__topline"><span class="badge badge--${priorityTone(exam.priority)}">${labelize(exam.priority)} priority</span><span class="badge badge--${prepTone(exam.preparationStatus)}">${labelize(exam.preparationStatus)}</span></div><h3>${escapeHtml(exam.name)}</h3><p class="text-secondary">${escapeHtml(subjectName(subjects, exam.subjectId))}</p><div class="exam-card__progress"><div class="exam-card__progress-heading"><span>Preparation</span><strong>${Math.round(progress)}%</strong></div><div class="progress progress--${progress < 100 ? 'warning' : 'success'}"><div class="progress__bar" style="--progress-value: ${progress}%"></div></div></div><div class="exam-card__actions"><button class="button button--secondary button--sm" type="button" data-exam-details="${escapeHtml(exam.id)}">Details</button><button class="button button--ghost button--sm" type="button" data-exam-edit="${escapeHtml(exam.id)}">Edit</button><button class="button button--ghost button--sm" type="button" data-exam-delete="${escapeHtml(exam.id)}">Delete</button></div></div></article>`;
};

const calendarMarkup = (exams, selectedMonth) => {
  const year = selectedMonth.getFullYear();
  const month = selectedMonth.getMonth();
  const first = new Date(year, month, 1).getDay();
  const total = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let index = 0; index < first; index += 1) cells.push('<span class="exam-calendar__cell exam-calendar__cell--muted"></span>');
  for (let day = 1; day <= total; day += 1) {
    const date = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
    const count = exams.filter((exam) => exam.examDate === date).length;
    cells.push('<button class="exam-calendar__cell ' + (count ? 'exam-calendar__cell--has-exam' : '') + '" type="button" data-exam-calendar-date="' + date + '"><strong>' + day + '</strong><small>' + (count ? count + ' exam' + (count > 1 ? 's' : '') : '') + '</small></button>');
  }
  return '<div class="exam-calendar"><div class="exam-calendar__heading"><button class="button button--ghost button--sm" type="button" data-exam-month-prev>Previous</button><h3>' + selectedMonth.toLocaleString('en-IN', { month: 'long', year: 'numeric' }) + '</h3><button class="button button--ghost button--sm" type="button" data-exam-month-next>Next</button></div><div class="exam-calendar__weekdays"><span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span></div><div class="exam-calendar__grid">' + cells.join('') + '</div></div>';
};

const detailsMarkup = (exam, subjects) => {
  const progress = preparationProgress(exam);
  const checklist = Array.isArray(exam.checklist) ? exam.checklist : [];
  return `<div class="exam-details"><div class="exam-details__hero"><div><p class="eyebrow">${escapeHtml(subjectName(subjects, exam.subjectId))}</p><h3>${escapeHtml(exam.name)}</h3><p class="text-secondary">${formatDate(exam.examDate)}${exam.examTime ? ' · ' + escapeHtml(exam.examTime) : ''} · ${countdownLabel(daysRemaining(exam.examDate))}</p></div></div><div class="exam-details__progress"><div class="exam-card__progress-heading"><span>Preparation progress</span><strong>${Math.round(progress)}%</strong></div><div class="progress progress--${progress === 100 ? 'success' : 'warning'}"><div class="progress__bar" style="--progress-value: ${progress}%"></div></div></div><h4>Revision checklist</h4><div class="exam-checklist">${checklist.length ? checklist.map((item) => '<label class="exam-checklist__item"><input type="checkbox" data-exam-check="' + escapeHtml(item.id) + '" data-exam-id="' + escapeHtml(exam.id) + '"' + (item.completed ? ' checked' : '') + ' /><span>' + escapeHtml(item.text) + '</span></label>').join('') : '<p class="text-secondary">No checklist items yet. Add them from Edit exam.</p>'}</div><div class="modal__footer"><button class="button button--secondary" type="button" data-modal-close>Close</button><button class="button button--primary" type="button" data-exam-edit="${escapeHtml(exam.id)}">Edit exam</button></div></div>`;
};

export const createExamsView = () => `<div class="page-heading exams-page-heading"><div><p class="eyebrow">PREPARE WITH CONFIDENCE</p><h2>Exam Countdown</h2><p class="text-secondary">See what is coming, measure your preparation, and keep revision moving.</p></div><button class="button button--primary" type="button" data-exam-add><span aria-hidden="true">+</span> Add exam</button></div><section class="grid grid--four exam-stats" data-exam-stats aria-label="Exam statistics"></section><section class="card exam-timeline-card"><div class="card__header"><h3>Upcoming exams</h3><p class="text-secondary">Sorted by date, with today clearly marked.</p></div><div class="card__body" data-exam-upcoming></div></section><section class="grid grid--two exam-secondary-grid"><article class="card"><div class="card__header"><h3>Exam calendar</h3></div><div class="card__body" data-exam-calendar></div></article><article class="card"><div class="card__header"><h3>Completed exams</h3><p class="text-secondary">Past exam dates stay available for reference.</p></div><div class="card__body" data-exam-completed></div></article></section>`;

const inputFromForm = (form, existing = {}) => {
  const data = new FormData(form);
  const checklist = checklistFromText(data.get('checklist'));
  const oldChecklist = Array.isArray(existing.checklist) ? existing.checklist : [];
  const preserved = checklist.map((item) => {
    const old = oldChecklist.find((candidate) => candidate.text === item.text);
    return old ? { ...item, id: old.id, completed: old.completed } : item;
  });
  return { name: String(data.get('name') || '').trim(), subjectId: String(data.get('subjectId') || ''), examDate: String(data.get('examDate') || ''), examTime: String(data.get('examTime') || ''), priority: String(data.get('priority') || ''), preparationStatus: String(data.get('preparationStatus') || ''), checklist: preserved };
};

export const mountExams = ({ root, openModal, closeModal, showToast }) => {
  let exams = readCollection(COLLECTION);
  let subjects = readCollection('subjects');
  let selectedMonth = new Date();

  const render = () => {
    const datedExams = exams.filter((exam) => daysRemaining(exam.examDate) !== null);
    const upcoming = datedExams.filter((exam) => daysRemaining(exam.examDate) >= 0).sort((a, b) => String(a.examDate).localeCompare(String(b.examDate)));
    const completed = datedExams.filter((exam) => daysRemaining(exam.examDate) < 0).sort((a, b) => String(b.examDate).localeCompare(String(a.examDate)));
    const stats = [
      ['Total exams', exams.length, 'Across your semester'],
      ['Upcoming', upcoming.length, 'Including today'],
      ['Completed exams', completed.length, 'Past dates'],
      ['Preparation', exams.length ? Math.round(exams.reduce((sum, exam) => sum + preparationProgress(exam), 0) / exams.length) + '%' : '0%', 'Average checklist progress'],
    ];
    root.querySelector('[data-exam-stats]').innerHTML = stats.map(([label, value, meta]) => '<article class="card metric-card exam-stat"><p class="metric-card__label">' + label + '</p><strong class="metric-card__value">' + value + '</strong><p class="metric-card__meta">' + meta + '</p></article>').join('');
    root.querySelector('[data-exam-upcoming]').innerHTML = upcoming.length ? '<div class="exam-card-grid">' + upcoming.map((exam) => examCard(exam, subjects)).join('') + '</div>' : '<div class="empty-state empty-state--compact"><div class="empty-state__icon" aria-hidden="true">o</div><h3>No upcoming exams</h3><p>Add an exam to start your countdown.</p></div>';
    root.querySelector('[data-exam-completed]').innerHTML = completed.length ? '<div class="exam-card-grid exam-card-grid--compact">' + completed.map((exam) => examCard(exam, subjects)).join('') + '</div>' : '<div class="empty-state empty-state--compact"><div class="empty-state__icon" aria-hidden="true">o</div><h3>No completed exams</h3><p>Past exam dates will appear here.</p></div>';
    root.querySelector('[data-exam-calendar]').innerHTML = calendarMarkup(exams, selectedMonth);
  };

  const reload = () => { exams = readCollection(COLLECTION); subjects = readCollection('subjects'); render(); };
  const showError = (form, message) => { const element = form.querySelector('.exam-form__error'); if (element) { element.hidden = !message; element.textContent = message || ''; } };
  const openForm = (exam) => { openModal({ title: exam ? 'Edit exam' : 'Add exam', body: examFormMarkup(subjects, exam) }); document.querySelector('[data-exam-form] [name="name"]')?.focus(); };

  const handleClick = (event) => {
    const add = event.target.closest('[data-exam-add]');
    const edit = event.target.closest('[data-exam-edit]');
    const details = event.target.closest('[data-exam-details]');
    const remove = event.target.closest('[data-exam-delete]');
    const confirm = event.target.closest('[data-exam-confirm-delete]');
    const calendarDate = event.target.closest('[data-exam-calendar-date]');
    if (add) openForm();
    if (edit) { const exam = exams.find((item) => item.id === edit.dataset.examEdit); if (exam) openForm(exam); }
    if (details) { const exam = exams.find((item) => item.id === details.dataset.examDetails); if (exam) openModal({ title: 'Exam details', body: detailsMarkup(exam, subjects) }); }
    if (remove) { const exam = exams.find((item) => item.id === remove.dataset.examDelete); if (exam) openModal({ title: 'Delete exam', body: '<p>Delete <strong>' + escapeHtml(exam.name) + '</strong>?</p><p class="text-secondary">Its revision checklist will be removed too.</p><div class="modal__footer"><button class="button button--secondary" type="button" data-modal-close>Keep exam</button><button class="button button--danger" type="button" data-exam-confirm-delete="' + escapeHtml(exam.id) + '">Delete exam</button></div>' }); }
    if (confirm) { try { deleteRecord(COLLECTION, confirm.dataset.examConfirmDelete); closeModal(); showToast({ message: 'Exam deleted.', tone: 'success' }); reload(); } catch (error) { showToast({ message: error instanceof StorageServiceError ? error.message : 'Exam could not be deleted.', tone: 'danger' }); } }
    if (calendarDate) { const exam = exams.find((item) => item.examDate === calendarDate.dataset.examCalendarDate); if (exam) openModal({ title: 'Exam details', body: detailsMarkup(exam, subjects) }); }
    const check = event.target.closest('[data-exam-check]');
    if (check) {
      const exam = exams.find((item) => item.id === check.dataset.examId);
      if (!exam) return;
      const checklist = (exam.checklist || []).map((item) => item.id === check.dataset.examCheck ? { ...item, completed: check.checked } : item);
      try { updateRecord(COLLECTION, exam.id, { checklist }); closeModal(); showToast({ message: 'Revision checklist updated.', tone: 'success' }); reload(); } catch (error) { showToast({ message: error instanceof StorageServiceError ? error.message : 'Checklist could not be updated.', tone: 'danger' }); }
    }
    if (event.target.closest('[data-exam-month-prev]')) { selectedMonth.setMonth(selectedMonth.getMonth() - 1); render(); }
    if (event.target.closest('[data-exam-month-next]')) { selectedMonth.setMonth(selectedMonth.getMonth() + 1); render(); }
  };

  const handleSubmit = (event) => {
    const form = event.target.closest('[data-exam-form]');
    if (!form) return;
    event.preventDefault();
    const existing = exams.find((exam) => exam.id === form.dataset.examId) || {};
    const input = inputFromForm(form, existing);
    const errors = validateExamInput(input, subjects);
    showError(form, Object.values(errors)[0]);
    if (Object.keys(errors).length) return;
    try {
      if (form.dataset.examId) updateRecord(COLLECTION, form.dataset.examId, input);
      else insertRecord(COLLECTION, { ...input, id: generateId('exam') });
      closeModal(); showToast({ message: form.dataset.examId ? 'Exam updated.' : 'Exam added.', tone: 'success' }); reload();
    } catch (error) { showToast({ message: error instanceof StorageServiceError ? error.message : 'Exam could not be saved.', tone: 'danger' }); }
  };

  document.addEventListener('click', handleClick);
  document.addEventListener('submit', handleSubmit);
  render();
  return () => { document.removeEventListener('click', handleClick); document.removeEventListener('submit', handleSubmit); };
};

