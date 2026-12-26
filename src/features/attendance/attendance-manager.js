import {
  deleteRecord,
  generateId,
  insertRecord,
  readApplicationData,
  readCollection,
  saveApplicationData,
  StorageServiceError,
  updateRecord,
  updateCollection,
} from '../../services/storage.js';
import { ATTENDANCE_STATUSES, getAttendanceStatusLabel, summarizeAttendanceRecords } from './attendance-calculations.js';
import { formatIsoDate } from '../../utils/dates.js';

const COLLECTION = 'attendanceRecords';
const DEFAULT_TARGET = 75;
const today = () => formatIsoDate();
const escapeHtml = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(value + 'T00:00:00Z').getTime());
const percent = (value) => Number(value).toFixed(2).replace(/\.00$/, '');
const tone = (status) => ({ present: 'success', absent: 'danger', cancelled: 'warning' }[status] || 'neutral');
const readTarget = () => {
  const value = Number(readApplicationData().settings?.attendanceTarget);
  return Number.isFinite(value) && value >= 1 && value <= 100 ? value : DEFAULT_TARGET;
};
const getSubject = (subjects, id) => subjects.find((subject) => subject.id === id);
const subjectLabel = (subjects, id) => getSubject(subjects, id)?.name || 'Unknown subject';
const isValidRecord = (record, subjects) => Boolean(record && typeof record.id === 'string' && subjects.some((subject) => subject.id === record.subjectId) && validDate(record.date) && ATTENDANCE_STATUSES.includes(record.status));

const statsMarkup = (summary) => [
  ['Overall attendance', percent(summary.percentage) + '%', summary.eligible ? summary.attended + ' attended of ' + summary.eligible + ' eligible' : 'No eligible lectures yet'],
  ['Attendance target', percent(summary.target) + '%', 'Your configured minimum'],
  ['Safe absences', summary.safeAbsences, summary.safeAbsences ? 'Before reaching your target' : 'At the attendance limit'],
  ['Present needed', summary.requiredPresent === Infinity ? 'Impossible' : summary.requiredPresent, summary.requiredPresent === Infinity ? '100% target cannot recover' : 'Consecutive lectures to reach target'],
].map(([label, value, meta]) => `<article class="card metric-card attendance-stat"><p class="metric-card__label">${label}</p><strong class="metric-card__value">${value}</strong><p class="metric-card__meta">${meta}</p></article>`).join('');

const historyMarkup = (subjects, records) => {
  const sorted = [...records].sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.updatedAt).localeCompare(String(a.updatedAt)));
  if (!sorted.length) return '<div class="empty-state empty-state--compact"><div class="empty-state__icon" aria-hidden="true">o</div><h3>No attendance history</h3><p>Mark your first lecture to begin tracking attendance.</p></div>';
  return `<div class="table-wrap"><table class="table attendance-table"><caption class="visually-hidden">Attendance history</caption><thead><tr><th>Date</th><th>Subject</th><th>Slot</th><th>Status</th><th><span class="visually-hidden">Actions</span></th></tr></thead><tbody>${sorted.map((record) => `<tr><td>${escapeHtml(record.date)}</td><td>${escapeHtml(subjectLabel(subjects, record.subjectId))}</td><td>${escapeHtml(record.slot || '-')}</td><td><span class="badge badge--${tone(record.status)}">${getAttendanceStatusLabel(record.status)}</span></td><td><div class="table-actions"><button class="button button--ghost button--sm" type="button" data-attendance-edit="${escapeHtml(record.id)}">Edit</button><button class="button button--ghost button--sm" type="button" data-attendance-delete="${escapeHtml(record.id)}">Delete</button></div></td></tr>`).join('')}</tbody></table></div>`;
};

const breakdownMarkup = (subjects, records, target) => subjects.length ? subjects.map((subject) => {
  const summary = summarizeAttendanceRecords(records.filter((record) => record.subjectId === subject.id), target);
  return `<article class="attendance-subject-row"><div class="attendance-subject-row__title"><span class="subject-color-dot" style="background-color: ${escapeHtml(subject.color || '#2563EB')}"></span><div><strong>${escapeHtml(subject.name)}</strong><small>Semester ${escapeHtml(subject.semester)}</small></div></div><div class="attendance-subject-row__bar"><div class="progress progress--${summary.percentage < summary.target ? 'danger' : 'success'}"><div class="progress__bar" style="--progress-value: ${Math.min(100, summary.percentage)}%"></div></div><span>${percent(summary.percentage)}% <small>${summary.attended}/${summary.eligible}</small></span></div></article>`;
}).join('') : '<div class="empty-state empty-state--compact"><div class="empty-state__icon" aria-hidden="true">o</div><h3>Add subjects first</h3><p>Attendance is connected to Subject Manager.</p><a class="button button--secondary button--sm" href="/subjects" data-route="/subjects">Open Subjects</a></div>';

const calendarMarkup = (records, subjects) => {
  const date = new Date();
  const year = date.getFullYear();
  const month = date.getMonth();
  const first = new Date(year, month, 1).getDay();
  const totalDays = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let index = 0; index < first; index += 1) cells.push('<span class="attendance-calendar__day attendance-calendar__day--muted"></span>');
  for (let day = 1; day <= totalDays; day += 1) {
    const key = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
    const count = records.filter((record) => record.date === key && isValidRecord(record, subjects)).length;
    cells.push('<span class="attendance-calendar__day ' + (count ? 'attendance-calendar__day--has-data' : '') + '" title="' + (count ? count + ' lecture(s)' : 'No lectures') + '">' + day + '</span>');
  }
  return '<div class="attendance-calendar"><div class="attendance-calendar__heading"><strong>' + date.toLocaleString('en-IN', { month: 'long', year: 'numeric' }) + '</strong><span>Current month</span></div><div class="attendance-calendar__weekdays"><span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span></div><div class="attendance-calendar__grid">' + cells.join('') + '</div></div>';
};

const subjectOptions = (subjects, selected = '') => subjects.length
  ? subjects.map((subject) => '<option value="' + escapeHtml(subject.id) + '"' + (subject.id === selected ? ' selected' : '') + '>' + escapeHtml(subject.name) + ' (Sem ' + escapeHtml(subject.semester) + ')</option>').join('')
  : '<option value="">Add a subject first</option>';

const attendanceFormMarkup = (subjects, record = {}) => `<form class="attendance-form" data-attendance-form data-record-id="${escapeHtml(record.id || '')}" novalidate><div class="form-grid"><div class="field form-grid__full"><label class="field__label" for="attendance-subject">Subject</label><div class="select-wrap"><select class="select" id="attendance-subject" name="subjectId" required><option value="">Select subject</option>${subjectOptions(subjects, record.subjectId)}</select></div></div><div class="field"><label class="field__label" for="attendance-date">Date</label><input class="input" id="attendance-date" name="date" type="date" value="${escapeHtml(record.date || today())}" required /></div><div class="field"><label class="field__label" for="attendance-status">Status</label><div class="select-wrap"><select class="select" id="attendance-status" name="status"><option value="present"${record.status === 'present' || !record.status ? ' selected' : ''}>Present</option><option value="absent"${record.status === 'absent' ? ' selected' : ''}>Absent</option><option value="cancelled"${record.status === 'cancelled' ? ' selected' : ''}>Cancelled</option></select></div></div><div class="field form-grid__full"><label class="field__label" for="attendance-slot">Lecture time or slot <span class="text-secondary">(optional)</span></label><input class="input" id="attendance-slot" name="slot" maxlength="50" value="${escapeHtml(record.slot || '')}" placeholder="e.g. 10:00 AM or Lecture 2" /></div></div><p class="field__error attendance-form__error" role="alert" hidden></p><div class="modal__footer attendance-form__footer"><button class="button button--secondary" type="button" data-modal-close>Cancel</button><button class="button button--primary" type="submit">${record.id ? 'Save changes' : 'Save attendance'}</button></div></form>`;

const bulkFormMarkup = (subjects) => `<form class="attendance-form" data-bulk-form novalidate><p class="text-secondary">Enter one ISO date per line. All dates use the selected subject, status, and optional slot.</p><div class="form-grid"><div class="field form-grid__full"><label class="field__label" for="bulk-subject">Subject</label><div class="select-wrap"><select class="select" id="bulk-subject" name="subjectId" required><option value="">Select subject</option>${subjectOptions(subjects)}</select></div></div><div class="field"><label class="field__label" for="bulk-status">Status</label><div class="select-wrap"><select class="select" id="bulk-status" name="status"><option value="present">Present</option><option value="absent">Absent</option><option value="cancelled">Cancelled</option></select></div></div><div class="field"><label class="field__label" for="bulk-slot">Lecture slot</label><input class="input" id="bulk-slot" name="slot" maxlength="50" placeholder="Optional" /></div><div class="field form-grid__full"><label class="field__label" for="bulk-dates">Dates</label><textarea class="textarea" id="bulk-dates" name="dates" required placeholder="2026-01-05&#10;2026-01-07"></textarea></div></div><p class="field__error bulk-form__error" role="alert" hidden></p><div class="modal__footer"><button class="button button--secondary" type="button" data-modal-close>Cancel</button><button class="button button--primary" type="submit">Add attendance</button></div></form>`;

export const createAttendanceView = () => `<div class="page-heading attendance-page-heading"><div><p class="eyebrow">ACADEMIC HEALTH</p><h2>Attendance</h2><p class="text-secondary">Track every lecture and know where you stand before your next class.</p></div><div class="cluster"><button class="button button--secondary" type="button" data-attendance-bulk>Bulk attendance</button><button class="button button--primary" type="button" data-attendance-add>Mark attendance</button></div></div><section class="grid grid--four attendance-stats" data-attendance-stats aria-label="Attendance statistics"></section><section class="card attendance-progress-card" data-attendance-progress></section><section class="grid grid--two attendance-secondary-grid"><article class="card"><div class="card__header"><div class="section-heading"><div><h3>Subject-wise attendance</h3><p class="text-secondary">Weighted by eligible lectures.</p></div><button class="button button--ghost button--sm" type="button" data-attendance-target>Set target</button></div></div><div class="card__body attendance-breakdown" data-attendance-breakdown></div></article><article class="card"><div class="card__body" data-attendance-calendar></div></article></section><section class="card attendance-history-card"><div class="card__header"><div class="section-heading"><div><h3>Attendance history</h3><p class="text-secondary">Review and correct individual lecture records.</p></div><div class="cluster"><div class="select-wrap"><select class="select select--compact" data-attendance-subject-filter aria-label="Filter history by subject"><option value="all">All subjects</option></select></div><button class="button button--secondary button--sm" type="button" data-attendance-report>Download report</button></div></div><div class="card__body" data-attendance-history></div></section>`;

const validateInput = (input, subjects) => {
  const errors = {};
  if (!subjects.some((subject) => subject.id === input.subjectId)) errors.subjectId = 'Select a valid subject.';
  if (!validDate(input.date)) errors.date = 'Enter a valid date.';
  if (!ATTENDANCE_STATUSES.includes(input.status)) errors.status = 'Select a valid status.';
  if (input.slot.length > 50) errors.slot = 'Lecture slot must be 50 characters or fewer.';
  return errors;
};
const recordInput = (form) => {
  const data = new FormData(form);
  return { subjectId: String(data.get('subjectId') || ''), date: String(data.get('date') || ''), status: String(data.get('status') || ''), slot: String(data.get('slot') || '').trim() };
};
const showError = (form, message) => {
  const element = form.querySelector('.attendance-form__error, .bulk-form__error');
  if (element) { element.hidden = !message; element.textContent = message || ''; }
};

export const mountAttendance = ({ root, openModal, closeModal, showToast }) => {
  let subjects = readCollection('subjects');
  let records = readCollection(COLLECTION);
  const filters = { subjectId: 'all' };

  const render = () => {
    const target = readTarget();
    const valid = records.filter((record) => isValidRecord(record, subjects));
    const summary = summarizeAttendanceRecords(valid, target);
    summary.invalidRecords = records.length - valid.length;
    root.querySelector('[data-attendance-stats]').innerHTML = statsMarkup(summary);
    const progress = Math.min(100, Math.max(0, summary.percentage));
    root.querySelector('[data-attendance-progress]').innerHTML = '<div class="attendance-progress"><div class="attendance-progress__heading"><strong>Overall progress</strong><span>' + percent(summary.percentage) + '% / ' + percent(summary.target) + '% target</span></div><div class="progress progress--' + (summary.percentage < summary.target && summary.eligible ? 'danger' : 'success') + '" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + progress + '"><div class="progress__bar" style="--progress-value: ' + progress + '%"></div></div></div>' + (summary.invalidRecords ? '<p class="attendance-warning" role="alert">Some saved records could not be included because they are invalid.</p>' : summary.percentage < summary.target && summary.eligible ? '<p class="attendance-warning" role="status">Attendance is below your target. Prioritize consecutive present lectures.</p>' : '');
    root.querySelector('[data-attendance-breakdown]').innerHTML = breakdownMarkup(subjects, valid, target);
    root.querySelector('[data-attendance-calendar]').innerHTML = calendarMarkup(valid, subjects);
    const filter = root.querySelector('[data-attendance-subject-filter]');
    filter.innerHTML = '<option value="all">All subjects</option>' + subjects.map((subject) => '<option value="' + escapeHtml(subject.id) + '"' + (filters.subjectId === subject.id ? ' selected' : '') + '>' + escapeHtml(subject.name) + '</option>').join('');
    const filtered = filters.subjectId === 'all' ? records : records.filter((record) => record.subjectId === filters.subjectId);
    root.querySelector('[data-attendance-history]').innerHTML = historyMarkup(subjects, filtered);
  };

  const reload = () => { subjects = readCollection('subjects'); records = readCollection(COLLECTION); render(); };
  const openRecordForm = (record) => { openModal({ title: record ? 'Edit attendance' : 'Mark attendance', body: attendanceFormMarkup(subjects, record) }); document.querySelector('[data-attendance-form] [name="subjectId"]')?.focus(); };

  const handleClick = (event) => {
    const add = event.target.closest('[data-attendance-add]');
    const bulk = event.target.closest('[data-attendance-bulk]');
    const edit = event.target.closest('[data-attendance-edit]');
    const remove = event.target.closest('[data-attendance-delete]');
    const confirm = event.target.closest('[data-attendance-confirm-delete]');
    if (add) openRecordForm();
    if (bulk) openModal({ title: 'Bulk attendance', body: bulkFormMarkup(subjects) });
    if (edit) { const record = records.find((item) => item.id === edit.dataset.attendanceEdit); if (record) openRecordForm(record); }
    if (remove) { const record = records.find((item) => item.id === remove.dataset.attendanceDelete); if (record) openModal({ title: 'Delete attendance', body: '<p>Delete this attendance record?</p><p class="text-secondary">This cannot be undone.</p><div class="modal__footer"><button class="button button--secondary" type="button" data-modal-close>Keep record</button><button class="button button--danger" type="button" data-attendance-confirm-delete="' + escapeHtml(record.id) + '">Delete record</button></div>' }); }
    if (confirm) {
      try { deleteRecord(COLLECTION, confirm.dataset.attendanceConfirmDelete); closeModal(); showToast({ message: 'Attendance record deleted.', tone: 'success' }); reload(); }
      catch (error) { showToast({ message: error instanceof StorageServiceError ? error.message : 'Attendance record could not be deleted.', tone: 'danger' }); }
    }
    if (event.target.closest('[data-attendance-target]')) openModal({ title: 'Attendance target', body: '<form class="attendance-target-form" data-attendance-target-form><div class="field"><label class="field__label" for="attendance-target-input">Target percentage</label><input class="input" id="attendance-target-input" name="target" type="number" min="1" max="100" step="0.01" value="' + readTarget() + '" required /><p class="field__hint">Use a value between 1 and 100.</p></div><div class="modal__footer"><button class="button button--secondary" type="button" data-modal-close>Cancel</button><button class="button button--primary" type="submit">Save target</button></div></form>' });
    if (event.target.closest('[data-attendance-report]')) {
      const rows = records.map((record) => [record.date, subjectLabel(subjects, record.subjectId), record.slot || '', record.status]);
      const csv = [['Date', 'Subject', 'Slot', 'Status'], ...rows].map((row) => row.map((value) => '"' + String(value).replaceAll('"', '""') + '"').join(',')).join('\\n');
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a'); link.href = url; link.download = 'classly-attendance-report.csv'; link.click(); URL.revokeObjectURL(url);
      showToast({ message: 'Attendance report downloaded.', tone: 'success' });
    }
  };

  const handleSubmit = (event) => {
    const form = event.target.closest('[data-attendance-form]');
    const targetForm = event.target.closest('[data-attendance-target-form]');
    const bulkForm = event.target.closest('[data-bulk-form]');
    if (form) {
      event.preventDefault();
      const input = recordInput(form);
      const errors = validateInput(input, subjects);
      showError(form, Object.values(errors)[0]);
      if (Object.keys(errors).length) return;
      try {
        if (form.dataset.recordId) updateRecord(COLLECTION, form.dataset.recordId, input);
        else insertRecord(COLLECTION, { ...input, id: generateId('attendance') });
        closeModal(); showToast({ message: 'Attendance saved.', tone: 'success' }); reload();
      } catch (error) { showToast({ message: error instanceof StorageServiceError ? error.message : 'Attendance could not be saved.', tone: 'danger' }); }
    }
    if (targetForm) {
      event.preventDefault();
      const target = Number(new FormData(targetForm).get('target'));
      if (!Number.isFinite(target) || target < 1 || target > 100) { showToast({ message: 'Target must be between 1 and 100.', tone: 'danger' }); return; }
      try { const data = readApplicationData(); data.settings = { ...data.settings, attendanceTarget: target }; saveApplicationData(data); closeModal(); showToast({ message: 'Attendance target updated.', tone: 'success' }); reload(); }
      catch (error) { showToast({ message: error instanceof StorageServiceError ? error.message : 'Target could not be saved.', tone: 'danger' }); }
    }
    if (bulkForm) {
      event.preventDefault();
      const data = new FormData(bulkForm);
      const subjectId = String(data.get('subjectId') || '');
      const status = String(data.get('status') || '');
      const slot = String(data.get('slot') || '').trim();
      const dates = String(data.get('dates') || '').split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
      const errors = validateInput({ subjectId, date: dates[0] || '', status, slot }, subjects);
      if (!dates.length) errors.dates = 'Enter at least one date.';
      if (dates.some((value) => !validDate(value))) errors.dates = 'Every date must use YYYY-MM-DD format.';
      if (Object.keys(errors).length) { showError(bulkForm, Object.values(errors)[0]); return; }
      try { const existing = readCollection(COLLECTION); const timestamp = new Date().toISOString(); updateCollection(COLLECTION, [...existing, ...dates.map((date) => ({ id: generateId('attendance'), subjectId, date, status, slot, createdAt: timestamp, updatedAt: timestamp }))]); closeModal(); showToast({ message: dates.length + ' attendance records added.', tone: 'success' }); reload(); }
      catch (error) { showToast({ message: error instanceof StorageServiceError ? error.message : 'Bulk attendance could not be saved.', tone: 'danger' }); }
    }
  };

  const handleChange = (event) => { if (event.target.matches('[data-attendance-subject-filter]')) { filters.subjectId = event.target.value; render(); } };
  document.addEventListener('click', handleClick);
  document.addEventListener('submit', handleSubmit);
  root.addEventListener('change', handleChange);
  render();

  return () => { document.removeEventListener('click', handleClick); document.removeEventListener('submit', handleSubmit); root.removeEventListener('change', handleChange); };
};

