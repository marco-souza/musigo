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
outline with a 2 px offset; never remove the focus indicator.

[spotify-design]: https://developer.spotify.com/documentation/design

Use system sans-serif type: `24/32` px for page titles, `16/24` px for track
names, `14/20` px for controls and body text, and `12/16` px for metadata.
Use tabular digits for durations. Space in steps of `4`, `8`, `12`, `16`, `24`,
and `32` px; start with an `8` px corner radius and `40` px controls.

## Library and sync

- **Navigation:** Use a Myspace-inspired desktop sidebar: the Musigo logo
  links home, Playlists and Local library stack below it, and the player
  anchors the bottom. The library scrolls independently. On narrow screens,
  use compact top navigation. Mark the active section with a rule and stronger
  type, and keep breadcrumbs on secondary pages.
- **Home:** Lead with a grid of square playlist covers. Put the title and check
  status beneath the artwork, not beside a thumbnail. Use the first cached
  track cover in source order if the playlist has no cover. When empty, show
  **Add playlist** as the single primary action. Browsing never fetches art
  from YouTube.
- **Add playlist:** Use one labeled URL field. Keep errors inline and preserve
  the entered URL after validation fails. Adding does not check YouTube.
- **Playlist detail:** Lead with a hero: title, a round outlined Play control,
  and large square artwork. Place the artwork beside the title on desktop and
  stack the composition on narrow screens. Put ordered tracks beneath it in
  compact, ruled rows. Align track number, artwork, title, and status; put
  playback beside the art, not in a separate column of large buttons.
- **Sync controls:** Put **Check for updates** and **Sync** in a quiet toolbar
  below the hero. Check comes first. When a check finds new tracks, **Sync N
  new tracks** becomes the primary green action. Explain disabled Sync with
  **Not checked**, **Up to date**, or the relevant reason. Show a short useful
  summary rather than a row of zero counts.
- **Progress:** Use quiet inline status, not a blocking dialog. Label checking,
  downloading, downloaded, unavailable, and failed states in text. Put retry
  actions next to their errors. Announce outcomes, not every progress tick.

## Playlist management

See the [playlist management requirements](PRD.md#4-playlist-management).

- Place **Edit source** and **Delete playlist** among secondary playlist
  actions. Keep the hero and sync toolbar focused on playback and updates.
- Reuse the labeled URL field and inline errors for **Edit source**. Explain
  that the track list will reset and local downloads will stay. Keep the URL
  in the field if validation fails.
- In the delete dialog, name the playlist and list the exclusive downloads
  that will move to the OS Trash. State when there are no files to move and
  explain that shared downloads stay. Use a labeled destructive outline for
  **Delete playlist**; don't rely on color to convey the consequence.
- Focus **Cancel** when the dialog opens. Support Escape and restore focus to
  the opener on cancel. If the preview changes, show the new list and require
  a fresh confirmation. For partial failures, name the tracks that failed
  and show what the user can retry.

## Player

- Show one persistent player whenever there is a current track or anything
  queued. Stack track details, transport controls, and a compact waveform at
  the bottom of the desktop sidebar. On narrow screens, use a bottom dock
  that reserves its own space so it never covers the last row or keyboard
  focus. Keep the player visible when paused or finished.
- When a track from the displayed playlist is active, give its waveform room
  in the hero. Share the dock's playback position and decoded waveform; don't
  render a waveform for every row. Use the Play control and row state to show
  what is active. Before playback, use a quiet empty state with no fake wave.
- Use named native buttons and range inputs. Seek with arrow keys. If the
  waveform cannot be decoded, keep the normal seek slider usable. A waveform
  shows playback position; it is not an editing surface.
- Give playable rows one queue-actions button with **Play next** and **Add to
  queue**. Keep those actions secondary to Play, and announce additions.
- Open **Queue** above the dock via its button or dock whitespace. Show
  **Now playing** and an ordered, scrollable **Up next** list with play and
  remove controls. Show a text state for paused, finished, and empty queues.
  Support Escape and return focus to the Queue button on close.

## Shared components

Use in-app primitives for artwork and its neutral music-note fallback, SVG
icons, actions, status labels, and empty states. Compose them into playlist
cards, the playlist hero, track rows, the sync toolbar, and the player dock.
Keep all colors, focus, type, and spacing on the tokens above. No third-party
component library or separate theme variants for V1.
