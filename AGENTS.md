# AGENTS.md

## Project identity

- **Name:** Classly
- **Tagline:** Your Semester. Your Control.
- **Purpose:** A modern student productivity and academic management web application.

This is a frontend-only application. It must remain useful without a server, account, or network connection after its static assets have loaded.

## Technology and runtime boundaries

Use the following technologies and keep the implementation browser-native wherever practical:

- HTML5 for semantic document structure.
- CSS3 for layout, responsive behavior, visual design, and component states.
- Vanilla JavaScript using ES modules for application behavior.
- Vite for local development and production builds.
- `localStorage` for durable client-side persistence.
- Chart.js for data visualizations when a chart is required.
- jsPDF only when a PDF export feature is required.

Do not add a backend, database server, authentication or login flow, signup flow, cloud synchronization, API server, or server-side rendering. Do not introduce paid dependencies. Keep dependencies to the smallest reasonable set and prefer existing project capabilities.

## Repository structure

Organize code by responsibility. Keep the entry point small and make feature boundaries obvious. A suitable structure is:

```text
/
├── index.html
├── package.json
├── src/
│   ├── main.js                 # Application bootstrap only
│   ├── style.css               # Global styles and shared design tokens
│   ├── components/             # Reusable UI components
│   ├── features/               # Feature-specific modules
│   ├── services/               # Storage, export, and other shared services
│   └── utils/                  # Small, pure helper functions
└── AGENTS.md
```

Do not create folders merely for symmetry. Add a directory when it provides a clear ownership boundary. Keep files small and manageable; split a file when it has multiple unrelated responsibilities or becomes difficult to test and review.

## Architecture rules

### Modular JavaScript

- Use ES module `import` and `export` statements.
- Give each module one clear responsibility.
- Keep DOM rendering, state management, persistence, and business rules separate.
- Prefer pure functions for transformations and calculations.
- Use reusable components or rendering functions for repeated UI patterns.
- Avoid global mutable state. If shared state is needed, define an explicit state module and document its update flow.
- Avoid duplicated selectors, event logic, formatting logic, and validation rules.
- Use event delegation where it simplifies dynamic lists and repeated controls.
- Clean up event listeners and chart instances when views are replaced.

### HTML

- Use semantic HTML5 elements such as `header`, `nav`, `main`, `section`, `form`, and `footer` where appropriate.
- Keep the base document accessible and usable before feature-specific JavaScript runs where practical.
- Associate every form control with a visible `label`.
- Use real buttons for actions and links for navigation; do not use clickable `div` elements.
- Keep heading levels logical and provide a single clear page heading.
- Use `aria-*` attributes only when native semantics are insufficient.
- Ensure dynamic status, validation, loading, and error messages are exposed appropriately to assistive technology.

### CSS

- Keep styles modular and avoid broad selectors that create accidental coupling.
- Define shared colors, spacing, typography, radii, and shadows as CSS custom properties.
- Use responsive layouts that work on desktop, tablet, and mobile widths.
- Prefer flexible layout primitives such as Grid, Flexbox, `minmax()`, and `clamp()`.
- Provide visible keyboard focus styles and respect `prefers-reduced-motion`.
- Do not rely on color alone to communicate status or validation.
- Avoid inline styles unless a value is genuinely computed at runtime.

### Naming and maintainability

- Use meaningful names that describe intent, not implementation details.
- Use `camelCase` for JavaScript variables and functions, `PascalCase` for component-like constructors or modules when appropriate, and consistent `kebab-case` for CSS classes and files.
- Prefer `const`; use `let` only for values that must change. Do not use `var`.
- Keep functions focused and avoid hidden side effects.
- Add comments for non-obvious decisions, constraints, or data migrations—not for self-explanatory code.
- Do not rewrite unrelated modules or perform broad formatting changes during a feature task.

## LocalStorage and data management

All persistence must go through one centralized LocalStorage service. Feature modules must not call `localStorage` directly.

The storage service must:

- Use a single, documented application storage key or key namespace.
- Store a versioned JSON schema, including a schema version field.
- Validate and normalize data when reading it.
- Handle missing, malformed, or inaccessible storage without crashing the application.
- Persist changes automatically at deliberate state boundaries rather than on every incidental DOM mutation.
- Keep storage serialization and deserialization in one place.
- Provide a migration path whenever the schema changes.
- Preserve unknown data during migrations when it is safe to do so.

JSON backup and restore must be supported through explicit user actions. Before importing, validate the complete payload, schema version, required fields, and value types. Never silently overwrite user data: explain the consequence and require a clear confirmation before replacement. Prefer a merge or an explicit replace choice when the feature supports both. If an import fails, retain the existing data unchanged and show an actionable error.

## Input validation and error handling

- Validate at the UI boundary and again before state or storage updates.
- Normalize user input deliberately; do not unexpectedly change user-entered content.
- Reject invalid dates, numbers, ranges, duplicate identifiers, and missing required values with specific messages.
- Prevent invalid form submission and return focus to the first invalid control when appropriate.
- Do not use `alert()` as the primary error UI.
- Show errors in the relevant context and provide a recovery action when possible.
- Catch expected failures from storage, parsing, exports, and third-party libraries.
- Never hide errors by silently falling back to data loss or an empty state.
- Avoid exposing stack traces or internal implementation details to users.

## Product and visual design

Classly should feel like a premium, modern SaaS product for students:

- Use a professional navy and blue visual identity.
- Use clean white or light backgrounds with restrained contrast and clear hierarchy.
- Maintain consistent spacing, typography, border radii, and control sizing.
- Design for desktop, tablet, and mobile rather than treating mobile as an afterthought.
- Make primary actions obvious and keep navigation predictable.
- Use polished empty, loading, success, and error states for every data-driven view.
- Empty states should explain what is missing and offer a useful next action.
- Loading states should prevent confusing layout shifts and duplicate submissions.
- Error states should explain the problem plainly and preserve user data.
- Keep charts legible, responsive, and understandable without relying on color alone.

## Accessibility requirements

- Support keyboard navigation for all workflows.
- Maintain sufficient text and control contrast.
- Keep focus visible and manage focus after dialogs, navigation changes, and validation failures.
- Use accessible names for icon-only buttons and meaningful alternative text for informative images.
- Ensure dialogs can be closed with the keyboard and do not allow focus to escape unintentionally.
- Respect reduced-motion preferences.
- Test responsive layouts with zoom and narrow viewport widths.

## Development workflow

Before changing code:

1. Inspect the relevant files, existing scripts, and current behavior.
2. Identify the smallest set of modules that own the requested change.
3. Check whether an existing utility, component, style token, or storage method can be reused.

While changing code:

1. Work on one feature or coherent change at a time.
2. Preserve existing functionality and data.
3. Keep the change localized; do not rewrite unrelated modules.
4. Add or update empty, loading, validation, and error states as the feature requires.
5. Keep the implementation frontend-only and within the approved technology boundaries.

After changing code:

1. Test the implemented behavior manually in the browser at desktop, tablet, and mobile widths as relevant.
2. Test valid input, invalid input, empty data, persistence reloads, and recovery paths.
3. Run `npm run build` after major changes.
4. Run any available project checks and report failures clearly.
5. Report all changed files and the exact test or build results.

## Required verification commands

From the project root, use:

```bash
npm install
npm run dev
npm run build
```

`npm run dev` is a long-running process; confirm that the Vite server starts and then stop it cleanly. Do not claim a command passed unless it was actually run and completed successfully. If the environment prevents a check, report the blocker and the command that remains unverified.

## Change discipline

- Do not add application modules until the task explicitly requests them.
- Do not add backend or cloud infrastructure.
- Do not add authentication, login, signup, or API calls.
- Do not delete useful existing files without a clear reason.
- Do not commit secrets, generated credentials, local user data, or unnecessary build output.
- Do not silently change or discard persisted user data.
- When a requirement is ambiguous and would materially change the product or data model, ask for clarification before implementing it.

