# Classly

**Your Semester. Your Control.**

Classly is a frontend-only student productivity and academic management application. It is built with HTML5, CSS3, vanilla JavaScript, Vite, Chart.js, and browser LocalStorage.

## Features

- Data-driven academic dashboard and charts
- Subjects, attendance, planner, exams, timetable, syllabus, and notes
- Pomodoro productivity tools and study-session history
- Settings, notifications, JSON backup/restore, CSV export, and printable reports

## Requirements

- Node.js 18+ recommended
- npm

## Local development

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Classly is entirely client-side; it does not require a server, database, login system, or API configuration.

## Production build

```bash
npm run build
npm run preview
```

The production output is generated in `dist/`. Deploy that directory as a static website.

## Vercel deployment

Use the Vite preset with:

- Build command: `npm run build`
- Output directory: `dist`
- Install command: `npm install`

The included `vercel.json` rewrites client-side routes to `index.html`, allowing direct navigation to routes such as `/subjects` and `/settings`.

## LocalStorage limitations

Classly stores data locally in the current browser profile and device through its centralized storage service. There is no cloud sync or multi-device synchronization. Clearing site data, private browsing cleanup, browser policies, or storage eviction can remove data. Storage capacity is browser-dependent. If LocalStorage is unavailable, Classly can operate in memory-only mode, but those changes will not survive a refresh.

## JSON backup and restore

Use **Settings → Data management → Export full JSON backup** regularly. The backup contains the complete workspace and schema version.

To restore, export a current backup first, select the JSON file, review the schema version and record counts, then confirm replacement. Invalid JSON, unsupported future schema versions, and invalid application data are rejected before replacement.

## CSV and PDF reports

Settings provides CSV export for selected modules. Academic and attendance reports open in a print-ready window; choose **Save as PDF** in the browser print dialog.

## Notifications

Notifications are generated locally from current records and appear in the in-app center. Browser notifications require explicit permission. Classly has no backend push service, and local reminders may require the application to remain open.

## Project structure

```text
src/app/          Application boot and routing
src/components/   Shared UI components
src/features/     Independent product modules
src/services/     Storage, backup, export, and notifications
src/styles/       Design system and responsive styles
tests/            Tests for pure validation and data utilities
```
