import {
  deleteRecord,
  generateId,
  insertRecord,
  readCollection,
  StorageServiceError,
  updateRecord,
} from '../../services/storage.js';
import {
  DAY_KEYS,
  DAY_LABELS,
  findFreePeriods,
  getTodayDayKey,
  validateTimetableEntry,
} from './timetable-validation.js';

const COLLECTION = 'timetableEntries';
const escapeHtml = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
const subjectName = (subjects, id) => subjects.find((subject) => subject.id === id)?.name || 'Unknown subject';
const timeLabel = (value) => value || '--:--';

const lectureFormMarkup = (subjects, entry = {}) => `<form class="lecture-form" data-lecture-form data-lecture-id="${escapeHtml(entry.id || '')}" novalidate><div class="form-grid"><div class="field form-grid__full"><label class="field__label" for="lecture-subject">Subject</label><div class="select-wrap"><select class="select" id="lecture-subject" name="subjectId" required><option value="">Select subject</option>${subjects.map((subject) => '<option value="' + escapeHtml(subject.id) + '"' + (subject.id === entry.subjectId ? ' selected' : '') + '>' + escapeHtml(subject.name) + '</option>').join('')}</select></div></div><div class="field"><label class="field__label" for="lecture-day">Day</label><div class="select-wrap"><select class="select" id="lecture-day" name="day" required>${DAY_KEYS.map((day) => '<option value="' + day + '"' + (day === entry.day ? ' selected' : '') + '>' + DAY_LABELS[day] + '</option>').join('')}</select></div></div><div class="field"><label class="field__label" for="lecture-start">Start time</label><input class="input" id="lecture-start" name="startTime" type="time" required value="${escapeHtml(entry.startTime)}" /></div><div class="field"><label class="field__label" for="lecture-end">End time</label><input class="input" id="lecture-end" name="endTime" type="time" required value="${escapeHtml(entry.endTime)}" /></div><div class="field"><label class="field__label" for="lecture-faculty">Faculty name</label><input class="input" id="lecture-faculty" name="facultyName" maxlength="100" value="${escapeHtml(entry.facultyName)}" placeholder="Optional" /></div><div class="field"><label class="field__label" for="lecture-room">Classroom</label><input class="input" id="lecture-room" name="classroom" maxlength="80" value="${escapeHtml(entry.classroom)}" placeholder="e.g. B-204" /></div><div class="field form-grid__full lecture-cancelled-field"><label class="checkbox-field"><input type="checkbox" name="cancelled"${entry.cancelled ? ' checked' : ''} /><span>Mark this lecture as cancelled</span></label></div></div><p class="field__error lecture-form__error" role="alert" hidden></p><div class="modal__footer lecture-form__footer"><button class="button button--secondary" type="button" data-modal-close>Cancel</button><button class="button button--primary" type="submit">${entry.id ? 'Save changes' : 'Add lecture'}</button></div></form>`;

const lectureCard = (entry, subjects, today) => `<article class="lecture-card ${entry.cancelled ? 'lecture-card--cancelled' : ''}${entry.day === today ? ' lecture-card--today' : ''}"><div class="lecture-card__time"><strong>${timeLabel(entry.startTime)}</strong><span>${timeLabel(entry.endTime)}</span></div><div class="lecture-card__content"><div class="lecture-card__topline"><span class="subject-color-dot"></span><h4>${escapeHtml(subjectName(subjects, entry.subjectId))}</h4>${entry.cancelled ? '<span class="badge badge--danger">Cancelled</span>' : ''}</div><p>${escapeHtml(entry.facultyName || 'Faculty not assigned')} · ${escapeHtml(entry.classroom || 'Room not assigned')}</p><div class="lecture-card__actions"><button class="button button--ghost button--sm" type="button" data-lecture-edit="${escapeHtml(entry.id)}">Edit</button><button class="button button--ghost button--sm" type="button" data-lecture-delete="${escapeHtml(entry.id)}">Delete</button></div></div></article>`;

const dayColumn = (day, entries, subjects, today) => {
  const dayEntries = entries.filter((entry) => entry.day === day).sort((a, b) => a.startTime.localeCompare(b.startTime));
  const free = findFreePeriods(entries, day);
  return `<section class="timetable-day ${day === today ? 'timetable-day--today' : ''}" aria-labelledby="timetable-${day}"><header class="timetable-day__header"><div><h3 id="timetable-${day}">${DAY_LABELS[day]}</h3>${day === today ? '<span class="badge badge--primary">Today</span>' : ''}</div><span>${dayEntries.length} lecture${dayEntries.length === 1 ? '' : 's'}</span></header><div class="timetable-day__entries">${dayEntries.length ? dayEntries.map((entry) => lectureCard(entry, subjects, today)).join('') : '<div class="timetable-empty">No lectures</div>'}</div><details class="free-periods"><summary>Free periods</summary><div>${free.length ? free.map((period) => '<span>' + period.startTime + ' - ' + period.endTime + '</span>').join('') : '<span>No open periods in the 08:00-18:00 window.</span>'}</div></details></section>`;
};

const entryInput = (form) => {
  const data = new FormData(form);
  return {
    subjectId: String(data.get('subjectId') || ''),
    day: String(data.get('day') || ''),
    startTime: String(data.get('startTime') || ''),
    endTime: String(data.get('endTime') || ''),
    facultyName: String(data.get('facultyName') || '').trim(),
    classroom: String(data.get('classroom') || '').trim(),
    cancelled: data.get('cancelled') === 'on',
  };
};

export const createTimetableView = () => `<div class="page-heading timetable-page-heading"><div><p class="eyebrow">YOUR WEEK AT A GLANCE</p><h2>Timetable</h2><p class="text-secondary">Build a clear weekly rhythm and spot free periods before they disappear.</p></div><button class="button button--primary" type="button" data-lecture-add><span aria-hidden="true">+</span> Add lecture</button></div><section class="card timetable-toolbar"><div><strong>Weekly timetable</strong><p class="text-secondary">Monday to Sunday</p></div><button class="button button--secondary button--sm" type="button" data-today-schedule>Jump to today</button></section><section class="timetable-grid" data-timetable-grid></section>`;

export const mountTimetable = ({ root, openModal, closeModal, showToast }) => {
  let entries = readCollection(COLLECTION);
  let subjects = readCollection('subjects');
  const today = getTodayDayKey();

  const render = () => {
    root.querySelector('[data-timetable-grid]').innerHTML = DAY_KEYS.map((day) => dayColumn(day, entries, subjects, today)).join('');
  };
  const reload = () => { entries = readCollection(COLLECTION); subjects = readCollection('subjects'); render(); };
  const showError = (form, message) => { const element = form.querySelector('.lecture-form__error'); if (element) { element.hidden = !message; element.textContent = message || ''; } };
  const openForm = (entry) => { const title = entry ? `Edit lecture · ${subjectName(subjects, entry.subjectId)}` : 'Add lecture'; openModal({ title, body: lectureFormMarkup(subjects, entry) }); document.querySelector('[data-lecture-form] [name="subjectId"]')?.focus(); };

  const handleClick = (event) => {
    const add = event.target.closest('[data-lecture-add]');
    const edit = event.target.closest('[data-lecture-edit]');
    const remove = event.target.closest('[data-lecture-delete]');
    const confirm = event.target.closest('[data-lecture-confirm-delete]');
    if (add) openForm();
    if (edit) { const entry = entries.find((item) => item.id === edit.dataset.lectureEdit); if (entry) openForm(entry); }
    if (remove) { const entry = entries.find((item) => item.id === remove.dataset.lectureDelete); if (entry) { const name = subjectName(subjects, entry.subjectId); openModal({ title: `Delete lecture · ${name}`, body: `<p>Delete <strong>${escapeHtml(name)}</strong>?</p><p class="text-secondary">${escapeHtml(DAY_LABELS[entry.day])}, ${escapeHtml(timeLabel(entry.startTime))}–${escapeHtml(timeLabel(entry.endTime))}. The weekly timetable will be updated immediately.</p><div class="modal__footer"><button class="button button--secondary" type="button" data-modal-close>Keep lecture</button><button class="button button--danger" type="button" data-lecture-confirm-delete="${escapeHtml(entry.id)}">Delete lecture</button></div>` }); } }
    if (confirm) { try { deleteRecord(COLLECTION, confirm.dataset.lectureConfirmDelete); closeModal(); showToast({ message: 'Lecture deleted.', tone: 'success' }); reload(); } catch (error) { showToast({ message: error instanceof StorageServiceError ? error.message : 'Lecture could not be deleted.', tone: 'danger' }); } }
    if (event.target.closest('[data-today-schedule]')) document.querySelector('.timetable-day--today')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmit = (event) => {
    const form = event.target.closest('[data-lecture-form]');
    if (!form) return;
    event.preventDefault();
    const input = entryInput(form);
    const errors = validateTimetableEntry(input, subjects, entries, form.dataset.lectureId || null);
    showError(form, Object.values(errors)[0]);
    if (Object.keys(errors).length) return;
    try {
      if (form.dataset.lectureId) updateRecord(COLLECTION, form.dataset.lectureId, input);
      else insertRecord(COLLECTION, { ...input, id: generateId('lecture') });
      closeModal(); showToast({ message: form.dataset.lectureId ? 'Lecture updated.' : 'Lecture added.', tone: 'success' }); reload();
    } catch (error) { showToast({ message: error instanceof StorageServiceError ? error.message : 'Lecture could not be saved.', tone: 'danger' }); }
  };

  document.addEventListener('click', handleClick);
  document.addEventListener('submit', handleSubmit);
  render();
  return () => { document.removeEventListener('click', handleClick); document.removeEventListener('submit', handleSubmit); };
};

