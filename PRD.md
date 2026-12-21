# Musigo V1 PRD

**Status:** V1 approved, including playlist management, the player queue, and the PWA.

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
- On playable tracks in a playlist or the local library, **Play next** puts
  the track first in **Up next**, and **Add to queue** puts it last. Neither
  starts nor interrupts playback. Press **Play** to start an idle queue.
- Open **Queue** via its button or a non-control area of the dock. Show the
  current track and upcoming tracks in order, and allow playing or removing
  an upcoming entry directly.
- Hide the dock when nothing is selected or queued. Show it as soon as a
  track is queued. Keep it visible when paused and after the final track
  finishes so it can be replayed or followed by more tracks.
- Keep playback and queue edits across in-app navigation and resizing. Anchor
  the player below the desktop sidebar navigation, and use a bottom dock on
  narrow screens. The waveform is for seeking, not editing.

## 4. Playlist Management

- **Edit source** replaces a saved playlist's YouTube URL without contacting
  YouTube. Apply the same validation as **Add playlist**. Reject a source ID
  used by another saved playlist; saving the same source ID changes nothing.
- When the source changes, clear the old memberships, check status, and title
  and artwork from the old source. Keep all downloaded tracks in the local
  library. Show the replacement as unchecked and leave **Sync** disabled
  until the user checks it successfully and new tracks are available.
- **Delete playlist** removes a playlist from Musigo, not from YouTube.
  Before confirmation, name the playlist and list the local MP3s that will
  move to the OS Trash. Explain that downloads shared with any other saved
  playlist and tracks outside the selected playlist stay in the library.
  List a repeated track only once. Cancel leaves the playlist and files
  unchanged.
- On confirmation, move only the listed, still-exclusive downloads to the OS
  Trash. Never permanently delete files. Remove successfully trashed tracks
  from the local library. A file already missing is not a Trash candidate.
- Source edits and deletions must not overlap playlist checks or downloads.
  If the playlist or affected files change after preview, refresh the preview
  and ask for confirmation again before moving anything.
- If a file cannot safely be moved to Trash, report the affected track and
  keep the playlist available to retry. If some moves already succeeded,
  report them and do not repeat them on retry. Never fall back to permanent
  deletion if Trash is unavailable.

## 5. Progressive Web App (PWA)

- Install Musigo from the browser and launch **Playlists** at `/` in a
  standalone window. Use `Musigo` as the manifest name and `/` as the stable
  app ID, start URL, and scope.
- Use the Musigo waveform logo for the favicon and 192 × 192 and 512 × 512
  PNG icons. Include a maskable icon that keeps the waveform visible after
  cropping. Link the manifest and favicon from the app shell and use the
  [design tokens](DESIGN.md#tokens) for the theme and background colors.
- Launching the installed app does not start the local Go server. If the
  server is unreachable at launch, show how to start it and offer **Retry**.
  The service worker caches only this fallback page, never library data,
  sync responses, or MP3s.
- With the local server running, browsing and playing downloaded tracks,
  seeking, and navigating the queue must work without internet access.
- Document installation, launch, the local server requirement, and removal
  in [README.md](README.md).

## Design system

Use SoundCloud as the interaction reference: artwork-led lists, a prominent
waveform, and a persistent player. Keep Musigo's branding and use
Spotify-inspired green for primary actions, focus, and playback on neutral
charcoal surfaces. Prefer outlined controls to filled buttons. Use text and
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
- In-browser playback can seek, advance in queue order, and continue across
  navigation. Verify queue insertion, removal, keyboard access, and dock
  visibility before playback, while paused, and at the end. Verify the core
  play flow on all three host OSes.
- Editing a source validates the URL, rejects duplicates, and resets the
  selected playlist without fetching or changing any downloaded files.
- Verify deletion with exclusive, shared, repeated, missing, and unrelated
  tracks. Cancel and stale confirmation do not move files. A partial Trash
  failure leaves the playlist retryable and preserves failed downloads.
  Verify the OS Trash integration natively on macOS, Windows, and Linux.
- In Chrome on macOS and Chromium on Linux, install and relaunch Musigo.
  Verify the name, uncropped icon, and standalone **Playlists** window.
  Launch with the local server stopped, then start it and confirm **Retry**
  opens **Playlists**. Verify the service worker caches only the fallback page.
- Disconnect from the internet while keeping the local server running. Verify
  local browsing, playback, seeking, and queue navigation. A failed YouTube
  check must preserve local tracks and memberships and allow retry after
  reconnecting.

## Out of scope

Audio editing, stem separation, scheduled or startup sync, custom library
locations, homelab or network access, and desktop packaging.
