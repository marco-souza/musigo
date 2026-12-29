# Musigo V1 Design System

Use SoundCloud as a reference for browsing by artwork and playing from a
persistent waveform player. Musigo has its own colors, typography, and icons.
The playlist library takes priority; the player stays in reach without
competing with the page's primary action.

## SoundCloud reference

The [playlist page][soundcloud-playlist] leads with a large square cover and a
round Play control. The [track page][soundcloud-track] gives the waveform most
of the hero, while a thin transport stays available across pages. Use that
hierarchy, not SoundCloud's branding, social features, or page chrome.

[soundcloud-playlist]: https://soundcloud.com/bonobo/sets/migration-selections
[soundcloud-track]: https://soundcloud.com/bonobo/kerala

## Tokens

| Role           | Value     | Use                                         |
| -------------- | --------- | ------------------------------------------- |
| Background     | `#121212` | Window and page canvas                      |
| Surface        | `#181818` | Cards, inputs, and player                   |
| Surface raised | `#232323` | Hover and selected rows                     |
| Text           | `#F5F5F5` | Titles, labels, and controls                |
| Text muted     | `#B3B3B3` | Metadata and inactive labels                |
| Border         | `#727272` | Control boundaries and dividers             |
| Accent         | `#1ED760` | Primary actions, links, focus, and playback |
| Success        | `#79E8A1` | Downloaded and up-to-date states            |
| Error          | `#FF9AA6` | Failed checks and downloads                 |

Use [Spotify green][spotify-design] as the accent reference, not its branding.
Use transparent buttons with a 1 px green outline for primary actions and
prominent Play controls. Give secondary controls a neutral outline, and use
subtle tint on hover and selected states instead of solid accent fills. Keep
unplayed waveform bars neutral and the played area green. Use a 2 px focus
outline with a 2 px offset. Inset the outline on scrollable cards so the
row cannot clip it.

[spotify-design]: https://developer.spotify.com/documentation/design

Use system sans-serif type: `24/32` px for page titles, `16/24` px for track
names, `14/20` px for controls and body text, and `12/16` px for metadata.
Use tabular digits for durations. Space in steps of `4`, `8`, `12`, `16`, `24`,
and `32` px; start with an `8` px corner radius and `40` px controls.

## Library and sync

- **Navigation:** Span the desktop topbar across both the sidebar and page.
  Put the hamburger before the Musigo logo on the left, a centered search
  pill up to 36 rem wide, and the current page’s actions on the right. The
  bar stays visible while the library scrolls. Neither the toggle nor search
  shifts when the sidebar changes width. Keep the icons aligned in both
  layouts. Start the expanded sidebar at 320 px. Let users drag its right
  edge or use the arrow keys to choose 224–448 px. Remember the width locally
  and reset it on double-click or Enter. Use labels there and tooltips on hover
  and keyboard focus in the rail. Keep **Playlists** and **Local library**
  above the independently scrolling **Queue**. Queue temporarily expands
  the sidebar; closing it restores the rail. At narrow widths, keep compact
  navigation above search.
  Fit a single action beside search, but give the YouTube action pair a row
  of its own. Use readable labels and 44 px touch targets. Queue stays above
  the bottom bar. Mark the active section with a pill on desktop, an
  underline on narrow screens, and stronger type in both layouts. Keep
  breadcrumbs on secondary pages.
- **Home:** Lead with separate **Local playlists** and **YouTube playlists**
  rows of square covers. Each row scrolls sideways independently with touch
  and keeps focused links visible. Put the title below the artwork and show
  check status for YouTube only. Fall back to the first cached track cover in
  playlist order or the music-note tile. Browsing never fetches art from
  YouTube. For playlists with playable audio, show a round Play button on the
  lower-right of the cover on hover or keyboard focus, and keep it visible on
  touch. Play starts the saved order without navigating; the card still opens
  the playlist.
- **Add playlist:** Open one dropdown from the Playlists topbar for **Add
  YouTube playlist** and **Create local playlist**. Open the selected form
  in a dialog and focus its URL or name field. Keep validation errors inline
  without clearing input. Cancel, Escape, and a successful save return
  focus to **Add playlist**. Saving refreshes the cards in place and does
  not check YouTube.
- **Playlist detail:** Lead with a hero: title, a round outlined Play control,
  and large square artwork. Place the artwork beside the title on desktop and
  stack the composition on narrow screens. Put ordered tracks beneath it in
  compact, ruled rows. Align track number, artwork, title, and status; put
  playback beside the art, not in a separate column of large buttons.
  On local playlists, use **Add tracks** in the topbar. Open a modal with a
  focused Library title search, scrollable checkbox rows, and the selection
  count beside **Cancel** and **Add**. Keep existing members out of the list
  and label unplayable tracks **Unavailable**. Size the modal to the viewport
  and leave both buttons reachable on narrow screens.
  Reorder the main Tracks list on either playlist type with the same drag,
  touch hold, drop line, cancellation, and Alt+↑/↓ behavior as Queue. Keep
  row controls separate from dragging and announce saved positions.
- **Sync controls:** Put **Check for updates** and **Sync** in the YouTube
  playlist topbar, in that order. When a check finds new tracks, **Sync N
  new tracks** becomes the primary green action. Keep status, progress, and
  errors below the hero. Explain disabled Sync with **Not checked**, **Up to
  date**, or the relevant reason. Show a short summary rather than zero counts.
- **Progress:** Use quiet inline status, not a blocking dialog. Label checking,
  downloading, downloaded, unavailable, and failed states in text. Put retry
  actions next to their errors. Announce outcomes, not every progress tick.

## Playlist management

See the [source editing requirements](PRD.md#4-playlist-management) and
[local playlists requirements](PRD.md#9-local-playlists-post-v1).

- **Add to playlists:** Use one compact, YouTube-inspired Save to dialog.
  Show the track title and Close above a scrolling list of local playlists,
  newest first. Put cached square artwork or a music-note tile on the left,
  then title and track count. Use an outlined **Not saved** bookmark or a
  filled **Saved** bookmark on the right. The whole row saves immediately;
  a saved row never toggles membership off. Keep **+ New playlist** below
  the scroll area, even when empty. Swap the list for a name field, inline
  errors, **Cancel**, and **Create and add** without opening another dialog.
  Return focus to the trigger or the list if its row disappeared.
- In Queue’s Now playing, Search, and Add tracks, use a 44 px bookmark button
  beside the existing play, navigation, or checkbox control. Keep buttons
  outside search options. **Alt+Enter** opens the picker for the highlighted
  playable result; **Enter** still navigates.
- Place **Export to rekordbox**, **Edit source**, and **Delete playlist**
  among secondary playlist actions. Keep the hero and topbar focused on
  playback and updates.
- **Export to rekordbox** opens a preview on either playlist type, even
  during Sync. Name the playlist, count exportable entries, and show skipped
  tracks with reasons in a scrollable list. Keep **Cancel** and **Export N
  tracks** reachable on narrow screens, with no export action when none are
  eligible. Restore focus on dismissal and announce failures and changed
  counts without navigating or interrupting playback.
- Reuse the labeled URL field and inline errors for **Edit source**. Explain
  that the track list will reset and local downloads will stay. Keep the URL
  in the field if validation fails.
- Name the playlist in the delete dialog and say that downloads stay in the
  library. In the Library's separate **Remove** dialog, name the track and
  affected local playlists and say that the MP3 moves to OS Trash. If the
  preview changes, show the updated list and require a fresh confirmation.
- Use labeled destructive outlines. Focus **Cancel** when a confirmation
  opens. Support Escape and restore focus to the opener on cancel. Show
  failures inline with a retry path.

## Player

- Use one full-width bottom bar on all screens, spanning both the sidebar
  and page on desktop. Reserve its height even when empty so it never covers
  the last row or a focused control. When no track is selected or queued, use
  a music-note tile and **Nothing playing**. Keep track artwork and title
  visible while queued, paused, or finished.
- **Desktop bar:** At left, put **Queue** before the 48 px cover, track
  title, and source playlist link. In the center, place **Shuffle**, **Previous**,
  **Play/Pause**, **Next**, and **Repeat** above elapsed time, a thin seekable
  progress line, and duration. At right, place **Auto DJ**, mute, volume, and
  **Full screen**. Give the left and right groups equal width and reserve equal
  space for both timestamps. Align **Play/Pause** and the midpoint of the
  seek line with the window center, even with Queue open or in full screen.
  Keep a visible gap between them and visible focus on compact buttons.
  On narrow screens, stack the groups on the same center axis without
  hiding controls or requiring horizontal scrolling.
  Do not add a microphone, device picker, or mini-player.
- Keep every control keyboard accessible with the token focus outline
  visible and unclipped. Use text or distinct icons as well as color to
  show Shuffle on/off, Repeat Off/All/One, and mute state. Label the 0–100%
  volume slider. Gray out its fill while muted; changing the slider unmutes
  at the new level. The mute button preserves the level. Keep settings across
  tracks, navigation, resizing, and full-screen transitions. Use a turntable
  for **Auto DJ** and loop arrows for **Repeat**, with a 1 inside for Repeat
  One. Mark active modes with a dot, as on Shuffle. Expose the mode and state
  through accessible names or pressed state and tooltips. During a crossfade,
  show the outgoing track and seek position until the incoming track takes over.
  Right-click or Shift+F10 opens a compact popover above the turntable with
  a single row: circular minus button, focused seconds input, circular plus button.
- When a track from the displayed playlist is active, give its waveform room
  in the hero. Sync its seek position with the dock's progress line; don't
  render a waveform for every row. Use the Play control and row state to show
  what is active. Before playback, use a quiet empty state with no fake wave.
- Use named native buttons and range inputs. Seek with arrow keys. If the
  waveform cannot be decoded, keep the normal seek slider usable. A waveform
  shows playback position; it is not an editing surface.
- Use one three-dot button for track actions. On playable tracks, **Play
  next** and **Add to queue** insert first or append last in **Up next**
  without starting or interrupting playback. Include **Add to playlists**
  in this menu in the Library and both playlist types. Keep **Remove from
  library** in the Library only. Keep these
  actions secondary to Play and announce queue additions. Playing a playlist
  track starts it immediately and queues the remaining playable tracks in
  playlist order; **Play** starts an idle queue.
- Shuffle starts off. Shuffle upcoming entries once without changing the
  current track or history; turning it off restores the remaining order
  while respecting edits. Repeat cycles **Off → All → One → Off**: stop on
  the last entry, wrap to the first, or replay the current entry. Manual
  skips still work in One. Skip unavailable audio and stop with a retry
  action if nothing can play. Changing volume never starts playback.

### Queue

- Toggle **Queue** via its button or non-control space in the bar. On
  desktop, put it below navigation in the existing sidebar, not in a
  second sidebar. On narrow screens, put it above the bar. Keep its header
  reachable while the list scrolls independently of the page and player.
  Put the playlist name beneath the header title as a link when known.
- Show **Now playing** with artwork, title, and playback state, then
  **Up next** in actual playback order. Keep each title on one line with
  the related playlist or **Local library** below. Scroll clipped titles to
  the end on hover or keyboard focus unless reduced motion is requested.
  Use the artwork and title as the play
  target without a play icon. Put **Add to playlists** and **Remove from
  queue** in one three-dot dropdown per occurrence, including duplicates.
  On narrow screens, open track menus above the row so the last visible
  item’s menu clears the player. Label paused, finished, and empty states in text.
- Drag the **Up next** card itself, without a handle or extra buttons. Mark
  the drop position with a line. On touch, hold to drag and swipe to scroll.
  Alt+↑/↓ moves the focused card. Keep focus and announce its new position.
  Escape cancels a drag before it closes Queue.
- Show only an **×** in the header for the close action, with the accessible
  name **Close queue**. Closing with × or Escape returns focus to the
  **Queue** button without changing playback or the list.

### Full-screen Now playing

- **Full screen** replaces the browsing area with large, centered local cover
  art (or the music-note fallback), title, links to available playlists, and
  duration. Following an in-app navigation link leaves the expanded view
  without restarting playback. Keep the gradient dark behind the text, vary
  its hue by track,
  and use slow animation only when reduced motion is not requested. Use the
  same layout for the expanded in-window fallback.
- Keep the same bottom bar and Queue's open or closed state. On desktop,
  Queue stays below the navigation on the left; on narrow screens, keep
  top navigation and Queue above the bar.
- **Exit full screen** or browser exit restores the previous page, scroll
  position, and focus without restarting audio or losing queue edits.
  When Musigo handles Escape and focus is in Queue, close Queue first.
  Respect the browser's own full-screen exit.

## Shared components

Use in-app primitives for artwork and its neutral music-note fallback, SVG
icons, actions, status labels, and empty states. Compose them into playlist
cards, the playlist hero, track rows, the sync toolbar, and the player dock.
Keep all colors, focus, type, and spacing on the tokens above. No third-party
component library or separate theme variants for V1.
