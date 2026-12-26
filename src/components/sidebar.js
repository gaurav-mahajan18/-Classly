const navigationItems = [
  { path: '/', label: 'Dashboard', icon: '⌂' },
  { path: '/planner', label: 'Study Planner', icon: '✓' },
  { path: '/subjects', label: 'Subjects', icon: '▦' },
  { path: '/attendance', label: 'Attendance', icon: '◷' },
  { path: '/exams', label: 'Exams', icon: '▤' },
  { path: '/timetable', label: 'Timetable', icon: '⊞' },
  { path: '/syllabus', label: 'Syllabus', icon: '≡' },
  { path: '/notes', label: 'Notes', icon: '✎' },
  { path: '/analytics', label: 'Analytics', icon: '↗' },
  { path: '/productivity', label: 'Productivity', icon: 'ϟ' },
  { path: '/settings', label: 'Settings', icon: '⚙' },
];

export const createSidebar = ({ currentPath = '/' } = {}) => `
  <aside class="sidebar" id="app-sidebar" aria-label="Primary navigation">
    <div class="sidebar__brand">
      <a class="brand" href="/" data-route="/" aria-label="Classly dashboard">
        <span class="brand__mark" aria-hidden="true">C</span>
        <span class="brand__wordmark">Classly</span>
      </a>
      <button class="icon-button sidebar__close" type="button" data-sidebar-close aria-label="Close navigation">×</button>
    </div>
    <p class="sidebar__label">Workspace</p>
    <nav class="sidebar__nav">
      ${navigationItems.map(({ path, label, icon }) => `
        <a class="nav-item${path === currentPath ? ' nav-item--active' : ''}" href="${path}" data-route="${path}"${path === currentPath ? ' aria-current="page"' : ''}>
          <span class="nav-item__icon" aria-hidden="true">${icon}</span>
          <span>${label}</span>
        </a>
      `).join('')}
    </nav>
    <div class="sidebar__footer">
      <p class="sidebar__tagline">Your Semester.<br />Your Control.</p>
    </div>
  </aside>
`;

export { navigationItems };

