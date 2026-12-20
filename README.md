# Musigo

Musigo is a local web app for building and playing a music library from YouTube
playlists you're authorized to download. Add a playlist, check for updates,
sync new tracks as MP3s, and play them in your browser.

## Local setup

From the project root, with Git and mise installed:

```sh
mise trust
mise install
cp .env.example .env
mise exec -- npm ci
mise exec -- npm run build
mise exec -- lefthook install
mise exec -- go run . key:generate
mise exec -- go run . migrate
mise exec -- go run .
```

Run this setup once; don't overwrite an existing `.env`. On Windows PowerShell,
use `Copy-Item .env.example .env` instead of `cp`.

Open [Musigo on localhost](http://127.0.0.1:8000). SQLite data lives in
`storage/database.sqlite`; no separate database server is needed.

## Checks

```sh
mise exec -- go test ./...
mise exec -- npm run check
```

Lefthook runs these checks before commits.

## Status

The Laravel Go + SQLite scaffold is ready. The library UI, playlist sync, and
player are not implemented yet. V1 targets macOS, Windows, and Linux; the
scaffold has been run on macOS.

## Project docs

- [V1 PRD](PRD.md) — requirements and acceptance criteria.
- [Design system](DESIGN.md) — palette, components, and interaction states.
- [Backlog](backlog.md) — checklist organized by epic.
- [Handoff](HANDOFF.md) — implementation starting point.
- [Context](CONTEXT.md) — shared vocabulary.
- [Contributor instructions](AGENTS.md) — project rules.
