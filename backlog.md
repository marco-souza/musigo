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

The [V1 deletion behavior](PRD.md#4-playlist-management) below was superseded
by [Local playlists](PRD.md#delete-playlists-and-remove-downloads). Deleting
any playlist now keeps all audio. Only **Library → Remove** can trash an MP3.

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
- [x] Keep the selected track visible while paused and after playback
      finishes so the last track can replay.
- [x] Validate live Add → Check → Sync → Play with the queue on macOS ARM64
      (Chrome) and Debian 13 ARM64 (Chromium in Docker). Verify waveform
      seeking, playback across navigation, automatic advancement, and replay
      after the final track. See [verification results](HANDOFF.md#live-add--check--sync--play).

## [DONE] Player Queue

- [x] Put playable tracks first with **Play next** or last with **Add to queue**
      without starting or interrupting playback.
- [x] Show the queued track in the dock before playback starts.
- [x] Open the queue from the dock outside the transport and seek controls,
      or via the keyboard-accessible **Queue** button.
- [x] Show the current and upcoming tracks and allow jumping to or removing
      upcoming entries. Verify keyboard access, narrow layouts, and playback
      across navigation.

## [DONE] Sidebar Layout

The [player redesign](PRD.md#6-player-and-queue-redesign) later moved the
player from the sidebar to a full-width bottom bar.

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

## [DONE] Epic: Bottom player, left queue, and full-screen playback

As a listener, I want to edit what plays next while browsing or viewing the
cover art, with playback controls always in the same place. See the
[player and queue redesign](PRD.md#6-player-and-queue-redesign).

Use Spotify’s [Now Playing](https://support.spotify.com/us/article/now-playing/)
and [Play Queue](https://support.spotify.com/us/article/play-queue/) as
interaction references. Keep Musigo’s waveform and left navigation. Don’t
add a right sidebar, microphone, device picker, or mini-player.

### Layout and queue

- [x] Update the navigation and player sections of [DESIGN.md](DESIGN.md).
      Show the bottom bar, left Queue, and full-screen view at desktop and
      narrow widths.
- [x] In `LibraryLayout.tsx` and `Player.tsx`, move the existing player into
      a full-width bottom row. Keep one audio element and a shared seek
      position in the hero and dock.
- [x] Arrange artwork and title on the left, transport above the timed
      seek control in the center, and Queue, volume, and Full screen on the
      right. Reflow controls on narrow screens without horizontal scrolling.
- [x] Keep the dock visible with an empty placeholder and use a seekable
      progress line instead of the dock waveform. Keep the hero waveform.
- [x] Move Queue left, enlarge the cover, compact the dock controls, and
      add space before the progress line. Show playlist links by the cover
      and a reduced-motion-aware gradient in full-screen Now playing.
- [x] Place `PlayerQueue.tsx` below the existing desktop navigation. Keep
      the header and its playlist link reachable while the list scrolls.
      On narrow screens keep the panel above the bar. Preserve toggle, count,
      playback status, empty states, play, and remove actions.
- [x] Replace the visible **Close queue** text with an × icon only. Keep
      the accessible name, Escape dismissal, and focus return to **Queue**.
- [x] Collapse desktop navigation to a labeled icon rail and temporarily
      expand it for Queue. Leave narrow navigation unchanged, and exit the
      expanded Now playing view when following an in-app navigation link.

### Controls and playback order

- [x] Add mute and a labeled volume slider to the existing audio element.
      Gray out the slider while muted. Dragging or keyboard adjustment
      unmutes at the new level without starting playback. The mute button
      still preserves the previous level.
- [x] Add Shuffle to `playbackQueue.ts` and the bar. Test that **Up next**
      matches playback, Previous follows history, and toggling off preserves
      edits, including duplicate entries and **Play next** priority.
- [x] Add Repeat Off/All/One. Test automatic advance versus manual skips,
      one-entry queues, wraparound with Shuffle, and unavailable tracks.
      Ensure failures cannot trigger an endless retry loop.

### Full screen and verification

- [x] Add artwork-led **Now playing** with a title and missing-art fallback.
      Keep the bottom bar and left Queue usable together. Handle browser
      [full-screen requests](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestFullscreen),
      denied requests, and browser-initiated exit. Restore page, scroll, and
      focus without restarting audio.
- [x] Run the [PRD playback scenario](PRD.md#full-screen-now-playing) at
      1280 × 900 and 320 × 600. Check long titles, a full queue, the last
      focused row, keyboard-only use, and visible non-color mode indicators.
- [x] Verify empty, queued, playing, paused, finished, and error states.
      Resize and navigate during playback; confirm position, mode settings,
      and edits survive. Check seeking with and without a decoded waveform.
- [x] Verify playback and queue controls offline with the local server running
      in Chrome on macOS and Chromium on Linux, including the installed PWA.
      Update [README.md](README.md#use-musigo) to match the verified controls.

## [DONE] Epic: Refactor frontend state and data lifecycles

Reserve context for shared playback state. Keep other state local to its
owner, as specified in the [frontend refactor](PRD.md#7-frontend-state-refactor).

- [x] Map state ownership in `Player.tsx`, `PlaylistManagement.tsx`, and the
      playlist pages. Identify coupled `useState` values, duplicated derived
      state, and effects that start, cancel, or retry work.
- [x] Move playback and queue transitions into a reducer behind the playback
      provider. Move audio events, waveform loading and cancellation, and
      retry handling into feature hooks. Keep playback clock updates separate
      from subscribers that only need track or queue state.
- [x] Keep playlist polling, source replacement, and removal workflows local
      to their owners. Derive display state from authoritative Inertia props.
- [x] Test transitions, stale responses, and effect cleanup directly. Verify
      playback across navigation, queue edits, sync and retry, and playlist
      deletion behave as before.

## [DONE] Media keys

See the [media keys requirements](PRD.md#8-media-keys).

- [x] Add a Media Session hook for Play, Pause, Previous, and Next. Reuse
      the persistent player's reducer and audio controls without duplicating
      state. Synchronize system play/pause status and clean up handlers at
      teardown. Leave OS volume, mute, and key routing alone.
- [x] Test action routing, unsupported browsers and actions, no-op skips,
      and queue behavior with Shuffle and Repeat. Keep the existing dock
      controls working without Media Session support.
- [x] Verify physical media keys with the browser tab and installed PWA in
      the background in Chrome on macOS and Chromium on Linux. See
      [automated and Linux desktop verification](HANDOFF.md#media-keys).

## [DONE] Epic: Local playlists

See the [local playlists release](PRD.md#9-local-playlists-post-v1).

- [x] Let users create a named local playlist, add playable tracks from the
      library, and remove tracks from the playlist. Removing a track changes
      only that membership; it does not delete audio or affect other playlists.
- [x] Show **Local playlists** and **YouTube playlists** as separate sections
      on the homepage. Use artwork-led cards in a single horizontally
      scrollable row per section, like YouTube Music. Keep each row usable
      with touch and keyboard navigation.
- [x] Keep source editing, checks, and sync specific to YouTube playlists.
      Play and queue tracks from local playlists through the existing player.
- [x] Keep all downloads when deleting a playlist. Require confirmation in
      **Library → Remove** before moving an MP3 to the OS Trash.

## [DONE] Post-launch verification

- [x] Verify mise installation on Linux.
- [x] Verify signed-in Brave profile access on macOS and Linux.

## [DONE] Epic: Show track counts on playlists

- [x] Show the total on each local and YouTube playlist card. Match the
      detail page count, including entries not yet downloaded.
- [x] On cards and detail pages, show **Not checked** instead of **0 tracks**
      until the first successful YouTube check. Keep the last known count
      if a later check fails.
- [x] Verify counts update after local membership changes and successful
      YouTube checks, including transitions between zero, one, and many tracks.

## [DONE] Epic: Reorder the queue with drag and drop

See the [queue reordering requirements](PRD.md#11-queue-reordering).

- [x] Drag an **Up next** card directly with a mouse or touch. Show where
      it will land and support Alt+↑/↓ without adding buttons or a handle.
- [x] Move only the selected occurrence, even when a track appears twice.
      Leave the current track, playback position, history, and original
      playlist order unchanged.
- [x] Verify playback follows the displayed order. Turning Shuffle off
      restores the order of untouched entries while preserving manual moves.
      Canceling a drag leaves the queue unchanged.

## Epic: Omni search

See the [approved search requirements](PRD.md#12-omni-search). One field searches
all saved playlists and tracks. The current page affects priority only.

- [ ] Add **Search Musigo** to the shared header. Match the expanded and
      collapsed sidebar layouts, support narrow screens, and focus the same
      field with ⌘K on macOS or Ctrl+K on Linux.
- [ ] Search local playlist and track titles across the Library and both
      playlist types. Enforce the two-letter-or-digit minimum on client and
      server. Test literal punctuation and Unicode case matching; default
      [SQLite LIKE](https://www.sqlite.org/lang_expr.html#like) only folds ASCII.
- [ ] Deduplicate by identity, rank by page context and title match, and
      return the destination for each result. Test shared tracks, repeated
      entries, same-title tracks, and undownloaded playlist members.
- [ ] Debounce for 200 ms. Clear stale results and ignore late responses on
      edit, dismissal, and navigation. Cover hints, loading, empty, and retry
      states with request lifecycle tests.
- [ ] Build one accessible results dropdown. Support keyboard and touch,
      restore focus on Escape, and open a playlist or focus the matched track
      row without changing playback or the queue.
- [ ] Run the [search acceptance checks](PRD.md#search-acceptance) offline
      with the local server running, including both sidebar widths and touch.

## [DONE] Epic: Contextual playlist topbar

See the
[contextual playlist topbar](PRD.md#14-contextual-playlist-topbar).

- [x] Document both sidebar layouts in `DESIGN.md`. Align the toggle, existing
      omni search, and page actions in one persistent topbar. Verify scrolling,
      Queue expansion, and pages without playlist actions.
- [x] Replace both Playlists row actions with **+ Add playlist**. Verify
      keyboard and touch selection of both creation forms and Escape dismissal.
- [x] Move YouTube check and sync buttons to the topbar. Test unchecked, busy,
      pending, up-to-date, failure, and retry states with inline progress.
- [x] Replace the inline **Add from library** list with an **Add tracks**
      modal. Update empty-playlist guidance. Test title filtering, same-title
      tracks, existing members, unavailable audio, and empty results.
- [x] Keep selections and count across searches. Verify disabled **Add**,
      Cancel, Escape, focus return, and that global search never takes focus
      from the modal.
- [x] Validate additions to local playlists on submit. Test selection order,
      stale membership, retry without duplicates, refreshed counts, and the
      existing single-track action from the Library.
- [x] Run the [add tracks scenario](PRD.md#add-tracks) during playback. Check
      keyboard and touch use with both desktop sidebar widths and at 320 px.

## [DONE] Epic: Add a YouTube track to Local library

See the
[single-track download requirements](PRD.md#15-add-a-youtube-track-to-local-library).

- [x] Add **+ Add track** to the Local library topbar and update empty-state
      guidance. Test dialog focus, Cancel, Escape, and inline errors with
      retained input. Only **Download MP3** should initiate a new download.
- [x] Validate watch and short URLs on the server. Test that a playlist
      parameter never imports other tracks and invalid, playlist-only, or
      non-YouTube URLs never invoke media tools.
- [x] Fetch the title and reuse the shared media slot, MP3 download, and
      optional artwork handling without requiring playlist membership.
      Show inline progress, refresh the Library on success, and test busy
      and failed downloads with **Retry** across navigation.
- [x] Test deduplication by video ID for playable and undownloaded tracks.
      Verify existing playlist entries reflect the download without changing
      memberships, order, or creating a playlist. Test missing artwork.
- [x] Run the [acceptance scenario](PRD.md#15-add-a-youtube-track-to-local-library)
      with keyboard and touch at desktop and 320 px widths. Verify normal
      Library actions, uninterrupted playback, and an unchanged queue.

## [DONE] Epic: Add to playlists from any track list

**Approved** (post-V1). See the
[Add to playlists requirements](PRD.md#16-add-to-playlists-from-any-track-list).

- [x] Document the YouTube-inspired layout in `DESIGN.md` and build one
      shared picker: scrollable local playlist artwork, titles and counts,
      accessible bookmark states, and a persistent **+ New playlist** footer.
      Check missing artwork, no playlists, long lists, and focus return.
- [x] Replace the Library dropdown. Expose the same action in local and
      YouTube playlists, Queue’s current and upcoming tracks, search results,
      and the **Add tracks** picker. Test unavailable audio and preserve row
      play, reorder, search navigation, and eligible bulk selections.
- [x] Save one destination at a time without closing the picker. Verify
      append order, updated counts and membership, duplicate occurrences,
      same-title tracks, stale destinations or audio, and inline failure
      without rolling back successful saves. Keep saved rows non-destructive.
- [x] Add the inline **New playlist** form. Test cancel, retained input on
      error, and creation with the first track in one operation, with no
      empty playlist left behind if adding the track fails.
- [x] Run the [acceptance scenario](PRD.md#16-add-to-playlists-from-any-track-list)
      on each surface with keyboard and touch at desktop and 320 px widths.
      Verify offline saves with the local server running and no changes to
      playback, queue order, source playlists, or audio files.

## Epic: Automatically check and sync new YouTube playlists

**Proposed — pending human review.** See the
[initial check and sync requirements](PRD.md#21-automatically-check-and-sync-new-youtube-playlists).

- [ ] Start one initial check after saving a new YouTube playlist, then
      sync only eligible tracks after a successful check. Test already-local
      tracks, no pending tracks, duplicate and invalid URLs, Cancel, local
      playlist creation, and source edits. Keep subsequent updates manual.
- [ ] Explain the initial download in the add dialog and show waiting,
      checking, syncing, and failure states without blocking navigation or
      playback. Verify a busy media slot defers work and a deleted playlist
      or replaced source invalidates waiting work.
- [ ] Verify the end-to-end flow needs only the add submission. Test that a
      failed check keeps the playlist saved with **Retry check** and starts
      no downloads, and that per-track failures keep their **Retry** action.

## Epic: Background downloads and download history

**Proposed — pending human review.** See the
[background download requirements](PRD.md#17-background-downloads-and-download-history).

- [ ] Route Sync, Download MP3, and retry through one persisted track queue.
      Verify a second Sync is accepted and queued while the first is running,
      with one MP3 transfer at a time. Test queued ordering, coalescing by
      video ID across sources, and reuse of a playable or published MP3.
- [ ] Replace the shared media slot with conflict checks scoped to the affected
      playlist source or audio file. Test same-playlist reordering during Sync,
      membership edits, explicit checks, source edits and deletion on unrelated
      playlists, and confirmed removal of unrelated audio. Keep stale-move
      checks and verify progress updates preserve the drag, focus, and order.

      **Reported — not reproduced in browser:** With **Sync** actively downloading
      tracks, dragging a row in that YouTube playlist's **Tracks** list does not
      reorder it. The page disables reordering while `media_busy` is true
      ([`Show.tsx`](resources/js/pages/Playlists/Show.tsx)). **Verify:** Hold a
      download open, drag one track to a new position, and confirm the new order
      saves and survives reload before the download finishes.

- [ ] Recheck eligibility before transfer and show skipped reasons. Test source
      replacement, deletion, and confirmed removal racing queued and active
      work, including shared video IDs and unchanged Trash confirmation behavior.
- [ ] Build **Downloads** with desktop and narrow navigation, queue and
      newest-first history, readable statuses, retry, and links from existing
      progress views. Verify existing downloads with known dates, durable
      history across restart, interrupted recovery, and history retained after
      Library removal without a false playable state.
- [ ] Separate download status reads from track-list reloads. With a slow
      transfer, verify progress stays visible without repeated Library or
      playlist reloads, the completed track appears, and status requests stop
      on navigation or when relevant work finishes.
- [ ] Run the [acceptance scenario](PRD.md#17-background-downloads-and-download-history)
      with a held transfer and a server restart. Check keyboard and touch at
      desktop and 320 px and verify navigation leaves playback uninterrupted.

## Epic: Center the player controls and progress bar

**Proposed — pending human review.** See the
[centered player requirements](PRD.md#18-center-the-player-controls-and-progress-bar).

- [ ] Document the dock alignment in `DESIGN.md`. Center the transport and
      actual seek line on the full window, independently of the side groups
      and timestamp widths. Preserve the desktop side groups and compact stack.
- [ ] Run the [acceptance scenario](PRD.md#18-center-the-player-controls-and-progress-bar)
      with long titles and unequal timestamps, an empty dock, Queue open,
      sidebar width changes, and full-screen transitions. At 320 px, verify
      focus, keyboard and touch seeking, and visibility of the last list row.
      Confirm playback and the hero waveform are unchanged.

## Epic: Auto DJ crossfade

**Approved** (post-V1). See the
[Auto DJ requirements](PRD.md#19-auto-dj-crossfade).

- [ ] Add the off-by-default **Auto DJ** toggle to the player. Verify keyboard,
      touch, visible state, and persistence across tracks, navigation, and
      full-screen changes without changing ordinary playback when off.
- [ ] Crossfade local audio at automatic advances using browser audio APIs.
      Verify the five-second overlap, short tracks, shared volume and mute,
      playback without mixing support, and pause/resume through the dock and
      Media Session. Keep one active timeline and release the outgoing audio
      after handoff without restarting the incoming track.
- [ ] Reuse queue transitions and occurrence identity. Test promotion exactly
      once, Previous history, duplicates, Shuffle, Repeat All, Repeat One,
      and queue end. Cover cancellation on seek, disable, manual playback, and
      next-occurrence changes, plus late events, a slow or failed incoming
      track, and the normal skip/retry fallback.
- [ ] Run the [acceptance scenario](PRD.md#19-auto-dj-crossfade) in Chrome on
      macOS and Chromium on Linux, including the installed PWA and offline
      with the local server running. Verify queue edits during overlap and
      confirm saved playlists and MP3s are unchanged.

## Epic: Track radio

**Proposed — pending human review.** See the
[Track radio requirements](PRD.md#20-track-radio).

- [ ] Add **Radio** to the existing playable-track dropdowns in Local
      library, both playlist types, and Up next. Reuse queue announcements;
      verify keyboard and touch use, and no autoplay or queue replacement.
- [ ] Select up to 10 playable Library matches per batch using shared saved
      playlists and title words. Test ranking, missing files, small and
      empty pools, and deduplication by video ID across the queue and session.
- [ ] Refill at the three-entry threshold on playback advance. Test no early
      or duplicate refill, replay, Auto DJ handoff, queue edits, and ending
      or reseeding the session without changing existing queue behavior.
- [ ] Run the [acceptance scenario](PRD.md#20-track-radio) offline with the
      local server running. Verify no external requests, downloads, file
      changes, or saved playlist changes.

## Epic: Rekordbox playlist export

As a DJ, I can bring a saved local or YouTube playlist into rekordbox in
[Musigo's saved order](PRD.md#13-playlist-reordering), including repeats,
without waiting for Sync or assembling the set again in rekordbox.

Export one saved playlist, not the active queue. The file references existing
MP3s at their current paths. No audio copying, retagging, cross-machine
relinking, direct writes to the rekordbox library, or USB export. DJ sorting
and automatic set generation are separate; replacing the shared media slot
is not a dependency. Export must work offline with the local server running.

- [ ] **Validate compatibility first.** Try M3U8: the
      [rekordbox 7.3.0 manual, p. 40](https://cdn.rekordbox.com/files/20261125175011/rekordbox7.3.0_manual_EN.pdf#page=40)
      documents **File → Import → Import Playlist**. Confirm the importer with
      a disposable UTF-8 `.m3u8` (`#EXTM3U`, one absolute MP3 path per line).
      Verify the playlist name, actual order (not a title sort), repeats,
      playback, and recognizable track names with spaces, `#`, Unicode, and
      a Musigo MP3 without a title tag. The manual confirms format support,
      not these behaviors. Record the tested version and any limits; evaluate
      [rekordbox XML](https://rekordbox.com/en/support/developer/) if M3U8
      fails a requirement rather than silently reordering or dropping entries.
- [ ] **Preview and export the playable subset.** Offer **Export to rekordbox**
      from either playlist's detail page, even during Sync. Show the playlist
      name, exportable count, and skipped entries with reasons before
      **Export N tracks**. Distinguish **Not downloaded**, **Missing on
      YouTube** (still a member but unavailable as of the last successful
      check), and **Local MP3 missing** (a recorded download is absent). A
      member missing on YouTube still exports if it plays locally. A track
      removed from the source after a successful check is not a member and
      never appears in the export or skipped list. Explain when nothing can
      be exported. Cancel or Escape does not download anything; return focus
      to the opener. Report download errors without leaving the playlist.
- [ ] **Keep export read-only and independent of Sync.** At download time,
      use the committed membership order and the same trusted local files as
      playback, not client-supplied paths or order. The preview is advisory:
      skip files that became unavailable or unsafe, report a changed count,
      and don't download an empty file. Export never takes the media slot,
      contacts YouTube, runs media tools, or changes files, membership,
      playback, or queue. See [export during Sync](docs/async-work.md#export-while-sync-is-running).
      Technical starting point: a non-Inertia `GET` attachment with a safe
      title-based filename and `Cache-Control: no-store`, reusing
      `actions.TrackAudioPath`. Reject paths the verified format cannot represent.
- [ ] **Verify the workflow and edge cases.** Export a YouTube playlist whose
      saved order is `C, B, A, C, D`, where B is still being downloaded, A is
      Missing on YouTube but plays locally, and D's local MP3 disappeared
      after preview. Expect `C, A, C` while the same Sync continues and the
      current playback and queue stay unchanged. Verify a track removed from
      the source is absent from both the preview and export, a symlink isn't
      exported, and losing all exportable files after preview shows a readable
      error with no attachment. Repeat the ordered export for a local playlist
      with internet disconnected, and verify keyboard and touch at 320 px.
- [ ] **Verify the real handoff and document it.** Import Musigo's actual
      output into rekordbox on macOS with access to the original MP3s. Verify
      the expected order, repeats, and playback. Document the import steps
      and tested versions in `README.md`. Verify Linux can generate the file
      using its host paths; don't claim native rekordbox support on Linux.

## Epic: DJ playlist sorting

**Next after [rekordbox export](#epic-rekordbox-playlist-export) is validated.**

- [ ] Add automatic ordering for the tracks already in a playlist, starting
      with musical key, energy, and BPM. Verify that rekordbox export follows
      the resulting Musigo order after the listener applies it.

Automatic set generation is separate future work. It is not part of export
or playlist sorting.

## Epic: Sorting and filters

Deferred. These list-page controls are separate from DJ playlist sorting and
outside the omni search release.

- [ ] Add sorting and filters to list pages without changing saved track order.

## Epic: Manual track ordering in local playlists

- [ ] Save the user's chosen track order in each local playlist. Use that
      order when playing the playlist without changing the active queue.

## Epic: Parallel playlist syncing

- [ ] Allow multiple playlists to sync in parallel without downloading the
      same YouTube video twice.

## Epic: Editor

Build the shared editor before adding either tool below.

### Shared editor foundation

- [ ] Open a playable track in the editor from the Library or a local playlist.
- [ ] Show the track waveform and let the user play, pause, and seek to
      preview the source without changing the original MP3.

### Split tracks into songs

Split long recordings, such as music compilations, into individually
playable songs.

- [ ] Offer splitting only from a local playlist. Let the user mark segments
      in an existing track and save them as separate MP3s without modifying
      the source audio.
- [ ] Add the new tracks to the local playlist where the split was started,
      in segment order. Leave YouTube playlist memberships unchanged.
- [ ] Decide whether to store generated MP3s in a dedicated splits folder
      under `Music/Musigo`.

### Stem separation

Stem separation does not require a local playlist.

- [ ] Separate any playable library track into vocals, drums, and remaining
      audio as individual MP3 stems. Leave the original track unchanged.
- [ ] Save the stems under `Music/Musigo/stems/`, with one subfolder per
      source track and one MP3 file per stem.
