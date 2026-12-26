import { deleteRecord, insertRecord, readCollection, updateRecord } from '../../services/storage.js';
import { NOTE_CATEGORIES, validateNoteInput } from './notes-validation.js';

const dateLabel = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Unknown date' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};
const clear = (element) => { while (element?.firstChild) element.removeChild(element.firstChild); };
const option = (select, value, label) => { const item = document.createElement('option'); item.value = value; item.textContent = label; select.append(item); };
const sanitizeRichContent = (html) => {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = String(html ?? '');
  const allowed = new Set(['P', 'BR', 'STRONG', 'B', 'EM', 'I', 'H1', 'H2', 'UL', 'OL', 'LI']);
  wrapper.querySelectorAll('*').forEach((node) => {
    if (!allowed.has(node.tagName)) { node.replaceWith(document.createTextNode(node.textContent || '')); return; }
    [...node.attributes].forEach((attribute) => node.removeAttribute(attribute.name));
  });
  return wrapper.innerHTML;
};
const getContent = (element) => sanitizeRichContent(element?.innerHTML || '');
const setContent = (element, content) => {
  if (!element) return;
  const source = String(content ?? '');
  const legacyMarkdown = !/<[a-z][\s\S]*>/i.test(source) ? source.split(/\r?\n/).map((line) => {
    const safe = line.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>').replace(/_([^_]+?)_/g, '<em>$1</em>');
    if (line.startsWith('# ')) return `<h1>${safe.slice(2)}</h1>`;
    if (line.startsWith('## ')) return `<h2>${safe.slice(3)}</h2>`;
    if (line.startsWith('- ')) return `<ul><li>${safe.slice(2)}</li></ul>`;
    return `<p>${safe || '<br>'}</p>`;
  }).join('') : source;
  element.innerHTML = sanitizeRichContent(legacyMarkdown);
};

export const createNotesView = () => `
  <div class="notes-page">
    <div class="page-heading"><div><p class="eyebrow">KNOWLEDGE HUB</p><h2>Notes</h2><p class="text-secondary">Keep every useful idea close to your semester.</p></div><button class="button button--primary" type="button" data-note-create>+ New note</button></div>
    <div class="notes-layout">
      <aside class="notes-sidebar card" aria-label="Notes navigation">
        <div class="notes-sidebar__header"><h3>Your notes</h3><span class="text-secondary" data-notes-count>0 notes</span></div>
        <label class="field"><span class="sr-only">Search notes</span><input class="input" type="search" placeholder="Search notes..." data-note-search></label>
        <div class="notes-filters"><select class="input" data-note-category-filter aria-label="Filter by category"><option value="all">All categories</option></select><select class="input" data-note-subject-filter aria-label="Filter by subject"><option value="all">All subjects</option></select></div>
        <div class="notes-section"><p class="notes-section__label">Pinned</p><div class="notes-list" data-notes-pinned></div></div>
        <div class="notes-section"><p class="notes-section__label">All notes</p><div class="notes-list" data-notes-list></div></div>
        <div class="notes-empty" data-notes-empty hidden><strong>No notes found</strong><span>Try another search or create a new note.</span></div>
      </aside>
      <section class="notes-editor card" data-note-editor aria-label="Note editor">
        <div class="notes-editor__empty" data-note-editor-empty><div class="empty-state empty-state--compact"><div class="empty-state__icon" aria-hidden="true">✎</div><h3>Select a note to begin</h3><p>Create a note or choose one from your list.</p><button class="button button--secondary" type="button" data-note-create>Create a note</button></div></div>
        <div data-note-editor-form hidden>
          <div class="notes-editor__header"><div class="notes-editor__fields"><input class="notes-editor__title" type="text" maxlength="120" placeholder="Untitled note" aria-label="Note title" data-note-title><div class="notes-editor__meta"><span data-note-created></span><span data-note-updated></span></div></div><button class="icon-button" type="button" data-note-delete aria-label="Delete note">⌫</button></div>
          <div class="notes-editor__controls"><select class="input" data-note-subject aria-label="Subject"><option value="">No subject</option></select><select class="input" data-note-category aria-label="Category"></select><label class="checkbox-label"><input type="checkbox" data-note-pinned> Pin note</label></div>
          <div class="notes-editor__toolbar" role="toolbar" aria-label="Basic formatting"><button class="button button--ghost button--sm" type="button" data-note-format="bold"><strong>B</strong></button><button class="button button--ghost button--sm" type="button" data-note-format="italic"><em>I</em></button><button class="button button--ghost button--sm" type="button" data-note-format="heading">Heading</button><button class="button button--ghost button--sm" type="button" data-note-format="bullet">List</button></div>
          <div class="notes-editor__textarea notes-editor__content" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Note content" data-note-content data-placeholder="Start writing your note..."></div>
          <div class="notes-editor__footer"><span class="text-secondary" data-note-save-status>Unsaved new note</span><span class="text-secondary">Formatting uses simple markdown shortcuts.</span></div>
        </div>
      </section>
    </div>
  </div>`;

const inlineText = (parent, text) => {
  const source = String(text ?? '');
  const pattern = /\*\*([^*]+?)\*\*|_([^_]+?)_/g;
  let cursor = 0;
  let match;
  while ((match = pattern.exec(source))) {
    if (match.index > cursor) parent.append(document.createTextNode(source.slice(cursor, match.index)));
    const element = document.createElement(match[1] !== undefined ? 'strong' : 'em');
    element.textContent = match[1] ?? match[2];
    parent.append(element);
    cursor = pattern.lastIndex;
  }
  if (cursor < source.length) parent.append(document.createTextNode(source.slice(cursor)));
};

const renderPreview = (preview, content) => {
  if (!preview) return;
  clear(preview);
  const lines = String(content ?? '').split(/\r?\n/);
  let list = null;
  lines.forEach((line) => {
    if (line.startsWith('- ')) { if (!list) { list = document.createElement('ul'); preview.append(list); } const item = document.createElement('li'); inlineText(item, line.slice(2)); list.append(item); return; }
    list = null;
    if (!line.trim()) return;
    const element = document.createElement(line.startsWith('## ') ? 'h4' : line.startsWith('# ') ? 'h3' : 'p');
    inlineText(element, line.replace(/^#{1,2} /, '')); preview.append(element);
  });
  if (!preview.firstChild) { const empty = document.createElement('p'); empty.className = 'text-secondary'; empty.textContent = 'Your formatted preview will appear here.'; preview.append(empty); }
};

export const mountNotes = ({ root, openModal, closeModal, showToast }) => {
  const notes = readCollection('notes');
  const subjects = readCollection('subjects');
  const elements = {
    pinned: root.querySelector('[data-notes-pinned]'), list: root.querySelector('[data-notes-list]'), empty: root.querySelector('[data-notes-empty]'), count: root.querySelector('[data-notes-count]'), search: root.querySelector('[data-note-search]'), categoryFilter: root.querySelector('[data-note-category-filter]'), subjectFilter: root.querySelector('[data-note-subject-filter]'), editorEmpty: root.querySelector('[data-note-editor-empty]'), form: root.querySelector('[data-note-editor-form]'), title: root.querySelector('[data-note-title]'), subject: root.querySelector('[data-note-subject]'), category: root.querySelector('[data-note-category]'), pinnedInput: root.querySelector('[data-note-pinned]'), content: root.querySelector('[data-note-content]'), preview: root.querySelector('[data-note-preview]'), created: root.querySelector('[data-note-created]'), updated: root.querySelector('[data-note-updated]'), status: root.querySelector('[data-note-save-status]')
  };
  Object.defineProperty(elements.content, 'value', { configurable: true, get: () => getContent(elements.content), set: (value) => setContent(elements.content, value) });
  let selectedId = null; let dirty = false; let saveTimer = null;
  NOTE_CATEGORIES.forEach((item) => { option(elements.category, item, item); option(elements.categoryFilter, item, item); });
  subjects.forEach((subject) => { option(elements.subject, subject.id, subject.name); option(elements.subjectFilter, subject.id, subject.name); });
  const subjectName = (id) => subjects.find((subject) => subject.id === id)?.name || 'No subject';
  const current = () => notes.find((note) => note.id === selectedId);
  const filtered = () => notes.filter((note) => { const term = elements.search.value.trim().toLowerCase(); return (!term || `${note.title} ${note.content}`.toLowerCase().includes(term)) && (elements.categoryFilter.value === 'all' || note.category === elements.categoryFilter.value) && (elements.subjectFilter.value === 'all' || note.subjectId === elements.subjectFilter.value); });
  const renderItem = (note) => { const button = document.createElement('button'); button.type = 'button'; button.className = `note-list-item${note.id === selectedId ? ' note-list-item--active' : ''}`; button.dataset.noteSelect = note.id; const title = document.createElement('strong'); title.className = 'note-list-item__title'; title.textContent = note.title || 'Untitled note'; const meta = document.createElement('span'); meta.className = 'note-list-item__meta'; meta.textContent = `${subjectName(note.subjectId)} · ${note.category || 'Lecture'}`; const date = document.createElement('small'); date.textContent = dateLabel(note.updatedAt || note.createdAt); button.append(title, meta, date); if (note.pinned) { const pin = document.createElement('span'); pin.className = 'note-pin'; pin.textContent = 'Pinned'; button.append(pin); } return button; };
  const renderLists = () => { clear(elements.pinned); clear(elements.list); const visible = filtered(); visible.filter((note) => note.pinned).forEach((note) => elements.pinned.append(renderItem(note))); visible.filter((note) => !note.pinned).forEach((note) => elements.list.append(renderItem(note))); elements.empty.hidden = visible.length > 0; elements.count.textContent = `${notes.length} note${notes.length === 1 ? '' : 's'}`; };
  const setEditor = (note) => { elements.editorEmpty.hidden = Boolean(note); elements.form.hidden = !note; if (!note) return; elements.title.value = note.title || ''; elements.subject.value = note.subjectId || ''; elements.category.value = note.category || NOTE_CATEGORIES[0]; elements.pinnedInput.checked = Boolean(note.pinned); setContent(elements.content, note.content || ''); elements.created.textContent = `Created ${dateLabel(note.createdAt)}`; elements.updated.textContent = `Updated ${dateLabel(note.updatedAt || note.createdAt)}`; elements.status.textContent = 'Saved'; };
  const save = () => { saveTimer = null; const content = elements.content.value; const title = elements.title.value.trim() || (content.trim() ? 'Untitled note' : ''); const result = validateNoteInput({ title, content, subjectId: elements.subject.value, category: elements.category.value, pinned: elements.pinnedInput.checked }, subjects); if (!result.valid) { elements.status.textContent = result.errors.title || result.errors.subjectId || result.errors.category || result.errors.content; return false; } const existing = current(); const record = existing ? updateRecord('notes', existing.id, result.value) : insertRecord('notes', result.value); if (!existing) { notes.push(record); selectedId = record.id; } else Object.assign(existing, record); dirty = false; elements.status.textContent = 'Saved just now'; setEditor(record); renderLists(); return true; };
  const scheduleSave = () => { dirty = true; elements.status.textContent = 'Saving...'; clearTimeout(saveTimer); saveTimer = setTimeout(save, 600); renderPreview(elements.preview, elements.content.value); };
  const create = () => { selectedId = null; elements.editorEmpty.hidden = true; elements.form.hidden = false; elements.title.value = ''; elements.subject.value = ''; elements.category.value = NOTE_CATEGORIES[0]; elements.pinnedInput.checked = false; elements.content.value = ''; elements.created.textContent = ''; elements.updated.textContent = ''; elements.status.textContent = 'Unsaved new note'; dirty = true; renderPreview(elements.preview, ''); renderLists(); elements.title.focus(); };
  const select = (id) => { if (dirty && !save()) return; selectedId = id; dirty = false; setEditor(current()); renderLists(); };
  const deleteSelected = () => { const note = current(); if (!note) return; const body = `<p>Delete <strong>${note.title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</strong>? This cannot be undone.</p><div class="cluster"><button class="button button--danger" type="button" data-note-confirm-delete>Delete note</button><button class="button button--secondary" type="button" data-modal-close>Cancel</button></div>`; openModal({ title: 'Delete note', body }); };
  const format = (kind) => { elements.content.focus(); if (kind === 'bold') document.execCommand('bold'); if (kind === 'italic') document.execCommand('italic'); if (kind === 'heading') document.execCommand('formatBlock', false, 'h2'); if (kind === 'bullet') document.execCommand('insertUnorderedList'); elements.content.dispatchEvent(new Event('input', { bubbles: true })); };
  const applyMarkdownShortcuts = () => { const text = elements.content.innerText || ''; if (!(/\*\*[^*]+\*\*/.test(text) || /(^|\n)#{1,2} .+/.test(text) || /(^|\n)- .+/.test(text))) return; const selection = window.getSelection(); setContent(elements.content, text); const range = document.createRange(); range.selectNodeContents(elements.content); range.collapse(false); selection?.removeAllRanges(); selection?.addRange(range); };
  const onClick = (event) => { const createButton = event.target.closest('[data-note-create]'); if (createButton) return create(); const item = event.target.closest('[data-note-select]'); if (item) return select(item.dataset.noteSelect); const formatButton = event.target.closest('[data-note-format]'); if (formatButton) return format(formatButton.dataset.noteFormat); if (event.target.closest('[data-note-delete]')) return deleteSelected(); if (event.target.closest('[data-note-confirm-delete]')) { const note = current(); if (note) { deleteRecord('notes', note.id); notes.splice(notes.indexOf(note), 1); selectedId = null; dirty = false; closeModal(); setEditor(null); renderLists(); showToast({ message: 'Note deleted.', tone: 'primary' }); } } };
  const onInput = (event) => { if (event.target.matches('[data-note-search], [data-note-category-filter], [data-note-subject-filter]')) return renderLists(); if (event.target.matches('[data-note-content]')) applyMarkdownShortcuts(); if (event.target.matches('[data-note-title], [data-note-content], [data-note-subject], [data-note-category], [data-note-pinned]')) scheduleSave(); };
  const beforeUnload = (event) => { if (dirty) { event.preventDefault(); event.returnValue = ''; } };
  const onToolbarMouseDown = (event) => { if (event.target.closest('[data-note-format]')) event.preventDefault(); };
  root.addEventListener('click', onClick); document.addEventListener('click', onClick); root.addEventListener('mousedown', onToolbarMouseDown); root.addEventListener('input', onInput); root.addEventListener('change', onInput); window.addEventListener('beforeunload', beforeUnload); renderLists(); renderPreview(elements.preview, '');
  return () => { clearTimeout(saveTimer); if (dirty && elements.form && !elements.form.hidden) save(); root.removeEventListener('click', onClick); document.removeEventListener('click', onClick); root.removeEventListener('mousedown', onToolbarMouseDown); root.removeEventListener('input', onInput); root.removeEventListener('change', onInput); window.removeEventListener('beforeunload', beforeUnload); };
};
