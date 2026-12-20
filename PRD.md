# Musigo V1 PRD

**Status:** Approved

## Goal

A single-user, local web app that turns YouTube playlists the user is allowed
to download into a playable local music library. The home screen is the
playlist library, not an editor or a processing dashboard.

## 1. Add Playlist

- Open to a playlist-first library with a clear **Add playlist** action.
- Accept a YouTube playlist URL, validate it, and save the playlist once by
  source ID. Adding a playlist does not fetch or download anything.
- Show saved playlists and their last successful check status. Open a playlist
  to see its tracks in source order and their download states.
- Link to the local library so downloaded tracks remain playable after they
  leave a source playlist.

## 2. Check Updates + Sync New Tracks

- **Check for updates** is explicit, including the first check. No checks run
  at startup or on a timer.
- Keep **Sync** disabled until a successful check finds new tracks that need
  downloading. Show **Up to date** when all source tracks are local. Show
  failed tracks separately with a **Retry** action. An unsuccessful check
  does not show **Up to date** or remove existing memberships.
- A successful check updates playlist membership and source order. Removing a
  track from YouTube only removes the membership, never the local track or file.
- Download audio only as MP3 using yt-dlp and FFmpeg. Use the YouTube thumbnail
  as cover art and embed it when available; a missing image does not fail sync.
- Keep one file per YouTube video ID in the host's OS-standard `Music/Musigo`
  folder. SQLite records the track and its playlist memberships.
- Use the host's Brave profile locally when cookies are needed. Do not export,
  store, or log browser cookies.
- Show progress without blocking navigation. If a track fails, continue with
  the rest, show which track failed, and allow retry without re-downloading
  successful tracks.

## 3. Player

- Use a persistent in-browser player with cover art, track title, play/pause,
  previous/next, elapsed time, and a seekable waveform.
- Playing a playlist track starts it immediately and queues the remaining
  playable tracks in source order. Skip unavailable tracks in the queue.
- Keep playback going while navigating within Musigo. The waveform is for
  seeking, not editing.

## Design system

Use SoundCloud as the interaction reference: artwork-led lists, a prominent
waveform, and an always-visible bottom player. Use Musigo's own branding and a
blue, purple, and green palette: blue for primary actions and focus, purple for
playback and waveform progress, and green for successful states. Use text and
icons alongside color for status.

Use [DESIGN.md](DESIGN.md) for tokens and interaction states: typography,
spacing, surfaces, focus, buttons, playlist and track rows, status indicators,
and the player. Keep keyboard navigation and seek controls usable without a
mouse. No standalone component library.

## Operating constraints

- Target macOS, Windows, and Linux. Bind to loopback; access is from the same
  machine only, with no user accounts or login.
- Laravel Go with Inertia, React, TypeScript, and SQLite. Use mise to pin Go,
  Node, and media tools. Prefer binaries from upstream GitHub releases.
- No separate database server, cloud service, or desktop wrapper.

## Acceptance

- Adding a playlist makes no network request to YouTube. Checking an unchanged
  playlist leaves **Sync** disabled; checking after one new item enables sync
  for that item.
- Two playlists containing the same video share one MP3. Removing the video
  from one playlist preserves its file, library entry, and other membership.
- A failed item does not block other downloads, and retry does not duplicate
  files. When a thumbnail is unavailable, the track is still playable.
- In-browser playback can seek, advance through the playlist in order, and
  continue across navigation. Verify the core flow on all three host OSes.

## Out of scope

Audio editing, stem separation, scheduled or startup sync, custom library
locations, homelab or network access, and desktop packaging.
