# Musigo V1 Design System

Use SoundCloud as a reference for browsing by artwork and playing from a
persistent waveform player. Musigo has its own colors, typography, and icons.
The playlist library takes priority; the player stays in reach without
competing with the page's primary action.

## Tokens

| Role | Value | Use |
| --- | --- | --- |
| Background | `#10121C` | Window and page canvas |
| Surface | `#191D2B` | Cards, inputs, and player |
| Surface raised | `#23283A` | Hover and selected rows |
| Text | `#F4F5FA` | Titles, labels, and controls |
| Text muted | `#A9B0C5` | Metadata and inactive labels |
| Border | `#738098` | Control boundaries and dividers |
| Action | `#78A9FF` | Primary buttons, links, and focus |
| Playback | `#BA9CFF` | Active track and waveform progress |
| Success | `#65D9A0` | Downloaded and up-to-date states |
| Error | `#FF9CA9` | Failed checks and downloads |

Use the background color for text on filled blue buttons. Keep the unplayed
waveform neutral so the purple progress is visible. Use a 2 px focus outline
with a 2 px offset; never remove the focus indicator.

Use system sans-serif type: `24/32` px for page titles, `16/24` px for track
names, `14/20` px for controls and body text, and `12/16` px for metadata.
Use tabular digits for durations. Space in steps of `4`, `8`, `12`, `16`, `24`,
and `32` px; start with an `8` px corner radius and `40` px controls.

## Library and sync

- **Home:** Show saved playlists as artwork-led cards with titles and check
  status. When empty, show **Add playlist** as the single primary action.
- **Add playlist:** Use one labeled URL field. Keep errors inline and preserve
  the entered URL after validation fails. Adding does not check YouTube.
- **Playlist detail:** Use ordered track rows with artwork, title, status, and
  playback when available. Use a neutral music-note tile when artwork is absent.
- **Sync controls:** Show **Check for updates** first. After a successful check,
  show **Sync N new tracks** only as an enabled action when tracks are pending.
  Explain a disabled **Sync** with **Not checked** or **Up to date**.
- **Progress:** Use quiet inline status, not a blocking dialog. Label checking,
  downloading, downloaded, unavailable, and failed states in text. Keep check
  and track retry actions next to their respective errors.

## Player

- Anchor the player to the bottom across app navigation; reserve space so it
  never covers the last row or the keyboard focus. Compress metadata before
  hiding playback controls when space is tight.
- Group cover art and title, previous/play/next, and a seekable waveform with
  elapsed and total time. Keep the active track clear in the playlist.
- Show an empty state without fake progress. Disable unavailable controls.
  The waveform shows playback position; it is not an editing surface.
- Support tab navigation and named controls. Use a native range input for
  seeking so arrow keys work. Announce job outcomes, not every progress tick.

No component library or separate theme variants for V1. Implement only the
patterns used by each epic.
