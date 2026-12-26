# Classly architecture

## Folder responsibilities

- `src/app/` contains application-wide orchestration: the bootstrap entry point, scalable route definitions, and shared in-memory state.
- `src/components/` contains reusable, presentation-focused UI components shared across features.
- `src/features/` contains independent feature boundaries. Each feature owns its future views, state adapters, and business rules; feature code should not reach into another feature directly.
- `src/services/` contains cross-feature infrastructure such as versioned LocalStorage persistence, JSON backup/restore, and export adapters.
- `src/utils/` contains small, side-effect-free helpers for dates, validation, formatting, and common operations.
- `src/styles/` contains global design tokens, resets, layout primitives, shared component styles, and responsive rules.
- `src/assets/` is the home for static images, icons, and other imported assets.
- `tests/` is reserved for automated tests as feature behavior is implemented.

## Dependency direction

The application bootstraps from `src/app/main.js`. The router and state modules coordinate the application shell, while features may depend on shared components, services, utilities, and styles. Shared modules must not import feature modules. Features must not import each other. This keeps dependencies one-directional and prevents circular imports.

The current feature and component files are intentionally minimal stubs. They establish the boundaries and naming conventions without implementing Classly product functionality.
