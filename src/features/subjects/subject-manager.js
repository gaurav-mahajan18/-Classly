import {
  deleteRecord,
  generateId,
  insertRecord,
  readCollection,
  StorageServiceError,
  updateRecord,
} from '../../services/storage.js';

const COLLECTION_NAME = 'subjects';
const DEFAULT_COLOR = '#2563EB';
const SUBJECT_STATUSES = ['active', 'completed'];

const escapeHtml = (value) => String(value ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#039;');

const normalizeCode = (value) => String(value ?? '').trim().toUpperCase();

const normalizeSubjectInput = (formData) => ({
  name: String(formData.get('name') ?? '').trim(),
  code: normalizeCode(formData.get('code')),
  facultyName: String(formData.get('facultyName') ?? '').trim(),
  credits: formData.get('credits') === '' ? NaN : Number(formData.get('credits')),
  semester: formData.get('semester') === '' ? NaN : Number(formData.get('semester')),
  color: String(formData.get('color') ?? DEFAULT_COLOR).trim(),
  status: String(formData.get('status') ?? 'active').trim().toLowerCase(),
});

const validateSubject = (subject, existingSubjects, editingId = null) => {
  const errors = {};
  if (!subject.name) errors.name = 'Subject name is required.';
  else if (subject.name.length > 100) errors.name = 'Subject name must be 100 characters or fewer.';
  if (subject.code.length > 30) errors.code = 'Subject code must be 30 characters or fewer.';
  if (subject.facultyName.length > 100) errors.facultyName = 'Faculty name must be 100 characters or fewer.';
  if (!Number.isFinite(subject.credits) || subject.credits < 0 || subject.credits > 30) errors.credits = 'Credits must be a number from 0 to 30.';
  if (!Number.isInteger(subject.semester) || subject.semester < 1 || subject.semester > 8) errors.semester = 'Semester must be a whole number from 1 to 8.';
  if (!/^#[0-9A-F]{6}$/i.test(subject.color)) errors.color = 'Choose a valid subject color.';
  if (!SUBJECT_STATUSES.includes(subject.status)) errors.status = 'Choose Active or Completed.';
  if (subject.code && Number.isInteger(subject.semester)) {
    const duplicate = existingSubjects.some((item) => item.id !== editingId && normalizeCode(item.code) === subject.code && Number(item.semester) === subject.semester);
    if (duplicate) errors.code = 'This subject code already exists in that semester.';
  }
  return errors;
};

const formatCredits = (credits) => Number.isInteger(Number(credits)) ? String(credits) : Number(credits).toFixed(1);
const subjectStats = (subjects) => ({
  total: subjects.length,
  active: subjects.filter((subject) => subject.status === 'active').length,
  completed: subjects.filter((subject) => subject.status === 'completed').length,
  credits: subjects.reduce((total, subject) => total + Number(subject.credits || 0), 0),
});

const filterSubjects = (subjects, filters) => {
  const query = filters.search.toLowerCase();
  return subjects.filter((subject) => {
    const matchesSearch = !query || [subject.name, subject.code, subject.facultyName].some((value) => String(value ?? '').toLowerCase().includes(query));
    const matchesSemester = filters.semester === 'all' || String(subject.semester) === filters.semester;
    return matchesSearch && matchesSemester;
  });
};

const statusBadge = (status) => status === 'completed'
  ? '<span class="badge badge--success">Completed</span>'
  : '<span class="badge badge--primary">Active</span>';

const createStatsMarkup = (subjects) => {
  const stats = subjectStats(subjects);
  return [
    ['Total subjects', stats.total, 'Across your academic workspace'],
    ['Active subjects', stats.active, 'Currently in progress'],
    ['Completed', stats.completed, 'Finished subjects'],
    ['Total credits', stats.credits, 'Credits across all subjects'],
  ].map(([label, value, meta]) => `
    <article class="card metric-card subject-stat-card">
      <p class="metric-card__label">${label}</p>
      <strong class="metric-card__value">${value}</strong>
      <p class="metric-card__meta">${meta}</p>
    </article>
  `).join('');
};

const createSubjectCard = (subject) => `
  <article class="card subject-card">
    <div class="subject-card__accent" style="background-color: ${escapeHtml(subject.color)}"></div>
    <div class="subject-card__body">
      <div class="subject-card__topline">${statusBadge(subject.status)}<span class="subject-card__semester">Semester ${escapeHtml(subject.semester)}</span></div>
      <h3>${escapeHtml(subject.name)}</h3>
      <p class="subject-card__code">${escapeHtml(subject.code || 'No subject code')}</p>
      <dl class="subject-card__details"><div><dt>Faculty</dt><dd>${escapeHtml(subject.facultyName || 'Not assigned')}</dd></div><div><dt>Credits</dt><dd>${escapeHtml(formatCredits(subject.credits))}</dd></div></dl>
      <div class="subject-card__actions"><button class="button button--secondary button--sm" type="button" data-subject-view="${escapeHtml(subject.id)}">View details</button><button class="button button--ghost button--sm" type="button" data-subject-edit="${escapeHtml(subject.id)}">Edit</button><button class="button button--ghost button--sm" type="button" data-subject-delete="${escapeHtml(subject.id)}">Delete</button></div>
    </div>
  </article>
`;

const createSubjectTable = (subjects) => `
  <div class="table-wrap"><table class="table subject-table"><caption class="visually-hidden">Subject list</caption>
    <thead><tr><th scope="col">Subject</th><th scope="col">Code</th><th scope="col">Faculty</th><th scope="col">Semester</th><th scope="col">Credits</th><th scope="col">Status</th><th scope="col"><span class="visually-hidden">Actions</span></th></tr></thead>
    <tbody>${subjects.map((subject) => `<tr><td><span class="subject-table__name"><span class="subject-color-dot" style="background-color: ${escapeHtml(subject.color)}"></span>${escapeHtml(subject.name)}</span></td><td>${escapeHtml(subject.code || '—')}</td><td>${escapeHtml(subject.facultyName || '—')}</td><td>${escapeHtml(subject.semester)}</td><td>${escapeHtml(formatCredits(subject.credits))}</td><td>${statusBadge(subject.status)}</td><td><div class="table-actions"><button class="button button--ghost button--sm" type="button" data-subject-view="${escapeHtml(subject.id)}">Details</button><button class="button button--ghost button--sm" type="button" data-subject-edit="${escapeHtml(subject.id)}">Edit</button><button class="button button--ghost button--sm" type="button" data-subject-delete="${escapeHtml(subject.id)}">Delete</button></div></td></tr>`).join('')}</tbody>
  </table></div>
`;

const createEmptyResults = (hasFilters) => `<div class="empty-state"><div class="empty-state__icon" aria-hidden="true">○</div><h3>${hasFilters ? 'No subjects match your filters' : 'No subjects yet'}</h3><p>${hasFilters ? 'Try a different search or semester filter.' : 'Add your first subject to start organizing your semester.'}</p></div>`;

export const createSubjectsView = () => `
  <div class="page-heading subject-page-heading"><div><p class="eyebrow">ACADEMIC ORGANIZATION</p><h2>Subjects</h2><p class="text-secondary">Keep your courses, credits, and faculty details in one place.</p></div><button class="button button--primary" type="button" data-subject-add><span aria-hidden="true">+</span> Add subject</button></div>
  <section class="grid grid--four subject-stats" data-subject-stats aria-label="Subject statistics"></section>
  <section class="card subject-toolbar" aria-label="Subject filters"><div class="subject-toolbar__search field"><label class="field__label" for="subject-search">Search subjects</label><input class="input" id="subject-search" type="search" placeholder="Search by name, code, or faculty" autocomplete="off" data-subject-search /></div><div class="subject-toolbar__filter field"><label class="field__label" for="subject-semester-filter">Semester</label><div class="select-wrap"><select class="select" id="subject-semester-filter" data-subject-semester-filter><option value="all">All semesters</option>${Array.from({ length: 8 }, (_, index) => `<option value="${index + 1}">Semester ${index + 1}</option>`).join('')}</select></div></div></section>
  <section class="subject-results-section" aria-labelledby="subject-results-title"><div class="section-heading"><div><h3 id="subject-results-title">Your subjects</h3><p class="text-secondary" data-subject-result-count></p></div></div><div data-subject-results></div></section>
`;

const subjectFormMarkup = (subject = {}) => `
  <form class="subject-form" data-subject-form data-subject-id="${escapeHtml(subject.id || '')}" novalidate><p class="text-secondary subject-form__intro">Fields marked with <span aria-hidden="true">*</span> are required.</p>
    <div class="form-grid">
      <div class="field form-grid__full"><label class="field__label" for="subject-name">Subject name <span aria-hidden="true">*</span></label><input class="input" id="subject-name" name="name" type="text" maxlength="100" required value="${escapeHtml(subject.name)}" placeholder="e.g. Data Structures" /></div>
      <div class="field"><label class="field__label" for="subject-code">Subject code</label><input class="input" id="subject-code" name="code" type="text" maxlength="30" value="${escapeHtml(subject.code)}" placeholder="e.g. CS201" /></div>
      <div class="field"><label class="field__label" for="subject-faculty">Faculty name</label><input class="input" id="subject-faculty" name="facultyName" type="text" maxlength="100" value="${escapeHtml(subject.facultyName)}" placeholder="e.g. Dr. Mehta" /></div>
      <div class="field"><label class="field__label" for="subject-credits">Credits</label><input class="input" id="subject-credits" name="credits" type="number" min="0" max="30" step="0.5" value="${escapeHtml(subject.credits ?? 3)}" required /></div>
      <div class="field"><label class="field__label" for="subject-semester">Semester</label><select class="select" id="subject-semester" name="semester" required>${Array.from({ length: 8 }, (_, index) => `<option value="${index + 1}"${Number(subject.semester ?? 1) === index + 1 ? ' selected' : ''}>Semester ${index + 1}</option>`).join('')}</select></div>
      <div class="field"><label class="field__label" for="subject-color">Subject color</label><input class="input subject-color-input" id="subject-color" name="color" type="color" value="${escapeHtml(subject.color || DEFAULT_COLOR)}" /></div>
      <div class="field"><label class="field__label" for="subject-status">Status</label><div class="select-wrap"><select class="select" id="subject-status" name="status"><option value="active"${subject.status !== 'completed' ? ' selected' : ''}>Active</option><option value="completed"${subject.status === 'completed' ? ' selected' : ''}>Completed</option></select></div></div>
    </div><p class="field__error subject-form__error" role="alert" aria-live="polite" hidden></p><div class="modal__footer subject-form__footer"><button class="button button--secondary" type="button" data-modal-close>Cancel</button><button class="button button--primary" type="submit">${subject.id ? 'Save changes' : 'Add subject'}</button></div>
  </form>
`;

const subjectDetailsMarkup = (subject) => `<div class="subject-details"><div class="subject-details__hero"><span class="subject-color-dot subject-color-dot--large" style="background-color: ${escapeHtml(subject.color)}"></span><div><p class="eyebrow">${escapeHtml(subject.code || 'SUBJECT')}</p><h3>${escapeHtml(subject.name)}</h3></div></div><div class="grid grid--two subject-details__stats"><div class="card subject-detail-stat"><span>Semester</span><strong>${escapeHtml(subject.semester)}</strong></div><div class="card subject-detail-stat"><span>Credits</span><strong>${escapeHtml(formatCredits(subject.credits))}</strong></div><div class="card subject-detail-stat"><span>Faculty</span><strong>${escapeHtml(subject.facultyName || 'Not assigned')}</strong></div><div class="card subject-detail-stat"><span>Status</span><strong>${subject.status === 'completed' ? 'Completed' : 'Active'}</strong></div></div><p class="text-secondary subject-details__note">Subject statistics will grow as attendance, exams, and study sessions are connected.</p><div class="modal__footer"><button class="button button--secondary" type="button" data-modal-close>Close</button><button class="button button--ghost" type="button" data-subject-delete="${escapeHtml(subject.id)}">Delete subject</button><button class="button button--primary" type="button" data-subject-edit="${escapeHtml(subject.id)}">Edit subject</button></div></div>`;

const readSubject = (subjectId) => readCollection(COLLECTION_NAME).find((subject) => subject.id === subjectId);

const showValidationErrors = (form, errors) => {
  const errorElement = form.querySelector('.subject-form__error');
  const firstError = Object.entries(errors)[0];
  form.querySelectorAll('[aria-invalid="true"]').forEach((field) => field.removeAttribute('aria-invalid'));
  if (!firstError) {
    errorElement.hidden = true;
    errorElement.textContent = '';
    return;
  }
  const [fieldName, message] = firstError;
  const field = form.elements.namedItem(fieldName);
  field?.setAttribute('aria-invalid', 'true');
  errorElement.hidden = false;
  errorElement.textContent = message;
  field?.focus();
};

const openSubjectForm = ({ subject, openModal }) => {
  openModal({ title: subject ? 'Edit subject' : 'Add subject', body: subjectFormMarkup(subject) });
  document.querySelector('[data-subject-form]')?.querySelector('[name="name"]')?.focus();
};

const createSubjectDeleteMarkup = (subject) => `<p>Delete <strong>${escapeHtml(subject.name)}</strong>?</p><p class="text-secondary">This removes the subject from Classly. Related records are not deleted automatically.</p><div class="modal__footer"><button class="button button--secondary" type="button" data-modal-close>Keep subject</button><button class="button button--danger" type="button" data-subject-confirm-delete="${escapeHtml(subject.id)}">Delete subject</button></div>`;

export const mountSubjects = ({ root, openModal, closeModal, showToast, onChanged }) => {
  let subjects = readCollection(COLLECTION_NAME);
  const filters = { search: '', semester: 'all' };

  const renderResults = () => {
    const filtered = filterSubjects(subjects, filters);
    const resultRoot = root.querySelector('[data-subject-results]');
    const count = root.querySelector('[data-subject-result-count]');
    if (!resultRoot || !count) return;
    count.textContent = filtered.length + ' of ' + subjects.length + ' subjects';
    resultRoot.innerHTML = filtered.length
      ? `<div class="subject-card-grid">${filtered.map(createSubjectCard).join('')}</div><div class="subject-table-section"><h3 class="subject-table-title">All subject details</h3>${createSubjectTable(filtered)}</div>`
      : createEmptyResults(Boolean(filters.search || filters.semester !== 'all'));
  };

  const render = () => {
    root.querySelector('[data-subject-stats]').innerHTML = createStatsMarkup(subjects);
    renderResults();
  };

  const reload = () => {
    subjects = readCollection(COLLECTION_NAME);
    render();
    onChanged?.();
  };

  const handleClick = (event) => {
    const addButton = event.target.closest('[data-subject-add]');
    const editButton = event.target.closest('[data-subject-edit]');
    const viewButton = event.target.closest('[data-subject-view]');
    const deleteButton = event.target.closest('[data-subject-delete]');
    const confirmDelete = event.target.closest('[data-subject-confirm-delete]');

    if (addButton) openSubjectForm({ openModal });
    if (editButton) {
      const subject = readSubject(editButton.dataset.subjectEdit);
      if (subject) openSubjectForm({ subject, openModal });
    }
    if (viewButton) {
      const subject = readSubject(viewButton.dataset.subjectView);
      if (subject) openModal({ title: 'Subject details', body: subjectDetailsMarkup(subject) });
    }
    if (deleteButton) {
      const subject = readSubject(deleteButton.dataset.subjectDelete);
      if (subject) openModal({ title: 'Delete subject', body: createSubjectDeleteMarkup(subject) });
    }
    if (confirmDelete) {
      try {
        const deleted = deleteRecord(COLLECTION_NAME, confirmDelete.dataset.subjectConfirmDelete);
        closeModal();
        showToast({ message: deleted.name + ' was deleted.', tone: 'success' });
        reload();
      } catch (error) {
        showToast({ message: error instanceof StorageServiceError ? error.message : 'Subject could not be deleted.', tone: 'danger' });
      }
    }
  };

  const handleInput = (event) => {
    if (event.target.matches('[data-subject-search]')) {
      filters.search = event.target.value;
      renderResults();
    }
    if (event.target.matches('[data-subject-semester-filter]')) {
      filters.semester = event.target.value;
      renderResults();
    }
  };

  const handleSubmit = (event) => {
    const form = event.target.closest('[data-subject-form]');
    if (!form) return;
    event.preventDefault();
    const subject = normalizeSubjectInput(new FormData(form));
    const editingId = form.dataset.subjectId || null;
    const errors = validateSubject(subject, subjects, editingId);
    showValidationErrors(form, errors);
    if (Object.keys(errors).length) return;

    try {
      if (editingId) {
        updateRecord(COLLECTION_NAME, editingId, subject);
        showToast({ message: subject.name + ' was updated.', tone: 'success' });
      } else {
        insertRecord(COLLECTION_NAME, { ...subject, id: generateId('subject') });
        showToast({ message: subject.name + ' was added.', tone: 'success' });
      }
      closeModal();
      reload();
    } catch (error) {
      showToast({ message: error instanceof StorageServiceError ? error.message : 'Subject could not be saved.', tone: 'danger' });
    }
  };

  document.addEventListener('click', handleClick);
  root.addEventListener('input', handleInput);
  root.addEventListener('change', handleInput);
  document.addEventListener('submit', handleSubmit);
  render();

  return () => {
    document.removeEventListener('click', handleClick);
    root.removeEventListener('input', handleInput);
    root.removeEventListener('change', handleInput);
    document.removeEventListener('submit', handleSubmit);
  };
};

