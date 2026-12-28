import '../styles/reset.css';
import '../styles/variables.css';
import '../styles/layout.css';
import '../styles/components.css';
import '../styles/responsive.css';
import { createModal, closeModal, openModal } from '../components/modal.js';
import { createNavbar } from '../components/navbar.js';
import { createSidebar } from '../components/sidebar.js';
import { createToastRegion, showToast } from '../components/toast.js';
import { mountSubjects } from '../features/subjects/index.js';
import { mountAttendance } from '../features/attendance/index.js';
import { mountPlanner } from '../features/planner/index.js';
import { mountExams } from '../features/exams/index.js';
import { mountTimetable } from '../features/timetable/index.js';
import { mountSyllabus } from '../features/syllabus/index.js';
import { mountNotes } from '../features/notes/index.js';
import { mountDashboard } from '../features/dashboard/dashboard-manager.js';
import { mountProductivity } from '../features/productivity/index.js';
import { mountSettings } from '../features/settings/index.js';
import { getNotifications } from '../services/notifications.js';
import { readApplicationData } from '../services/storage.js';
import { createAppState } from './state.js';
import { createRouter } from './router.js';

const appRoot = document.querySelector('#app');
const state = createAppState();
const escapeNotificationText = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

appRoot.innerHTML = `
  <div class="app-frame">
    <div class="sidebar-scrim" data-sidebar-scrim hidden></div>
    <div data-sidebar-mount></div>
    <div class="app-main">
      <div data-navbar-mount></div>
      <main class="page-content" id="main-content" tabindex="-1" data-page-root></main>
    </div>
    ${createModal()}
    ${createToastRegion()}
  </div>
`;


const pageRoot = appRoot.querySelector('[data-page-root]');
const sidebarMount = appRoot.querySelector('[data-sidebar-mount]');
const navbarMount = appRoot.querySelector('[data-navbar-mount]');
const sidebarScrim = appRoot.querySelector('[data-sidebar-scrim]');
let subjectsCleanup = null;
let attendanceCleanup = null;
let plannerCleanup = null;
let examsCleanup = null;
let timetableCleanup = null;
let syllabusCleanup = null;
let notesCleanup = null;
let dashboardCleanup = null;
let productivityCleanup = null;
let settingsCleanup = null;

const closeSidebar = () => {
  appRoot.classList.remove('sidebar-is-open');
  sidebarScrim.hidden = true;
};

const openSidebar = () => {
  appRoot.classList.add('sidebar-is-open');
  sidebarScrim.hidden = false;
};

const renderNavigation = (route) => {
  subjectsCleanup?.();
  subjectsCleanup = null;
  attendanceCleanup?.();
  attendanceCleanup = null;
  plannerCleanup?.();
  plannerCleanup = null;
  examsCleanup?.();
  examsCleanup = null;
  timetableCleanup?.();
  timetableCleanup = null;
  syllabusCleanup?.();
  syllabusCleanup = null;
  notesCleanup?.();
  notesCleanup = null;
  dashboardCleanup?.();
  dashboardCleanup = null;
  productivityCleanup?.();
  productivityCleanup = null;
  settingsCleanup?.();
  settingsCleanup = null;
  const profile = readApplicationData().profile ?? {};
  sidebarMount.innerHTML = createSidebar({ currentPath: route.path });
  navbarMount.innerHTML = createNavbar({ title: route.label, breadcrumb: route.breadcrumb, profile });
  const greeting = pageRoot.querySelector('[data-dashboard-greeting]');
  if (greeting) greeting.textContent = `Good to see you, ${String(profile.studentName || 'Student').trim() || 'Student'}.`;
  if (route.path === '/subjects') {
    subjectsCleanup = mountSubjects({
      root: pageRoot,
      openModal,
      closeModal,
      showToast,
      onChanged: () => {
        if (state.getState().currentRoute === '/') router.render();
      },
    });
  }
  if (route.path === '/attendance') {
    attendanceCleanup = mountAttendance({ root: pageRoot, openModal, closeModal, showToast });
  }
  if (route.path === '/planner') {
    plannerCleanup = mountPlanner({ root: pageRoot, openModal, closeModal, showToast });
  }
  if (route.path === '/exams') {
    examsCleanup = mountExams({ root: pageRoot, openModal, closeModal, showToast });
  }
  if (route.path === '/timetable') {
    timetableCleanup = mountTimetable({ root: pageRoot, openModal, closeModal, showToast });
  }
  if (route.path === '/syllabus') {
    syllabusCleanup = mountSyllabus({ root: pageRoot, openModal, closeModal, showToast });
  }
  if (route.path === '/notes') {
    notesCleanup = mountNotes({ root: pageRoot, openModal, closeModal, showToast });
  }
  if (route.path === '/') {
    dashboardCleanup = mountDashboard({ root: pageRoot });
  }
  if (route.path === '/productivity') {
    productivityCleanup = mountProductivity({ root: pageRoot, showToast });
  }
  if (route.path === '/settings') {
    settingsCleanup = mountSettings({ root: pageRoot, openModal, closeModal, showToast });
  }
};

const router = createRouter({ pageRoot, state, onRouteChange: renderNavigation });
router.start();

const refreshProfilePresentation = () => {
  const route = router.routes.find((item) => item.path === state.getState().currentRoute) ?? router.routes[0];
  const profile = readApplicationData().profile ?? {};
  navbarMount.innerHTML = createNavbar({ title: route.label, breadcrumb: route.breadcrumb, profile });
  const greeting = pageRoot.querySelector('[data-dashboard-greeting]');
  if (greeting) greeting.textContent = `Good to see you, ${String(profile.studentName || 'Student').trim() || 'Student'}.`;
};

window.addEventListener('classly:data-changed', refreshProfilePresentation);

const toggleProfileMenu = () => {
  const trigger = appRoot.querySelector('[data-profile-toggle]');
  const menu = appRoot.querySelector('[data-profile-toggle] + .profile-dropdown');
  if (!trigger || !menu) return;
  const willOpen = menu.hidden;
  menu.hidden = !willOpen;
  trigger.setAttribute('aria-expanded', String(willOpen));
};

const setTheme = (theme) => {
  document.documentElement.dataset.theme = theme;
  const accent = readApplicationData().settings?.accentColor || '#5b4bea';
  document.documentElement.style.setProperty('--color-primary', theme === 'dark' ? '#10b981' : accent);
  const toggle = appRoot.querySelector('[data-theme-toggle]');
  if (toggle) toggle.textContent = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
  showToast({ message: `${theme === 'dark' ? 'Dark' : 'Light'} theme enabled.`, tone: 'primary' });
};

const handleClick = (event) => {
  const routeLink = event.target.closest('[data-route]');
  if (routeLink) {
    event.preventDefault();
    router.navigate(routeLink.dataset.route);
    closeSidebar();
    return;
  }

  if (event.target.closest('[data-sidebar-open]')) openSidebar();
  if (event.target.closest('[data-sidebar-close]') || event.target.closest('[data-sidebar-scrim]')) closeSidebar();

  if (event.target.closest('[data-profile-toggle]')) toggleProfileMenu();

  if (event.target.closest('[data-theme-toggle]')) {
    const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
  }

  if (event.target.closest('[data-modal-close]') || event.target.closest('[data-modal-backdrop]') === event.target) closeModal();

  if (event.target.closest('[data-search-open]')) {
    openModal({
      title: 'Search Classly',
      body: '<p class="text-secondary">Search will become available when your academic modules contain data.</p><button class="button button--secondary" type="button" data-modal-close>Close</button>',
    });
  }

  if (event.target.closest('[data-notifications]')) {
    const notifications = getNotifications(readApplicationData());
    openModal({ title: 'Notification center', body: notifications.length ? `<div class="settings-notifications">${notifications.map((notification) => `<div class="settings-notification settings-notification--${escapeNotificationText(notification.tone)}"><strong>${escapeNotificationText(notification.title)}</strong><span>${escapeNotificationText(notification.message)}</span></div>`).join('')}</div><button class="button button--secondary" type="button" data-modal-close>Close</button>` : '<div class="empty-state empty-state--compact"><h3>No active notifications</h3><p>You are all caught up.</p><button class="button button--secondary" type="button" data-modal-close>Close</button></div>' });
  }
};

document.addEventListener('click', handleClick);

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeModal();
    closeSidebar();
    const trigger = appRoot.querySelector('[data-profile-toggle]');
    const menu = appRoot.querySelector('[data-profile-toggle] + .profile-dropdown');
    if (trigger && menu) {
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
    }
  }
});

const initialSettings = readApplicationData().settings;
document.documentElement.dataset.theme = initialSettings.theme || 'light';
document.documentElement.style.setProperty('--color-primary', initialSettings.theme === 'dark' ? '#10b981' : (initialSettings.accentColor || '#5b4bea'));

