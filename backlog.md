# Musigo Backlog

## [DONE] Project Setup

- [x] Approve the V1 PRD.
- [x] Scaffold Laravel Go with SQLite.
- [x] Pin Go and Node with mise.
- [x] Set up Git.
- [x] Set up Lefthook.
- [x] Run starter tests with SQLite.
- [x] Define the library and player design tokens and UI states before UI work.

## [DONE] Add Playlist

- [x] Build the playlist-first library home and **Add playlist** form.
- [x] Validate and deduplicate YouTube playlist URLs without fetching on add.
- [x] Show playlist tracks in source order and link to the local library.

## [DONE] SoundCloud-Inspired UX

- [x] Compare Musigo with SoundCloud and document the design direction in
      [DESIGN.md](DESIGN.md).
- [x] Use cached track artwork for playlist covers without fetching on browse.
- [x] Build shared artwork, icons, actions, status labels, and empty states.
- [x] Rework the playlist grid, add form, and local library with compact rows.
- [x] Put playlist artwork and playback first; move sync into a quiet toolbar.
- [x] Share the seekable waveform between the playlist hero and player dock.
- [x] Verify desktop and narrow browser layouts, keyboard controls, playback
      across navigation, and check/sync/retry states.
- [x] Apply a green accent and outlined controls on neutral charcoal surfaces.

## [DONE] Bugs v1

- [x] Add breadcrumbs to playlist details, Add playlist, and Local library.
- [x] Show the YouTube source link in the playlist hero.
- [x] Fix checks for [DJing](https://youtube.com/playlist?list=PLnBo22JgfHIZMrQmyTVSyx4q0bW_uwfyw)
      on [playlist 5](http://127.0.0.1:8000/playlists/5) when yt-dlp recovers
      hidden entries by ID.
- [x] Show each track’s playlists in the [local library](http://127.0.0.1:8000/library).
      Link directly to a single playlist and list multiple playlists in a dialog.

## [DONE] Playlist Management

See the [playlist management requirements](PRD.md#4-playlist-management).
Shared downloads and tracks outside the selected playlist stay in the library.

- [x] Add **Edit source** using the existing URL validation. Reject sources
      saved to another playlist; the same source is a no-op.
- [x] Reset old memberships, metadata, and check status after replacement.
      Keep downloaded audio and check the new source only when asked.
- [x] Add a keyboard-accessible **Delete playlist** confirmation that names
      the playlist and lists exclusive downloads. Cancel changes nothing.
- [x] Reject stale delete previews and prevent source edits and deletions
      from overlapping active checks or downloads.
- [x] Move only confirmed exclusive downloads to the OS Trash. Report
      partial failures and allow retry without repeating successful moves.
      Never modify YouTube or permanently delete files.
- [x] Test validation, cancellation, stale previews, missing/shared files,
      and partial Trash failures with isolated fixtures.
- [x] Verify macOS Trash with a disposable MP3.
- [x] Verify Linux desktop Trash, failure, retry, and restore with GIO/GVfs
      in an XFCE session (Debian ARM64 in Docker).

## [DONE] Check Updates + Sync New Tracks

- [x] Pin yt-dlp and FFmpeg with mise.
- [x] Add explicit **Check for updates** with retry on failure.
- [x] Update playlist membership and order without deleting local audio.
- [x] Enable **Sync** only for new tracks.
- [x] Download MP3s with thumbnail cover art and reuse files by video ID.
- [x] Show progress and failures; retry individual tracks.
- [x] Verify pinned media binaries and Music paths on macOS ARM64 and
      Linux ARM64 (Docker, redirected XDG Music folder).

## [DONE] Player

- [x] Serve local MP3s with seek support.
- [x] Build the persistent player and keyboard-accessible waveform seek control.
- [x] Queue playable playlist tracks in source order.
- [x] Hide the dock until a track is selected or queued. Keep it visible
      while paused and after playback finishes so the last track can replay.
- [x] Validate live Add → Check → Sync → Play with the queue on macOS ARM64
      (Chrome) and Debian 13 ARM64 (Chromium in Docker). Verify waveform
      seeking, playback across navigation, automatic advancement, and replay
      after the final track. See [verification results](HANDOFF.md#live-add--check--sync--play).

## [DONE] Player Queue

- [x] Put playable tracks first with **Play next** or last with **Add to queue**
      without starting or interrupting playback.
- [x] Show the dock as soon as anything is queued and keep it when playback
      finishes. Hide it when there is no selection and the queue is empty.
- [x] Open the queue from the dock outside the transport and seek controls,
      or via the keyboard-accessible **Queue** button.
- [x] Show the current and upcoming tracks and allow jumping to or removing
      upcoming entries. Verify keyboard access, narrow layouts, and playback
      across navigation.

## [DONE] Sidebar Layout

Use the MySpace layout as a reference: Musigo logo at the top, navigation
below it, and the [player](DESIGN.md#player) at the bottom of the sidebar.

- [x] Replace the desktop header in `LibraryLayout` with a persistent left
      sidebar. Let the main content scroll independently.
- [x] Link the Musigo logo to **Playlists**. Stack **Playlists** and **Local
      library** below it. Mark the active section with `aria-current` and a
      visible cue that doesn't rely on color alone.
- [x] Keep **Add playlist** prominent on the playlist grid and retain
      breadcrumbs on Add playlist, playlist details, and Local library.
- [x] Anchor the existing player to the sidebar bottom. Fit artwork, title,
      transport controls, time, waveform, and **Queue** without clipping.
      Keep the queue panel scrollable and reachable above the player.
- [x] On narrow screens, switch to compact top navigation and a bottom dock.
      Preserve playback position and queue order across resizing and navigation.
- [x] Verify at 1280 × 900 and 320 × 600 with long titles and a full queue.
      Check keyboard navigation, seeking, and focus return after closing Queue.
      Confirm the player never obscures the last row or focused control.

## Enhancements

- [ ] Multiple playlist syncing in parallel

## [DONE] Progressive Web App (PWA)

See the [PWA requirements](PRD.md#5-progressive-web-app-pwa) and
[verification results](HANDOFF.md#progressive-web-app).

- [x] Use the Musigo waveform logo for the favicon and 192 × 192 and
      512 × 512 PNG app icons. Include a maskable icon and check for cropping.
- [x] Add a web app manifest with the Musigo name, icons, stable ID, `/` as
      the start URL and scope, standalone display, and [theme colors](DESIGN.md#tokens).
      Link the manifest, favicon, and theme color in `resources/views/app.html`.
- [x] Document browser installation, launch, and removal in `README.md`.
      Explain that launching the installed app doesn't start the Go server.
- [x] If the local server is unreachable on launch, show how to start it and
      offer **Retry**. Cache only the fallback page in the service worker,
      not library data, sync responses, or MP3s.
- [x] Verify installation and relaunch in Chrome on macOS and Chromium on
      Linux. Check the app name, icon, standalone window, and recovery after
      restarting the server.
- [x] With the server running but no internet, verify local browsing, playback,
      seeking, and queue navigation. Confirm failed YouTube checks can be
      retried after reconnecting without losing local tracks.

## Editor

TBD.

## Stem Separation

TBD.

## Post-launch verification

These checks do not block the V1 launch.

- [ ] Verify mise installation on Linux.
- [ ] Verify signed-in Brave profile access on macOS and Linux.
