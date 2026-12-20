# Musigo Agent Instructions

- Read [PRD.md](PRD.md), [HANDOFF.md](HANDOFF.md), and [backlog.md](backlog.md)
  before making changes. Do not write code until the PRD is approved.
- Follow Laravel Go conventions. Use SQLite and mise-managed tools. Prefer the
  browser and Go standard library over new dependencies where they fit.
- Keep V1 loopback-only and single-user. Keep cross-platform behavior explicit;
  do not assume a macOS path, shell, or binary on other hosts.
- Validate inputs before invoking media tools. Pass arguments directly without
  a shell. Keep Brave cookies on the host and out of storage and logs.
- Sync never deletes local files. Deduplicate audio by YouTube video ID, not
  title or playlist. Keep user-visible failures retryable.
- Use [DESIGN.md](DESIGN.md) for UI work. Keep the library first and make
  player and sync states accessible without depending on color alone.
- Test changed behavior and mark backlog tasks complete only once verified.
  Keep editing and stem separation out of V1.
