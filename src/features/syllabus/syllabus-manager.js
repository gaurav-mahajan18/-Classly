import {
  deleteRecord,
  generateId,
  insertRecord,
  readCollection,
  StorageServiceError,
  updateCollection,
  updateRecord,
} from '../../services/storage.js';
import {
  calculateSubjectProgress,
  calculateUnitProgress,
  REVISION_STATUSES,
  SYLLABUS_STATUSES,
  validateTopicInput,
  validateUnitInput,
} from './syllabus-validation.js';

const UNIT_COLLECTION = 'syllabusUnits';
const TOPIC_COLLECTION = 'syllabusTopics';
const escapeHtml = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
const labelize = (value) => String(value || '').replaceAll('-', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
const percent = (value) => Math.round(Number(value)) + '%';

const unitFormMarkup = (subjects, unit = {}) => `<form class="syllabus-form" data-unit-form data-unit-id="${escapeHtml(unit.id || '')}" novalidate><div class="form-grid"><div class="field form-grid__full"><label class="field__label" for="unit-title">Unit title</label><input class="input" id="unit-title" name="title" maxlength="120" required value="${escapeHtml(unit.title)}" placeholder="e.g. Unit 1 - Introduction" /></div><div class="field"><label class="field__label" for="unit-subject">Subject</label><div class="select-wrap"><select class="select" id="unit-subject" name="subjectId" required><option value="">Select subject</option>${subjects.map((subject) => '<option value="' + escapeHtml(subject.id) + '"' + (subject.id === unit.subjectId ? ' selected' : '') + '>' + escapeHtml(subject.name) + '</option>').join('')}</select></div></div><div class="field"><label class="field__label" for="unit-order">Unit order</label><input class="input" id="unit-order" name="order" type="number" min="1" step="1" value="${escapeHtml(unit.order || 1)}" /></div><div class="field form-grid__full"><label class="field__label" for="unit-description">Description</label><textarea class="textarea" id="unit-description" name="description" maxlength="1000" placeholder="Optional unit overview">${escapeHtml(unit.description)}</textarea></div></div><p class="field__error syllabus-form__error" role="alert" hidden></p><div class="modal__footer syllabus-form__footer"><button class="button button--secondary" type="button" data-modal-close>Cancel</button><button class="button button--primary" type="submit">${unit.id ? 'Save changes' : 'Add unit'}</button></div></form>`;

const topicFormMarkup = (units, subjects, topic = {}) => `<form class="syllabus-form" data-topic-form data-topic-id="${escapeHtml(topic.id || '')}" novalidate><div class="form-grid"><div class="field form-grid__full"><label class="field__label" for="topic-unit">Unit</label><div class="select-wrap"><select class="select" id="topic-unit" name="unitId" required><option value="">Select unit</option>${units.map((unit) => '<option value="' + escapeHtml(unit.id) + '"' + (unit.id === topic.unitId ? ' selected' : '') + '>' + escapeHtml((subjects.find((subject) => subject.id === unit.subjectId)?.name || 'Subject') + ' - ' + unit.title) + '</option>').join('')}</select></div></div><div class="field form-grid__full"><label class="field__label" for="topic-title">Topic title</label><input class="input" id="topic-title" name="title" maxlength="160" required value="${escapeHtml(topic.title)}" placeholder="e.g. Binary search trees" /></div><div class="field"><label class="field__label" for="topic-status">Status</label><div class="select-wrap"><select class="select" id="topic-status" name="status">${SYLLABUS_STATUSES.map((status) => '<option value="' + status + '"' + ((!topic.status && status === 'not-started') || topic.status === status ? ' selected' : '') + '>' + labelize(status) + '</option>').join('')}</select></div></div><div class="field"><label class="field__label" for="topic-revision">Revision status</label><div class="select-wrap"><select class="select" id="topic-revision" name="revisionStatus">${REVISION_STATUSES.map((status) => '<option value="' + status + '"' + ((!topic.revisionStatus && status === 'not-reviewed') || topic.revisionStatus === status ? ' selected' : '') + '>' + labelize(status) + '</option>').join('')}</select></div></div><div class="field form-grid__full"><label class="checkbox-field"><input type="checkbox" name="important"${topic.important ? ' checked' : ''} /><span>Important topic</span></label><label class="checkbox-field"><input type="checkbox" name="difficult"${topic.difficult ? ' checked' : ''} /><span>Difficult topic</span></label></div><div class="field form-grid__full"><label class="field__label" for="topic-notes">Topic notes</label><textarea class="textarea" id="topic-notes" name="notes" maxlength="2000" placeholder="Add revision notes or key reminders">${escapeHtml(topic.notes)}</textarea></div></div><p class="field__error syllabus-form__error" role="alert" hidden></p><div class="modal__footer syllabus-form__footer"><button class="button button--secondary" type="button" data-modal-close>Cancel</button><button class="button button--primary" type="submit">${topic.id ? 'Save changes' : 'Add topic'}</button></div></form>`;

const topicBadge = (topic) => '<span class="badge badge--' + (topic.status === 'completed' ? 'success' : topic.status === 'in-progress' ? 'primary' : 'neutral') + '">' + labelize(topic.status) + '</span>';
const topicRow = (topic) => '<div class="syllabus-topic-row"><div class="syllabus-topic-row__main"><span class="syllabus-topic-row__marker"></span><div><strong>' + escapeHtml(topic.title) + '</strong><div class="cluster">' + topicBadge(topic) + (topic.important ? '<span class="badge badge--warning">Important</span>' : '') + (topic.difficult ? '<span class="badge badge--danger">Difficult</span>' : '') + '<span class="syllabus-topic-row__revision">' + labelize(topic.revisionStatus) + '</span></div></div></div><div class="table-actions"><button class="button button--ghost button--sm" type="button" data-topic-edit="' + escapeHtml(topic.id) + '">Edit</button><button class="button button--ghost button--sm" type="button" data-topic-delete="' + escapeHtml(topic.id) + '">Delete</button></div></div>';

const unitCard = (unit, subjects, topics, allTopics) => {
  const unitTopics = topics.filter((topic) => topic.unitId === unit.id);
  const progress = calculateUnitProgress(unit.id, allTopics);
  return `<article class="card syllabus-unit-card"><div class="syllabus-unit-card__header"><div><p class="eyebrow">UNIT ${escapeHtml(unit.order || '')}</p><h3>${escapeHtml(unit.title)}</h3><p class="text-secondary">${escapeHtml(subjects.find((subject) => subject.id === unit.subjectId)?.name || 'Unknown subject')}</p></div><div class="table-actions"><button class="button button--ghost button--sm" type="button" data-unit-edit="${escapeHtml(unit.id)}">Edit</button><button class="button button--ghost button--sm" type="button" data-unit-delete="${escapeHtml(unit.id)}">Delete</button></div></div><div class="syllabus-progress-heading"><span>Unit progress</span><strong>${percent(progress)}</strong></div><div class="progress progress--${progress === 100 ? 'success' : 'primary'}"><div class="progress__bar" style="--progress-value: ${progress}%"></div></div><div class="syllabus-topic-list">${unitTopics.length ? unitTopics.map(topicRow).join('') : '<div class="syllabus-topic-empty">No topics in this unit yet.</div>'}</div><button class="button button--secondary button--sm syllabus-add-topic" type="button" data-topic-add data-topic-unit="${escapeHtml(unit.id)}">+ Add topic</button></article>`;
};

export const createSyllabusView = () => `<div class="page-heading syllabus-page-heading"><div><p class="eyebrow">MASTER YOUR COURSEWORK</p><h2>Syllabus Tracker</h2><p class="text-secondary">Turn every unit into a clear, measurable path to completion.</p></div><div class="cluster"><button class="button button--secondary" type="button" data-unit-add>Add unit</button><button class="button button--primary" type="button" data-topic-add>+ Add topic</button></div></div><section class="card syllabus-toolbar"><div class="field"><label class="field__label" for="syllabus-subject-filter">Subject</label><div class="select-wrap"><select class="select" id="syllabus-subject-filter" data-syllabus-subject-filter><option value="all">All subjects</option></select></div></div><div class="field"><label class="field__label" for="syllabus-status-filter">Topic status</label><div class="select-wrap"><select class="select" id="syllabus-status-filter" data-syllabus-status-filter><option value="all">All statuses</option>${SYLLABUS_STATUSES.map((status) => '<option value="' + status + '">' + labelize(status) + '</option>').join('')}</select></div></div></section><section class="grid grid--four syllabus-stats" data-syllabus-stats aria-label="Syllabus statistics"></section><section class="syllabus-subject-progress" data-syllabus-subject-progress></section><section class="syllabus-units" data-syllabus-units></section>`;

const unitInput = (form) => {
  const data = new FormData(form);
  return { title: String(data.get('title') || '').trim(), subjectId: String(data.get('subjectId') || ''), order: Number(data.get('order') || 1), description: String(data.get('description') || '').trim() };
};
const topicInput = (form) => {
  const data = new FormData(form);
  return { title: String(data.get('title') || '').trim(), unitId: String(data.get('unitId') || ''), status: String(data.get('status') || ''), revisionStatus: String(data.get('revisionStatus') || ''), important: data.get('important') === 'on', difficult: data.get('difficult') === 'on', notes: String(data.get('notes') || '').trim() };
};

export const mountSyllabus = ({ root, openModal, closeModal, showToast }) => {
  let subjects = readCollection('subjects');
  let units = readCollection(UNIT_COLLECTION);
  let topics = readCollection(TOPIC_COLLECTION);
  const filters = { subjectId: 'all', status: 'all' };

  const visibleTopics = () => topics.filter((topic) => {
    const unit = units.find((item) => item.id === topic.unitId);
    return (filters.subjectId === 'all' || unit?.subjectId === filters.subjectId) && (filters.status === 'all' || topic.status === filters.status);
  });

  const render = () => {
    const filteredTopics = visibleTopics();
    const visibleUnitIds = new Set(filteredTopics.map((topic) => topic.unitId));
    const visibleUnits = units.filter((unit) => (filters.subjectId === 'all' || unit.subjectId === filters.subjectId) && (filters.status === 'all' || visibleUnitIds.has(unit.id))).sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
    const totalTopics = filteredTopics.length;
    const completedTopics = filteredTopics.filter((topic) => topic.status === 'completed').length;
    const overallProgress = totalTopics ? (completedTopics / totalTopics) * 100 : 0;
    root.querySelector('[data-syllabus-stats]').innerHTML = [['Units', visibleUnits.length, 'Organized course units'], ['Topics', totalTopics, 'Topics in this view'], ['Completed', completedTopics, 'Completed topics'], ['Overall progress', percent(overallProgress), 'Derived from completed topics']].map(([label, value, meta]) => '<article class="card metric-card"><p class="metric-card__label">' + label + '</p><strong class="metric-card__value">' + value + '</strong><p class="metric-card__meta">' + meta + '</p></article>').join('');
    root.querySelector('[data-syllabus-subject-progress]').innerHTML = subjects.filter((subject) => filters.subjectId === 'all' || subject.id === filters.subjectId).map((subject) => {
      const progress = calculateSubjectProgress(subject.id, units, topics);
      return '<article class="card syllabus-subject-progress-card"><div><strong>' + escapeHtml(subject.name) + '</strong><span>Subject progress</span></div><div class="progress progress--' + (progress === 100 ? 'success' : 'primary') + '"><div class="progress__bar" style="--progress-value: ' + progress + '%"></div></div><strong>' + percent(progress) + '</strong></article>';
    }).join('') || '<div class="empty-state empty-state--compact"><h3>Add subjects first</h3><p>Create a subject before structuring its syllabus.</p></div>';
    root.querySelector('[data-syllabus-units]').innerHTML = visibleUnits.length ? '<div class="syllabus-unit-grid">' + visibleUnits.map((unit) => unitCard(unit, subjects, filteredTopics, topics)).join('') + '</div>' : '<div class="card"><div class="empty-state"><div class="empty-state__icon" aria-hidden="true">o</div><h3>No syllabus units yet</h3><p>Add a unit to begin tracking topics.</p></div></div>';
    const subjectFilter = root.querySelector('[data-syllabus-subject-filter]');
    subjectFilter.innerHTML = '<option value="all">All subjects</option>' + subjects.map((subject) => '<option value="' + escapeHtml(subject.id) + '"' + (filters.subjectId === subject.id ? ' selected' : '') + '>' + escapeHtml(subject.name) + '</option>').join('');
  };

  const reload = () => { subjects = readCollection('subjects'); units = readCollection(UNIT_COLLECTION); topics = readCollection(TOPIC_COLLECTION); render(); };
  const showError = (form, message) => { const error = form.querySelector('.syllabus-form__error'); if (error) { error.hidden = !message; error.textContent = message || ''; } };
  const openUnit = (unit) => { openModal({ title: unit ? 'Edit unit' : 'Add unit', body: unitFormMarkup(subjects, unit) }); document.querySelector('[data-unit-form] [name="title"]')?.focus(); };
  const openTopic = (topic, presetUnitId = '') => { openModal({ title: topic ? 'Edit topic' : 'Add topic', body: topicFormMarkup(units, subjects, topic || { unitId: presetUnitId }) }); document.querySelector('[data-topic-form] [name="title"]')?.focus(); };

  const handleClick = (event) => {
    const addUnit = event.target.closest('[data-unit-add]');
    const addTopic = event.target.closest('[data-topic-add]');
    const editUnit = event.target.closest('[data-unit-edit]');
    const deleteUnit = event.target.closest('[data-unit-delete]');
    const editTopic = event.target.closest('[data-topic-edit]');
    const deleteTopic = event.target.closest('[data-topic-delete]');
    const confirmUnit = event.target.closest('[data-unit-confirm-delete]');
    const confirmTopic = event.target.closest('[data-topic-confirm-delete]');
    if (addUnit) openUnit();
    if (addTopic) openTopic(null, addTopic.dataset.topicUnit || '');
    if (editUnit) { const unit = units.find((item) => item.id === editUnit.dataset.unitEdit); if (unit) openUnit(unit); }
    if (editTopic) { const topic = topics.find((item) => item.id === editTopic.dataset.topicEdit); if (topic) openTopic(topic); }
    if (deleteUnit) { const unit = units.find((item) => item.id === deleteUnit.dataset.unitDelete); const linked = topics.filter((topic) => topic.unitId === unit?.id).length; if (unit) openModal({ title: 'Delete unit', body: '<p>Delete <strong>' + escapeHtml(unit.title) + '</strong>?</p><p class="text-secondary">' + linked + ' linked topic(s) will also be removed.</p><div class="modal__footer"><button class="button button--secondary" type="button" data-modal-close>Keep unit</button><button class="button button--danger" type="button" data-unit-confirm-delete="' + escapeHtml(unit.id) + '">Delete unit</button></div>' }); }
    if (deleteTopic) { const topic = topics.find((item) => item.id === deleteTopic.dataset.topicDelete); if (topic) openModal({ title: 'Delete topic', body: '<p>Delete <strong>' + escapeHtml(topic.title) + '</strong>?</p><div class="modal__footer"><button class="button button--secondary" type="button" data-modal-close>Keep topic</button><button class="button button--danger" type="button" data-topic-confirm-delete="' + escapeHtml(topic.id) + '">Delete topic</button></div>' }); }
    if (confirmUnit) { try { const unitId = confirmUnit.dataset.unitConfirmDelete; deleteRecord(UNIT_COLLECTION, unitId); updateCollection(TOPIC_COLLECTION, topics.filter((topic) => topic.unitId !== unitId)); closeModal(); showToast({ message: 'Unit and linked topics deleted.', tone: 'success' }); reload(); } catch (error) { showToast({ message: error instanceof StorageServiceError ? error.message : 'Unit could not be deleted.', tone: 'danger' }); } }
    if (confirmTopic) { try { deleteRecord(TOPIC_COLLECTION, confirmTopic.dataset.topicConfirmDelete); closeModal(); showToast({ message: 'Topic deleted.', tone: 'success' }); reload(); } catch (error) { showToast({ message: error instanceof StorageServiceError ? error.message : 'Topic could not be deleted.', tone: 'danger' }); } }
  };

  const handleChange = (event) => {
    if (event.target.matches('[data-syllabus-subject-filter]')) { filters.subjectId = event.target.value; render(); }
    if (event.target.matches('[data-syllabus-status-filter]')) { filters.status = event.target.value; render(); }
  };

  const handleSubmit = (event) => {
    const unitForm = event.target.closest('[data-unit-form]');
    const topicForm = event.target.closest('[data-topic-form]');
    if (unitForm) {
      event.preventDefault();
      const input = unitInput(unitForm);
      const errors = validateUnitInput(input, subjects);
      showError(unitForm, Object.values(errors)[0]);
      if (Object.keys(errors).length) return;
      try { if (unitForm.dataset.unitId) updateRecord(UNIT_COLLECTION, unitForm.dataset.unitId, input); else insertRecord(UNIT_COLLECTION, { ...input, id: generateId('unit') }); closeModal(); showToast({ message: unitForm.dataset.unitId ? 'Unit updated.' : 'Unit added.', tone: 'success' }); reload(); } catch (error) { showToast({ message: error instanceof StorageServiceError ? error.message : 'Unit could not be saved.', tone: 'danger' }); }
    }
    if (topicForm) {
      event.preventDefault();
      const input = topicInput(topicForm);
      const errors = validateTopicInput(input, units, subjects);
      showError(topicForm, Object.values(errors)[0]);
      if (Object.keys(errors).length) return;
      try { if (topicForm.dataset.topicId) updateRecord(TOPIC_COLLECTION, topicForm.dataset.topicId, input); else insertRecord(TOPIC_COLLECTION, { ...input, id: generateId('topic') }); closeModal(); showToast({ message: topicForm.dataset.topicId ? 'Topic updated.' : 'Topic added.', tone: 'success' }); reload(); } catch (error) { showToast({ message: error instanceof StorageServiceError ? error.message : 'Topic could not be saved.', tone: 'danger' }); }
    }
  };

  document.addEventListener('click', handleClick);
  document.addEventListener('change', handleChange);
  document.addEventListener('submit', handleSubmit);
  render();
  return () => { document.removeEventListener('click', handleClick); document.removeEventListener('change', handleChange); document.removeEventListener('submit', handleSubmit); };
};

