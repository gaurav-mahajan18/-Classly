import { formatCurrentDate } from '../utils/dates.js';

const escapeHtml = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
const initials = (name) => String(name || 'Student').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('') || 'ST';

export const createNavbar = ({ title, breadcrumb, profile = {} }) => {
  const studentName = String(profile.studentName || '').trim() || 'Student';
  const workspaceLabel = String(profile.collegeName || '').trim() || 'My workspace';
  return `
  <header class="topbar">
    <div class="topbar__leading">
      <button class="icon-button topbar__menu" type="button" data-sidebar-open aria-label="Open navigation">☰</button>
      <div>
        <p class="breadcrumb">Workspace <span aria-hidden="true">/</span> ${breadcrumb}</p>
        <h1 class="topbar__title">${title}</h1>
      </div>
    </div>
    <div class="topbar__actions">
      <button class="icon-button" type="button" data-search-open aria-label="Open search">⌕</button>
      <button class="icon-button notification-button" type="button" data-notifications aria-label="View notifications">♢<span class="notification-button__dot" aria-hidden="true"></span></button>
      <time class="topbar__date" datetime="${new Date().toISOString().slice(0, 10)}">${formatCurrentDate()}</time>
      <div class="profile-menu">
        <button class="profile-trigger" type="button" data-profile-toggle aria-expanded="false" aria-controls="profile-menu">
          <span class="avatar" aria-hidden="true">${escapeHtml(initials(studentName))}</span>
          <span class="profile-trigger__text"><strong>${escapeHtml(studentName)}</strong><small>${escapeHtml(workspaceLabel)}</small></span>
          <span class="profile-trigger__chevron" aria-hidden="true">⌄</span>
        </button>
        <div class="profile-dropdown" id="profile-menu" hidden>
          <p class="profile-dropdown__heading">Workspace preferences</p>
          <button class="profile-dropdown__item" type="button" data-theme-toggle>Switch to dark theme</button>
        </div>
      </div>
    </div>
  </header>
`;
};

