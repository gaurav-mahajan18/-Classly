import { createSubjectsView } from '../features/subjects/index.js';
import { createAttendanceView } from '../features/attendance/index.js';
import { createPlannerView } from '../features/planner/index.js';
import { createExamsView } from '../features/exams/index.js';
import { createTimetableView } from '../features/timetable/index.js';
import { createSyllabusView } from '../features/syllabus/index.js';
import { createNotesView } from '../features/notes/index.js';
import { createDashboardView } from '../features/dashboard/dashboard-manager.js';
import { createProductivityView } from '../features/productivity/index.js';
import { createSettingsView } from '../features/settings/index.js';

const routes = Object.freeze([
  { path: '/', label: 'Dashboard', feature: 'dashboard', breadcrumb: 'Dashboard' },
  { path: '/planner', label: 'Study Planner', feature: 'planner', breadcrumb: 'Study Planner' },
  { path: '/subjects', label: 'Subjects', feature: 'subjects', breadcrumb: 'Subjects' },
  { path: '/attendance', label: 'Attendance', feature: 'attendance', breadcrumb: 'Attendance' },
  { path: '/exams', label: 'Exams', feature: 'exams', breadcrumb: 'Exams' },
  { path: '/timetable', label: 'Timetable', feature: 'timetable', breadcrumb: 'Timetable' },
  { path: '/syllabus', label: 'Syllabus', feature: 'syllabus', breadcrumb: 'Syllabus' },
  { path: '/notes', label: 'Notes', feature: 'notes', breadcrumb: 'Notes' },
  { path: '/analytics', label: 'Analytics', feature: 'analytics', breadcrumb: 'Analytics' },
  { path: '/productivity', label: 'Productivity', feature: 'productivity', breadcrumb: 'Productivity' },
  { path: '/settings', label: 'Settings', feature: 'settings', breadcrumb: 'Settings' },
]);

const getCurrentRoute = () => routes.find((route) => route.path === window.location.pathname) ?? routes[0];
const placeholderView = (route) => `
  <div class="page-heading"><div><p class="eyebrow">CLASSLY MODULE</p><h2>${route.label}</h2><p class="text-secondary">This workspace is reserved for your ${route.label.toLowerCase()}.</p></div></div>
  <section class="card"><div class="card__body"><div class="empty-state"><div class="empty-state__icon" aria-hidden="true">o</div><h3>${route.label} is ready to be shaped</h3><p>The application shell is connected. Feature functionality will be added here in a focused next step.</p></div></div></section>
`;

export const createRouter = ({ pageRoot, state, onRouteChange }) => {
  const render = () => {
    const route = getCurrentRoute();
    pageRoot.innerHTML = route.path === '/'
      ? createDashboardView()
      : route.path === '/subjects'
        ? createSubjectsView()
        : route.path === '/attendance'
          ? createAttendanceView()
        : route.path === '/planner'
          ? createPlannerView()
        : route.path === '/exams'
          ? createExamsView()
        : route.path === '/timetable'
          ? createTimetableView()
        : route.path === '/syllabus'
          ? createSyllabusView()
        : route.path === '/notes'
          ? createNotesView()
        : route.path === '/productivity'
          ? createProductivityView()
        : route.path === '/settings'
          ? createSettingsView()
        : placeholderView(route);
    state.setCurrentRoute(route.path);
    onRouteChange?.(route);
  };

  const navigate = (path) => {
    const route = routes.find((item) => item.path === path);
    if (!route) return;
    if (window.location.pathname !== path) window.history.pushState({}, '', path);
    render();
  };

  const start = () => {
    window.addEventListener('popstate', render);
    render();
  };

  return { start, render, navigate, routes };
};

