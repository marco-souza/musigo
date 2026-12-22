# Musigo Agent Instructions

- Read [PRD.md](PRD.md), [HANDOFF.md](HANDOFF.md), [CONTEXT.md](CONTEXT.md),
  and [backlog.md](backlog.md) before making changes. Do not write code until
  the applicable PRD scope is approved.
- Follow Laravel Go conventions. Use SQLite and mise-managed tools. Prefer the
  browser and Go standard library over new dependencies where they fit.
- Keep V1 loopback-only and single-user. Keep cross-platform behavior explicit;
  do not assume a macOS path, shell, or binary on other hosts.
- Validate inputs before invoking media tools. Pass arguments directly without
  a shell. Keep Brave cookies on the host and out of storage and logs.
- Checks, sync, and source replacement never remove local audio. Deduplicate
  audio by YouTube video ID, not title or playlist.
- Only explicit, confirmed playlist deletion may move MP3s to OS Trash.
  Preserve shared downloads and tracks outside the selected playlist, never
  fall back to permanent deletion, and keep user-visible failures retryable.
- Use [DESIGN.md](DESIGN.md) for UI work. Keep the library first and make
  player and sync states accessible without depending on color alone.
- Keep React state local to its owner. Pass nearby consumers props. Manage
  feature state with `useReducer` in feature hooks under `resources/js/hooks/`,
  not with coordinated `useState` setters. Keep pure reducers and request logic
  in `resources/js/services/` and test them without mounting React. Reuse an
  existing reducer when adding another way to trigger its actions. Keep simple
  view-only state local and derive values instead of storing copies.
- Reserve context for playback shared across pages. Keep clock updates
  separate from track and queue consumers. Keep Inertia props authoritative
  for server data, and cancel or ignore requests that outlive their owner.
- Import frontend modules through `@/` (`resources/js/`) and stylesheets
  through `@css/` (`resources/css/`), including from tests. Do not use
  relative module imports.
- Test changed behavior and mark backlog tasks complete only once verified.
  Keep editing and stem separation out of V1.
