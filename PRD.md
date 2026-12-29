# Musigo PRD

**Status:** V1 approved, including playlist management, the PWA, the
[player and queue redesign](#6-player-and-queue-redesign), the
[frontend state refactor](#7-frontend-state-refactor), and
[media keys](#8-media-keys). Approved post-V1 features include
[local playlists](#9-local-playlists-post-v1), [playlist track counts](#10-playlist-track-counts),
[queue reordering](#11-queue-reordering), [omni search](#12-omni-search),
[playlist reordering](#13-playlist-reordering), the
[contextual playlist topbar](#14-contextual-playlist-topbar),
[single-track downloads](#15-add-a-youtube-track-to-local-library),
[Add to playlists from any track list](#16-add-to-playlists-from-any-track-list),
and [Auto DJ crossfade](#19-auto-dj-crossfade).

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
- Download audio only as MP3 using yt-dlp and FFmpeg. Embed the title and
  available artist and genre metadata on new downloads. Embed the YouTube
  thumbnail as cover art when available; missing artwork does not fail sync.
  Existing downloads keep their tags unless explicitly updated.
- Keep one file per YouTube video ID in the host's OS-standard `Music/Musigo`
  folder. SQLite records the track and its playlist memberships.
- Use the host's Brave profile locally when cookies are needed. Do not export,
  store, or log browser cookies.
- Show progress without blocking navigation. If a track fails, continue with
  the rest, show which track failed, and allow retry without re-downloading
  successful tracks.

## 3. Player

- Use a persistent in-browser player with cover art, track title, play/pause,
  previous/next, elapsed time, and a seekable line progress bar. Keep the
  larger waveform in the playlist hero.
- Playing a playlist track starts it immediately and queues the remaining
  playable tracks in source order. Skip unavailable tracks in the queue.
- On playable tracks in a playlist or the local library, **Play next** puts
  the track first in **Up next**, and **Add to queue** puts it last. Neither
  starts nor interrupts playback. Press **Play** to start an idle queue.
- Open **Queue** via its button or a non-control area of the dock. Show the
  current track and upcoming tracks in order, and allow playing or removing
  an upcoming entry directly.
- Always show the dock. Use a music-note placeholder and **Nothing playing**
  when no track is selected or queued. Show the queued track before playback
  starts. Keep the selected track visible while paused and after the final
  track finishes so it can be replayed or followed by more tracks.
- Keep playback and queue edits across in-app navigation and resizing. Use a
  full-width bottom dock on all screens and put Queue below the desktop
  sidebar navigation. The waveform is for seeking, not editing.

## 4. Playlist Management

The deletion behavior below is V1 history. The
[Local playlists release](#delete-playlists-and-remove-downloads) supersedes
it; the source editing requirements still apply to YouTube playlists.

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

## 6. Player and queue redesign

Browse the library, manage what plays next, or focus on the cover art without
moving the playback controls. Keep the [player behavior](#3-player) unless a
mode below changes it.

### Bottom player

- Span the bottom of the window beneath both the sidebar and the page. Always
  reserve space for the bar so the last row and keyboard focus stay visible.
- **Left:** Queue, larger local cover art and track title with playlist
  context, or the empty placeholder. **Center:** compact Shuffle, Previous,
  Play/Pause, Next, and Repeat, with space before elapsed time, a thin
  seekable progress line, and duration. **Right:** mute, volume slider, and
  Full screen. No microphone, device picker, or mini-player.
- Keep the same controls reachable on narrow screens using a compact layout.
  Keep top navigation and show Queue above the bar when there is no sidebar.

### Left sidebar queue

- Allow the desktop sidebar to collapse to an icon rail. Keep navigation
  reachable, and temporarily expand the sidebar when Queue opens. Narrow
  screens keep top navigation.
- Keep the Musigo logo, **Playlists**, and **Local library** in place. The
  **Queue** button or bar whitespace toggles a panel below navigation, not a
  second sidebar. Scroll the queue independently of the page and player.
- Link to the current track’s playlist in the Queue header when known. In an
  idle queue, use the first queued track’s playlist instead.
- Show **Now playing** with artwork, title, and playback state, then **Up next**
  in playback order. Keep **Play next**, **Add to queue**, direct play, and
  removal of an individual occurrence, even when a track appears twice.
- Use an **×** alone in the Queue header, with the accessible name **Close
  queue**. Closing by button or Escape returns focus to **Queue** without
  changing playback or the list.

### Playback modes

- **Volume:** adjust from 0–100%. Show a gray slider while muted without
  losing the previous level. Adjusting the slider unmutes at the new level
  without starting playback.
- **Shuffle** starts off. Shuffle upcoming entries once, not on each skip.
  Leave the current track and history alone. Turning it off restores the
  remaining order, respecting additions and removals. **Play next** still
  goes first and **Add to queue** last. The list shows the actual order.
- **Repeat** cycles **Off → All → One → Off**. At the end, Off stops on the
  last entry, All wraps to the first, and One replays the current entry.
  Manual skips still work in One. Skip unavailable audio without looping
  on errors; stop and offer retry if nothing can play.
- Make controls keyboard accessible and indicate active modes without relying
  on color alone. Keep volume, mute, shuffle, and repeat across tracks,
  navigation, resizing, and full-screen transitions.

### Full-screen Now playing

- **Full screen** replaces the browsing area with large, centered local cover
  art (or the music-note fallback), the track title, links to available
  playlists, and duration. Following an in-app navigation link exits full
  screen without interrupting playback. Use a slowly moving gradient that changes with the track and
  stays still for reduced-motion preferences. Keep the same bottom
  player and preserve whether Queue is open. Keep Queue usable on the left
  on desktop and above the bar on narrow screens.
- Use an expanded in-window view if browser full screen is unavailable or
  denied. **Exit full screen** or browser exit restores the previous page,
  scroll position, and focus. Escape closes the focused queue first when
  handled by Musigo; respect the browser's own full-screen exit.
- **Acceptance:** Start a playlist, seek, and use **Play next** to insert a
  second copy of an upcoming track. Open Queue and enter full screen. Remove
  the later copy and let playback advance to the inserted copy. Exit to the
  same library position with that track still playing, the edit intact, and
  no audio restart. Repeat on a narrow screen.

## 7. Frontend state refactor

Audit the entire React frontend, not just the player and playlist pages.
Refactor where state ownership is unclear, transitions are coupled, or
asynchronous work can outlive its owner. Leave simple local state alone.

- Keep state in the closest component that owns it. Use props for nearby
  consumers and local hooks or reducers for complex transitions and cleanup.
  Keep dialog visibility, focus, and layout controls local. Do not add new
  contexts or an app-wide store.
- Keep context only for playback state and actions that genuinely need to
  reach distant components across in-app navigation. Keep one audio element
  and separate clock updates from consumers that only need the current track
  or queue. Move playback transitions into a reducer and media lifecycles
  into hooks without changing queue, seek, or retry behavior.
- Keep Inertia props as the source of truth for server data. Keep playlist
  polling, source replacement, and delete preview and retry workflows local.
  Derive display state instead of storing copies. A preview response from a
  closed dialog, a different playlist, or a superseded request must not
  populate the active confirmation. A stale confirmation still requires a
  fresh preview and explicit confirmation before moving any files.
- Preserve existing V1 behavior and UI. Fix bugs exposed by the audit when
  they violate an existing V1 requirement; keep unrelated fixes separate.

Test playback transitions and bounded recovery, stale responses, and effect
cleanup. In the browser, verify playback and queue edits across navigation,
check and sync with retry, source replacement, and deletion with stale
confirmation and retry after a partial Trash failure. Include keyboard and
focus checks where the refactor touches those interactions.

## 8. Media keys

As a listener, I can control the current playlist with my keyboard's media
keys without bringing Musigo to the foreground.

- Support **Play/Pause**, **Previous track**, and **Next track** through the
  browser's [Media Session API](https://developer.mozilla.org/en-US/docs/Web/API/Media_Session_API).
  This applies to a browser tab and the installed PWA whenever the browser
  and OS route media commands to Musigo, including in the background.
- Start playback in Musigo first. Do not claim media keys for an idle queue
  before playback has started or try to take them away from another app.
  If the browser still routes commands to Musigo while paused or after the
  queue ends, use the same resume and replay behavior as the dock.
- Use a Media Session hook to route commands through the existing playback
  reducer and audio controls. Do not add separate playback or queue state
  for media keys. Play and Pause request their respective states, and
  Previous and Next follow the dock's history, Shuffle, Repeat, and
  availability rules. A skip with no eligible destination does nothing.
  Keep the dock and system play/pause state in sync without moving focus or
  starting a second audio element.
- Leave system volume and mute, normal keyboard input, and in-app shortcuts
  unchanged. Unsupported browsers or actions must not break the dock.
  No global key listeners or native helper.

**Acceptance:** Start playback from a playlist with at least three playable
tracks. Switch to another tab or app, use physical media keys to pause,
resume, skip forward, and go back, then return and check the dock and queue.
Repeat in the installed PWA. Verify in Chrome on macOS and Chromium on a
Linux desktop with the local server running, including without internet.
Report any platform or browser limitations separately from automated action
tests.

## 9. Local playlists (post-V1)

As a listener, I can organize downloaded tracks into playlists that don't
follow a YouTube source. Upgrading preserves existing YouTube playlists,
their memberships and check status, and all local downloads.

### Browse, build, and play

- On **Playlists**, show **Local playlists** and **YouTube playlists** as
  separate artwork-led rows. Each row scrolls horizontally without making
  the page scroll sideways. All cards must be reachable by touch and by
  keyboard, with visible focus. Use cached artwork or the existing fallback.
- Create a local playlist with a nonblank name. From the **Library**, add
  playable tracks to a local playlist. Each track appears once per playlist;
  adding it again changes nothing. Append tracks in the order added.
- Below a local playlist's tracks, show the full Library in Library order.
  Add playable tracks to the current playlist without leaving the page.
  Mark already-added tracks and keep unavailable tracks visible.
- **Remove from playlist** changes only that local playlist's membership.
  The MP3 stays in the Library, and all other playlists are unchanged.
- Play local playlists in order added using the existing player and queue.
  Skip unavailable audio and support **Play next** and **Add to queue**.
  **Edit source**, **Check for updates**, and **Sync** remain YouTube-only.

### Delete playlists and remove downloads

- **Delete playlist** names the playlist before confirmation and removes
  only that playlist and its memberships, regardless of type. Even if it is
  a track's only playlist, the track and MP3 remain in the Library. Do not
  contact or modify YouTube. Cancel changes nothing.
- **Library → Remove** is the only action that can move audio to the host's
  OS Trash. Confirm the selected track and explain that it will be removed
  from local playlists. If the affected file or memberships change after
  preview, ask for confirmation again. If a check or sync is active, ask
  the user to wait and retry.
- If the file cannot safely be moved to Trash, report the failure, leave the
  track and its memberships intact, and allow retry. Never permanently
  delete audio. On success, remove the download from the Library and all
  local playlists.
- Keep the removed track's YouTube playlist entries in source order and
  show them as **Not downloaded**. An available entry in a playlist with a
  current successful check is a pending download for the next explicit
  **Sync**, without another check. Sync restores the download, not its
  local playlist memberships.

### Local playlists acceptance

- Upgrade a library with existing YouTube playlists. Create a local
  playlist, add two playable tracks and try adding one again. Confirm order,
  no duplicate, and playback through the existing queue. Remove one from
  the playlist and confirm it remains playable in the Library.
- Reach the last card in each row with the keyboard at desktop and narrow
  widths, and by touch on a narrow viewport. Verify visible keyboard focus
  and no sideways page scrolling.
- Delete a local playlist and a YouTube playlist. Verify every MP3 stays in
  the Library, including tracks exclusive to either deleted playlist.
- From the Library, remove a track shared by local and YouTube playlists.
  Verify Cancel, stale confirmation, and a Trash failure leave the track
  unchanged. On success, verify one recoverable Trash move, removal from
  every local playlist, and intact YouTube entries. Sync from a successfully
  checked source and verify the MP3 is playable again without being added
  back to local playlists. Verify OS Trash on macOS and Linux.

Manual ordering, page sorting and filters, search, track splitting, and stem
separation are outside this release.

## 10. Playlist track counts

- Show the same total on each playlist card and detail page. Count every
  playlist entry, including repeated, unavailable, and undownloaded tracks.
  Use saved memberships only; browsing never triggers a YouTube check.
- Show **Not checked** until the current YouTube source has a successful
  check. If a later check fails, keep the last known count alongside the
  error. Replacing the source resets the count to **Not checked**.
- Verify both views show **0 tracks**, **1 track**, and **2 tracks** as
  local memberships change or a successful YouTube check updates the list.

## 11. Queue reordering

- Drag an **Up next** card directly, without a handle or extra buttons. On
  touch, hold to drag and swipe to scroll. Clicking or tapping still plays
  the track. Show the drop position. Dropping outside the list or pressing
  Escape cancels the drag without closing Queue or applying a move.
- Alt+↑/↓ moves the focused card one position. Keep focus on the moved entry
  and announce its new position. Prevent moves past either end.
- Move only the selected occurrence, even if the same track appears twice.
  Never start or interrupt playback, change **Now playing**, rewrite history,
  or reorder a saved playlist. If playback advances during a drag, cancel it.
- Playback follows the displayed order. With Shuffle on, apply each move to
  the unshuffled queue too: put that occurrence at the same destination
  position and preserve the relative order of the other entries.

**Acceptance:** Start with A, B, C, D in **Up next**. Shuffle to C, A, D, B
and move D to second place. The queue shows C, D, A, B. Turn Shuffle off:
expect A, D, B, C. Repeat with a duplicate, verify **Next** plays the first
visible entry, and check drag cancellation and keyboard moves on desktop and
narrow screens.

## 12. Omni search

As a listener, I can find a playlist or track from any browsing
page without switching sections or interrupting playback. The current page
changes what comes first, never where Musigo looks.

### Header and keyboard

- Use the supplied screenshots and [1Password’s search dropdown](https://support.1password.com/search-1password/)
  as layout references.
  Keep one compact, outlined **Search Musigo** field with a magnifier and
  shortcut hint in the header above the content. Center it in the desktop
  topbar as described in [§14](#14-contextual-playlist-topbar). Keep it
  visible as the page scrolls and Queue opens or closes.
- Click, tap, or press **⌘K** on macOS or **Ctrl+K** on Linux to focus the
  same field. On narrow screens, a labeled search button can expand it across
  the header. Keep the field reachable without a shortcut because browsers
  such as [Chrome](https://support.google.com/chrome/answer/157179) also use Ctrl+K.
  Don't steal focus from another text field, an active IME composition,
  or an open modal.
- Open one scrollable list directly below the field without moving the page.
  Follow the [editable combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/):
  keep focus in the input, highlight the first match, use ↑/↓ to move and
  Enter or a tap to open. Announce status and the active result. Escape
  dismisses search and restores prior focus without closing Queue. Tab or
  clicking outside dismisses without selecting.

### Matching and priority

- Search saved local and YouTube playlist titles, Library track titles, and
  titled tracks in saved playlists, including undownloaded entries. Exclude
  tracks in neither the Library nor a playlist. Use local data only, even
  offline. Never check YouTube, sync, or invoke media tools.
- Trim the query. Require at least two letters or digits, including non-ASCII
  letters (for example, **U2** or **東京**). Below that threshold, clear
  results, show a hint, and make no request. Search once **200 ms** after
  the last edit. Match a literal, case-insensitive substring of the title;
  punctuation such as `%` and `_` is not a wildcard.
- Show each playlist once and each track once by video ID, even across
  playlists or repeated entries. Keep distinct tracks with identical titles.
  Label each result with its title, type, and destination.
- Rank matches from the visible page first, then all other matches in the
  same list. On **Playlists**, prioritize playlists. On a **playlist detail**
  page, prioritize that playlist and its members, not **Add from library**.
  In **Local library**, prioritize Library tracks. Elsewhere use no boost.
  Within each group, prefer exact titles, then prefixes, then other matches.
  Break ties by title, type, and ID. Never change the underlying page order.
- Clear stale options immediately on edit. Cancel or ignore pending work on
  edit, dismissal, or navigation. Distinguish loading, no matches, and a
  retryable error. An old response must never replace newer results.

### Opening a result

- Selecting a playlist opens its detail page. Selecting a track scrolls its
  row into view, focuses it, and visibly highlights it, even on the current
  page. Prefer the open playlist, then the Library, then the oldest saved
  playlist containing that track (lowest playlist ID). For repeats, focus
  the first occurrence. Show the destination before selection.
- Selection closes search. Never autoplay, replace the queue, change playback
  position, or edit memberships. User-controlled sorting and filters are
  separate work, not part of search.

### Search acceptance

- In **Road trip**, search `mi` with a member **Midnight**, a Library-only
  track **Mi**, a playlist **Mix**, and an undownloaded **Mist** in another
  playlist. **Midnight** leads here, **Mi** leads in Library, and **Mix**
  leads on Playlists. All four remain discoverable. Repeat **Midnight** in
  two playlists and verify one result opens the correct occurrence.
- Type `m`, `mi`, `mix` within 200 ms. Only `mix` triggers a request. Clear
  or navigate before it returns; no stale list reopens. Verify accented case
  pairs, literal punctuation, no results, and retry after failure.
- With internet disconnected and the local server running, test keyboard and
  pointer use with both sidebar widths, Queue open, and touch at 320 px.
  Check focus, scrolling, and uninterrupted playback through selection.

## 13. Playlist reordering

- Reuse Queue’s drag, touch hold, drop indicators, cancellation, and Alt+↑/↓
  controls on the Tracks list of local and YouTube playlists. Move one
  occurrence at a time, keep controls usable, and announce the new position.
- Save the order in Musigo for the next playback. Never change YouTube, the
  current playback queue, other playlists, or downloaded files. Local additions
  append as before. Do not reorder the Library or Add from library.
- YouTube playlists follow source order until manually reordered. Subsequent
  checks retain surviving occurrences in saved order and append new occurrences
  in source order. Replacing the source resets manual ordering. These rules
  supersede the earlier source-order and order-added requirements.

## 14. Contextual playlist topbar

**Approved** (post-V1)

Keep the primary action for the page in reach while browsing long playlists.
On desktop, the topbar spans the full window above both the sidebar and the
page. Use the supplied YouTube screenshots for the expanded and collapsed
layouts, with Musigo’s colors and outlined controls.

- **Left:** Put a desktop hamburger toggle before the Musigo logo. Both
  stay in place when the sidebar changes width. Keep the icons in both
  widths; hide the labels and show tooltips in the collapsed rail. Keep
  Queue’s temporary expansion and compact navigation on narrow screens.
- **Center:** Keep one [Search Musigo](#12-omni-search) field. On desktop,
  use a pill with a magnifier on the right, centered in the window at up to
  36 rem wide. Keep it centered at either sidebar width and visible on scroll.
- **Right:** Show actions for the page being viewed, not the track playing.
  At narrow widths, keep compact navigation and 44 px touch targets with
  readable action labels. Put the two YouTube actions below search if they
  don’t fit beside it. Check at 320 px with Queue open: no horizontal page
  scrolling, and the Add tracks list and footer actions remain reachable
  in the modal. Leave the action area empty on other pages.

### Playlist actions

- **Playlists** (`/`): Replace the two row-level creation links with one
  **+ Add playlist** dropdown. **Add YouTube playlist** and **Create local
  playlist** open the URL and name forms in dialogs over Playlists. Keep
  input and show validation errors in the dialog. Cancel or Escape closes
  it without saving. A successful save closes the dialog, refreshes the
  cards on Playlists, and leaves playback unchanged.
- **YouTube playlist:** Move **Check for updates** (or **Retry check**) and
  **Sync** from below the hero to the topbar, in that order. Preserve the
  [sync rules](#2-check-updates--sync-new-tracks), pending count, and disabled
  states. Keep status, progress, and errors inline and track retries on rows.
- **Local playlist:** **+ Add tracks** opens a modal instead of showing the
  [full Library below the tracks](#browse-build-and-play). Keep **Add to
  playlist** on the Library page unchanged.

### Add tracks

- Focus a local title search on open. Show Library tracks in Library order,
  excluding current members by track ID, not title. Only playable tracks can
  be selected. Distinguish no remaining tracks from no search matches.
- Allow multiple selections with checkboxes. Keep selections across searches,
  show the selected count, and disable **Add** until at least one is selected.
  **Cancel** or Escape discards the selection. Keep focus inside the modal
  while open and return it to **Add tracks** on close.
- **Add** appends the selected tracks once each in selection order, preserving
  [saved order](#13-playlist-reordering). Recheck eligibility on submit. If a
  track is already a member, skip it. On failure, explain the issue and allow
  retry without duplicates. On success, close the modal and refresh the list
  and count. Never interrupt playback or change the active queue.

**Acceptance:** With A already in a local playlist, open **Add tracks** and
verify A is absent. Select C, search for B, select it, then cancel. Reopen
with no selections, repeat, and add. Expect A, C, B after reload and none of
those tracks in the picker. Verify the queue stays unchanged during the edit.

## 15. Add a YouTube track to Local library

**Approved** (post-V1)

As a listener, I can paste a YouTube video URL and download its audio to
**Local library** without creating, checking, or syncing a playlist.

- In place of the [empty topbar action area](#14-contextual-playlist-topbar)
  on **Local library**, show **+ Add track** even when the Library is empty.
  Open a dialog focused on **YouTube video URL**. **Cancel** or Escape
  returns focus to **+ Add track** without contacting YouTube.
- Only **Download MP3** starts the download. Accept `youtube.com/watch?v=…`
  and `youtu.be/…` links. If the link includes a playlist, use only the
  video ID. Reject playlist-only, malformed, and non-YouTube URLs before
  running media tools. Keep the input and show errors inline.
- Use the [existing download rules](#2-check-updates--sync-new-tracks) for
  MP3s, optional artwork, and one file per video ID. If already playable,
  show **Already in library** without downloading again. Reuse an existing
  undownloaded track so its playlist entries become playable too. Never
  create or change playlist memberships or order.
- Once accepted, close the dialog and show progress in the Library without
  blocking navigation. Show failures with **Retry**. On success, show the
  playable track with its title and usual Library actions. Leave playback
  and the queue unchanged. No file uploads or video storage.

**Acceptance:** In an empty Library, submit a video link with `&list=…`.
Verify one playable MP3 marked **No playlist** and no new playlist. Start
playback, then submit the same video via `youtu.be`. Expect **Already in
library**, one row, no second download, and uninterrupted playback.

## 16. Add to playlists from any track list

**Approved** (post-V1)

As a listener, I can save a playable track to one or more local playlists
without leaving the list where I found it. This replaces the Library-only
single-destination picker kept by [Contextual playlist topbar](#playlist-actions)
and extends the [local playlist rules](#browse-build-and-play) to more lists.

- Offer **Add to playlists** for playable tracks in **Local library**, local
  and YouTube playlist details, Queue’s **Now playing** and **Up next**,
  **Search Musigo** results, and the **Add tracks** picker. Use existing
  row actions where available. Keep normal search-result activation
  [navigational](#opening-a-result) and its listbox options free of nested
  buttons. In **Add tracks**, offer a separate action without toggling the
  checkbox or submitting the bulk form. If a save makes a track ineligible
  for that bulk form, refresh the list and keep other selections.
- Follow the supplied YouTube **Save to…** layout using Musigo’s design
  tokens: a compact dialog with a scrollable list of local playlists,
  showing cached artwork (or a fallback), title, and track count on the
  left and a bookmark on the right. Keep **+ New playlist** reachable in
  the footer even when the list scrolls or is empty. Never list YouTube
  playlists as destinations or show YouTube privacy labels.
- Activating an unsaved playlist row saves the track to that playlist
  immediately and keeps the picker open so the listener can choose more.
  Use distinct bookmark icons and accessible labels for **Saved** and
  **Not saved**. Saved rows show current membership and cannot remove it;
  removal stays a separate playlist action. **Close** or Escape returns focus
  to the opener (or the originating list if the row is gone) and does not undo
  confirmed saves. Keep the dialog keyboard- and touch-accessible at 320 px.
- **+ New playlist** opens an inline name form. **Create and add** creates
  a local playlist with the selected track as its first member and returns to
  the picker with that playlist marked **Saved**. Cancel returns without
  creating anything. Keep the entered name and show errors inline on failure.
- Recheck playability and destination eligibility on save. Append the track
  once by identity, not title or row occurrence; repeated saves leave its
  position unchanged. Update membership and counts after success. If a
  destination was deleted or local audio went missing, explain the failure
  inline and keep successful saves intact. Do not download, contact YouTube,
  change files or source playlists, or interrupt playback or edit the queue.

**Acceptance:** While a track plays, open **Add to playlists** from its
YouTube playlist row. With the track already in A, verify A is **Saved**
and cannot be removed. Add it to B, then create C with the track as its
first member. Open the picker from a duplicate **Up next** occurrence and
verify A, B, and C are **Saved**, with exactly one membership in each.
If another destination is deleted while the picker is open, selecting it
shows an inline error without undoing those saves. Verify the queue order
and playback are unchanged. Repeat picker access from each listed surface
with keyboard and touch, including a long playlist list at 320 px.

## 17. Background downloads and download history

**Proposed — pending human review** (post-V1)

As a listener, I can request downloads, keep organizing and playing my music,
and see what downloaded or failed without staying on the original page.

### Background transfers

- **Sync**, [**Download MP3**](#15-add-a-youtube-track-to-local-library), and
  download **Retry** record eligible work and return without waiting for the
  transfer. The local server continues after navigation, reload, or closing
  the tab. Run one track transfer at a time and queue additional requests
  instead of telling the user to wait and resubmit. Coalesce queued and active
  work by YouTube video ID and keep [one MP3 per video](#2-check-updates--sync-new-tracks).
  A playable copy is **Already in library**, not a new download.
- Keep [saved track reordering](#13-playlist-reordering) enabled during
  downloads, including on the playlist being synced. Playback, search,
  playlist creation and membership edits, and explicit YouTube checks must
  not wait for MP3 transfers. Download progress must not reset an in-progress
  reorder, move focus, or overwrite the saved order. Preserve stale-move
  validation when another action actually changes the track list.
- Replace the blanket wait rules in [Playlist Management](#4-playlist-management)
  and [Library removal](#delete-playlists-and-remove-downloads) with targeted
  conflict checks. Only defer a conflicting operation, such as replacing or
  deleting a source with an active transfer for that playlist, or removing
  the exact MP3 being saved. Explain what is blocking that action. Recheck
  queued work before starting it: if no request is still eligible because a
  source changed, a playlist was deleted, or a confirmed removal invalidated
  the request, show **Skipped** with a reason. Keep all existing Trash
  confirmation and revalidation rules. Downloads never change playlist
  membership or restore removed audio from a stale request.

### Downloads page

- Add **Downloads** (`/downloads`) to desktop and narrow navigation. Show
  **Queued** and **Downloading** tracks separately from newest-first history.
  Show the track title (or video ID until known), origin when known, time,
  and text status. Record outcomes in SQLite so history survives reloads and
  server restarts. Include existing recorded downloads using known dates;
  do not invent past attempts or sources.
- Show **Completed**, **Failed**, **Interrupted**, and **Skipped** outcomes
  with actionable reasons where relevant. Offer **Retry** for eligible failed
  and interrupted work. On server restart, show unfinished work as
  **Interrupted** rather than silently restarting it; retry reuses any valid
  MP3 already published. Keep historical entries after Library removal and
  distinguish a past success from audio that is currently playable. No delete
  or restore actions on completed history.
- Keep relevant progress and retry feedback on Library and playlist pages,
  with a link to **Downloads** and the same persistent player. Read download
  status without reloading the Library or playlist on every update. Refresh
  track lists when their displayed data changes, and stop status requests
  when relevant work finishes or the progress view is left. No scheduled
  work, parallel MP3 transfers, or new playlist sorting controls in this scope.

**Acceptance:** Hold a playlist download open. Reorder tracks in that same
playlist, edit a local playlist, remove an unrelated download through the
existing confirmation, then request a second video. The edits save before
releasing the first transfer, playback continues, and the second item appears
as **Queued**. Request the same video from another eligible source and verify
one transfer and one MP3. Close the browser tab with the local server still
running, then reopen **Downloads** and verify the completed history and saved
order. Separately restart the server during a transfer; verify **Interrupted**
remains visible and **Retry** completes without fetching a second copy of an
already published MP3.

## 18. Center the player controls and progress bar

**Proposed — pending human review** (post-V1)

Center the controls in the [bottom player](#bottom-player) on the full window,
not in the space left over between the side groups. The supplied screenshot
shows how the uneven side groups currently push the controls to the right.

- Align the midpoint of the seek line with **Play/Pause** and the window’s
  horizontal midpoint. Keep the transport above the line and elapsed time and
  duration on either side. Different timestamp lengths must not shift the line.
- Keep Queue and track details on the left, and mute, volume, and **Full
  screen** on the right in the desktop layout. Long titles, sidebar resizing
  or collapse, and opening Queue must not shift the center axis. Use the
  same alignment in full-screen Now playing and when no track is selected.
- At narrow widths, keep the transport and seek line centered as the groups
  stack. Keep all controls and focus outlines reachable without horizontal
  scrolling or obscuring the last list row. This changes layout only; keep
  the playlist hero waveform, seek behavior, and playback state unchanged.

**Acceptance:** At 1920 px, play a track with a long title and a duration
wider than the elapsed label. Verify **Play/Pause** and the seek line are
both centered on the window. Collapse and expand the sidebar,
resize it, open Queue, and enter and exit full screen. Verify the alignment
holds and playback continues. Resize to 320 px and seek by keyboard and touch;
verify the centered controls remain reachable without overlap or horizontal
scrolling.

## 19. Auto DJ crossfade

**Approved** (post-V1)

As a listener, I can blend into the next queued track instead of hearing
an abrupt handoff.

- Add a keyboard- and touch-accessible **Auto DJ** toggle to the bottom
  player. Start off and show the on/off state without relying on color.
  Keep the setting across tracks, in-app navigation, and full-screen changes.
  When off, keep the [existing playback behavior](#playback-modes).
- Right-click **Auto DJ** or press Shift+F10 on the button to set the
  transition duration without toggling playback or the mode. Accept 1–30
  whole seconds, defaulting to **6 seconds**. Type a value or use − and +
  to adjust by one second. Enter or clicking outside saves a valid value
  in this browser. Escape cancels. Changes apply to the next transition,
  never a fade already in progress.
- For automatic advances to a different queue occurrence, start the next
  playable track from the beginning when the selected time remains on the
  outgoing track. Shorten the overlap if either track is too short. Fade
  the outgoing track to silence while fading the incoming track from silence to
  the listener’s selected volume. Both tracks respect the same volume and
  mute controls throughout; the slider doesn’t move during a fade. Use the
  actual queue order, including Shuffle and Repeat All. No fade when
  repeating the same occurrence or when there is no next track.
- During the fade, keep the outgoing track as **Now playing** and the
  incoming occurrence in **Up next**. At full incoming level, stop and
  release the outgoing audio and promote the incoming occurrence exactly
  once. Its timeline continues from where the fade left it, without a
  restart. Keep the outgoing occurrence in playback history for **Previous**;
  never remove anything from a saved playlist or the Library.
- Pause and resume both tracks together during an overlap, including via
  [media keys](#8-media-keys). Explicit playback selections and skips stay
  immediate. If the listener seeks, turns Auto DJ off, or changes which
  occurrence is next before the handoff, cancel that blend and restore the
  outgoing track to the selected level. Ignore late events from canceled
  blends. If the next track can’t start in time or fails mid-fade, restore
  the outgoing track to the selected level and let it finish if possible,
  then use the existing advance, skip, and retry rules. If the browser can’t
  mix, keep ordinary playback working. No beat matching or effects.

The overlap is a scoped exception to the [single audio element rule](#7-frontend-state-refactor)
and the [media key behavior](#8-media-keys): allow two audio sources during an
Auto DJ transition, but keep one player, one queue, and one set of controls.

**Acceptance:** Set player volume to 40%, enable Auto DJ, and play A followed
by B and C, each long enough for a six-second overlap. Hear A fade out while
B fades in. Pause and resume during the blend; neither track progresses while
paused. At handoff, B alone plays at the selected 40%, its timeline reflects
the overlap, C is next, and **Previous** returns to A. Repeat and remove B from
**Up next** during the blend: B stops, A stays current, and the next advance
follows the edited queue without reviving B. Verify no Library files or saved
playlists changed. Set a three-second duration during a six-second blend.
Verify the current blend finishes as before, the next lasts three seconds,
and reopening the control after reload shows 3.

## 20. Track radio

**Proposed — pending human review** (post-V1)

As a listener, I can use a track as the seed for a queue of similar music I
already have in my Local library.

- Add **Radio** to the existing track dropdown in **Local library**, both
  playlist types, and Queue’s **Up next**, for playable tracks only. No new
  page, panel, or player control. Selecting it appends up to 10 tracks to
  **Up next** without interrupting playback or changing the existing order.
  The selected track is the seed, not an automatic addition. If the player
  is idle, press **Play** as usual.
- Use only playable downloads. Prefer tracks that share saved playlists
  with the seed, then tracks with matching title words. If fewer than 10
  qualify, add fewer rather than padding with unrelated tracks. Deduplicate
  by YouTube video ID: exclude the seed, tracks already current or queued,
  and tracks already added by this Radio session, even if later removed.
  No internet requests, downloads, audio analysis, or saved playlist changes.
- On advancing past a Radio entry, append up to 10 more from the same seed
  once three or fewer unplayed Radio entries remain, counting the incoming
  entry if it is from Radio. With an untouched initial batch of 10, the first
  refill occurs after seven Radio tracks have played. Count Radio entries,
  not the playback percentage of the current track or the length of the
  whole queue. Replaying an entry does not count twice. Refill at most once
  per advance, including an Auto DJ handoff, and stop when no matches remain.
- Radio entries use the existing queue controls and playback modes. Replacing
  the queue or removing all remaining Radio entries ends refills. Selecting
  **Radio** again starts a session with the new seed without clearing the
  queue. Use the existing queue announcement to report additions or no matches.

**Acceptance:** With internet disconnected and the local server running,
play A with B already queued. Select **Radio** from a playable track’s
menu with at least 20 eligible matches. Verify A keeps playing, B stays
first, and 10 distinct matches follow. After six Radio entries finish,
verify no refill; after the seventh, verify 10 more are appended behind
those still queued. Repeat with only two eligible matches and a missing
MP3: only the two playable matches are added, no duplicate or unavailable
track is added later, and playback stops normally with Repeat Off. Verify
saved playlists and files are unchanged.

## 21. Automatically check and sync new YouTube playlists

**Proposed — pending human review** (post-V1)

As a listener, I can add a YouTube playlist and get its playable tracks
without separately clicking **Check for updates** and **Sync**.

- Explain in the **Add YouTube playlist** dialog that submitting starts an
  initial check and downloads eligible tracks. After validating the URL and
  saving a new playlist, run one check on the server. Only after it succeeds,
  sync tracks eligible under the [existing download rules](#2-check-updates--sync-new-tracks).
  If nothing needs downloading, do not start Sync. Keep one MP3 per video ID
  and reuse existing playable downloads.
- Return to **Playlists** after saving without waiting for the check or
  downloads. Keep playback and navigation uninterrupted. If media work is
  already active, show the new playlist as waiting and start its initial
  check when the slot is free. Do not start queued work for a playlist that
  was deleted or whose source changed while waiting. Show checking, syncing,
  and errors in the existing playlist status surfaces.
- If the initial check fails, keep the playlist saved, show **Retry check**,
  and do not sync. The manual Check and Sync actions remain available for
  recovery and future updates, and failed tracks keep their existing
  **Retry** action.

This is a one-time exception to [Add Playlist](#1-add-playlist) and the
[first-check rule](#2-check-updates--sync-new-tracks). Cancel, invalid URLs,
re-adding an existing playlist, creating a local playlist, and editing a
source do not trigger the workflow. No checks run on startup or a timer.
The [download history proposal](#17-background-downloads-and-download-history)
is separate.

**Acceptance:** Add a new YouTube playlist with one already-local track and
one eligible new track. Without clicking Check or Sync, verify one successful
check and one new MP3, with both tracks playable and navigation uninterrupted.
Submit the same source again and verify no extra check or download. Add a
second playlist whose check fails: it remains saved, shows **Retry check**,
and starts no downloads.

## 22. Rekordbox playlist export

**Approved** (post-V1). See the
[backlog epic](backlog.md#epic-rekordbox-playlist-export).

As a DJ, I can import one saved local or YouTube playlist into rekordbox
in [Musigo's saved order](#13-playlist-reordering), without waiting for Sync
or rebuilding the set by hand.

- On either playlist detail page, **Export to rekordbox** opens a preview
  showing the playlist name, number of playable entries, and skipped entries
  with reasons. **Export N tracks** downloads the playable subset without
  leaving the playlist. With nothing playable, explain why and offer no
  download. Cancel or Escape before export changes nothing and returns focus
  to the trigger. Keep the preview and actions usable by keyboard and touch
  at 320 px, and report errors and count changes in text.
- Use committed playlist membership and order, not the active queue, a
  browse sort, or client-supplied paths. Keep repeated occurrences in their
  saved positions relative to the other included entries. Only reference
  trusted, playable local MP3s under the same rules as the player. Work from
  current state when export is requested: if the preview is stale, skip files
  that are no longer playable or safe, include newly playable entries, and
  report the actual count if it differs. If none remain, report an error
  instead of downloading an empty file.
- Distinguish **Not downloaded**, **Missing on YouTube** (still a member but
  unavailable as of the last successful check), and **Local MP3 missing**
  (a recorded download whose file is absent). Export a track missing on
  YouTube if its local MP3 still plays. A track removed from the source is
  no longer a member after a successful check and does not appear in the
  preview or export even if its MP3 is still in the Library.
- Export works offline with the loopback server running and while a Sync
  is active on the same playlist. It does not take the shared media slot,
  wait for a transfer, contact YouTube, start a media tool, or change audio,
  memberships, saved order, playback, or queue. The
  [background download redesign](#17-background-downloads-and-download-history)
  is not a prerequisite.

Use UTF-8 M3U8 only, with absolute host paths, for **File → Import → Import
Playlist** in the [rekordbox 7.3.0 manual, p. 40](https://cdn.rekordbox.com/files/20261125175011/rekordbox7.3.0_manual_EN.pdf#page=40).
Keep repeats and saved order. Allow spaces and Unicode. Report and skip
paths with `#` (which did not import reliably) or characters that cannot
be represented on one line. Rekordbox uses MP3 title tags or filenames, not
M3U8 title labels; untagged Musigo files may show their hex filenames.
Validate export generation on Linux and the actual import on macOS with
access to those MP3s. Document the tested versions and import steps. XML,
audio copying or retagging, cross-machine relinking, direct writes to
rekordbox, USB export, DJ sorting, and set generation are out of scope.

**Acceptance:** Save a YouTube playlist in order `C, B, A, C, D`. Hold Sync
on B, leave A marked **Missing on YouTube** with a playable MP3, and make D's
local MP3 disappear after preview. Export yields `C, A, C` and reports the
changed count before Sync finishes; playback and the queue stay unchanged.
Rekordbox imports those three occurrences in that order and can play them.
A track already removed by a successful check is absent from preview and
export. A symlink is never exported. If all playable files disappear after
preview, show an error without an attachment. Repeat the ordered export
from a local playlist with internet disconnected, and exercise preview,
Cancel, Escape, and export with keyboard and touch at 320 px.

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

- Target macOS and Linux. Bind to loopback; access is from the same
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
  play flow on macOS and Linux.
- Editing a source validates the URL, rejects duplicates, and resets the
  selected playlist without fetching or changing any downloaded files.
- For V1 only, verify playlist deletion with exclusive, shared, repeated,
  missing, and unrelated tracks. Cancel and stale confirmation do not move
  files. A partial Trash failure leaves the playlist retryable and preserves
  failed downloads. The [post-V1 acceptance](#local-playlists-acceptance)
  replaces this with separate playlist deletion and Library removal checks.
- In Chrome on macOS and Chromium on Linux, install and relaunch Musigo.
  Verify the name, uncropped icon, and standalone **Playlists** window.
  Launch with the local server stopped, then start it and confirm **Retry**
  opens **Playlists**. Verify the service worker caches only the fallback page.
- Disconnect from the internet while keeping the local server running. Verify
  local browsing, playback, seeking, and queue navigation. A failed YouTube
  check must preserve local tracks and memberships and allow retry after
  reconnecting.

## Out of scope

Windows support, audio editing, stem separation, scheduled or startup sync,
custom library locations, homelab or network access, and desktop packaging.
