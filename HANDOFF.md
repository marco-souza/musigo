# Musigo V1 Handoff

## Run

Follow [README.md](README.md) to install mise-managed tools and build the
frontend. Generate the app key and migrate SQLite once for a fresh install.
Start one app process with `mise exec -- go run .` from the project root and
open [Musigo on localhost](http://127.0.0.1:8000). No separate worker or Vite
process is needed. The listener is restricted to loopback; there is no login.

Checks and downloads share one in-process slot. There are no startup or
scheduled checks. An interrupted track remains eligible for **Sync** or
**Retry**. If its MP3 was already published, the next attempt validates and
reuses it.

## Verified in T006

- `mise fmt --check`, `mise exec -- go test -count=1 ./...`,
  `mise exec -- npm run check`, `mise exec -- npm run types:check`, and
  `mise run build` passed on macOS ARM64. Mise's yt-dlp, FFmpeg, and ffprobe
  all ran on this host.
- A fresh build listened on `127.0.0.1` with the example configuration and
  with the default host. The smoke test used a temporary SQLite database and
  Music folder, fake yt-dlp, real FFmpeg/ffprobe, and a fresh Chrome context.
  It did not contact YouTube or read Brave profiles.
- Verified URL validation, add without media calls, explicit checks, failed
  check retry without losing memberships, disabled sync when unchanged,
  one-new-track sync, non-blocking progress, per-track failure and retry,
  deduplication by video ID, and membership-only removal.
- Verified embedded JPEG artwork and playable MP3s without thumbnails. The
  audio route served byte ranges and rejected missing or symlinked files.
  Chrome played and sought the local MP3, skipped unavailable tracks in
  source order, and kept playing across navigation.
- Linux x64/ARM64, Windows x64, and macOS Intel builds cross-compiled only.
  T004 previously ran fake-media tests in a Linux ARM64 container; this is
  not full native or browser verification.

## T007 corrections

- Non-loopback `SERVER_HOST` values fall back to `127.0.0.1`. Non-loopback
  `serve --host` values are rejected before Laravel starts.
- Downloads and playback reject a linked `Musigo` directory, while the
  system Music folder itself can be redirected. Fix the `Musigo` folder
  before retrying a failed download.
- A recorded MP3 that playback cannot serve counts as missing locally, not
  downloaded. It prevents **Up to date** but does not become eligible for
  sync or retry. Restore the original file to resume playback.
- On macOS ARM64, Go tests (including focused race tests), frontend checks,
  and an isolated build passed. Ordinary startup, explicit `serve`, and the
  Air dev server each listened only on `127.0.0.1` and served `/up`. These
  checks used temporary storage and no YouTube or Brave profile access.

## Verified in T011

- Compared the UI to the SoundCloud references in [DESIGN.md](DESIGN.md).
  Inspected 1280 × 900 and 320 × 600 Chrome captures on macOS ARM64: square
  playlist covers, a prominent hero Play button, a wide waveform, a compact
  dock, a quiet sync toolbar, and flat track rows. Cards and heroes use
  the first available cached track cover in source order when no playlist
  cover is set, and fall back to a music-note tile when no local art exists.
  Browsing did not invoke media tools or make external requests.
- Verified retained input and inline Add errors; explicit check, sync, and
  retry; visible keyboard focus; and no dock overlap with the focused last
  row. The hero and dock share one decoded waveform with distinct timeline
  IDs. Arrow-key seeking stays in sync, playback survives in-app navigation,
  and the queue skips unavailable files. Hero Play now starts the displayed
  playlist in source order even when the dock is playing a shared track from
  another playlist or the local library.
- Go tests, frontend checks and type checks, and the production build passed
  in a scratch checkout. Browser tests used temporary SQLite data, synthetic
  MP3s and artwork, fake yt-dlp, and a fresh Chrome context. They did not
  contact YouTube or access Brave.

## T012 visual refresh

- Spotify-inspired green accents and outlined controls replace the earlier
  blue and purple palette. Verified the rendered outlines and keyboard focus
  at 1280 px and 320 px in Chrome. The layout and playback logic are unchanged.

## Playlist management

- Source replacement and deletion share the media-operation slot. A source
  change resets the saved playlist in one SQLite transaction without calling
  YouTube or touching audio. Deletion checks the ordered membership and file
  snapshots again on confirmation and commits each successful move separately.
- `tests/feature/playlist_management_test.go` covers validation, duplicate and
  unchanged sources, the operation lock, exclusive/shared/repeated/missing
  tracks, stale previews, unsafe files, and partial failure with retry.
- Go tests, focused race tests, vet, frontend checks and a production build
  passed on macOS ARM64. Chrome with temporary SQLite and Music folders
  verified inline edit errors, replacement, Cancel/Escape and focus return,
  stale confirmation and refreshed preview, and macOS Trash with a synthetic
  MP3. The shared fixture stayed in place. No live YouTube or Brave access.
- On Debian 13 ARM64 in Docker, a non-root XFCE session under Xvfb used
  GIO/GVfs and a redirected XDG Music folder. Cancel moved nothing. With
  Trash unwritable, the UI reported the failure and preserved the MP3 and
  memberships. Retrying after restoring permissions moved only the repeated
  exclusive track once. Shared and unrelated downloads stayed intact.
  Verified the `.trashinfo` path and deletion date, then restored the MP3
  byte-for-byte with `gio trash --restore`.

## Live add → check → sync → play

- Chrome on macOS ARM64 and Chromium on Debian ARM64 (XFCE in Docker) passed
  with fresh SQLite databases, isolated Music folders, and yt-dlp’s public
  [test playlist](https://www.youtube.com/playlist?list=PLt5yu3-wZAlQAaPZ5Z-rJoTdbT-45Q7c0).
  No Brave cookies or mocked downloads. Both produced identical MP3s with
  embedded JPEG artwork. An unchanged recheck kept Sync disabled.
- Re-ran the live flow with the player queue on macOS ARM64 (Chrome) and
  Debian 13 ARM64 (Chromium under Xvfb in Docker). Verified the local cover,
  HTTP byte ranges, shared waveform, keyboard seeking, pause and resume,
  queue edits without autoplay, playback through navigation to Local
  library, automatic advancement, and replay after the last track. The
  unchanged recheck kept Sync disabled and the single MP3 byte-for-byte
  identical on both hosts.

## Player queue

- With isolated SQLite and synthetic MP3s, Chrome on macOS ARM64 and
  Chromium on Debian ARM64 passed at 1280 × 900 and 320 × 600. Verified
  keyboard and pointer controls, duplicate removal, previous/next, skipping
  audio that becomes unavailable, and focus return after closing the queue.
  Chrome touch emulation at 390 × 844 and 320 × 600 also passed seeking and
  swipe scrolling; no physical mobile browser was tested.
- The Go suite, frontend checks, queue tests, and production build passed.

## Sidebar layout

- In Chrome on macOS ARM64 at 1280 × 900 and 320 × 600, verified the sidebar
  and compact layout with long titles and 23 upcoming tracks. The queue
  scrolls independently, Escape restores focus, and the last library row
  remains reachable with the queue open. Resizing and Inertia navigation
  preserve audio playback and queue order. Tested with temporary SQLite and
  synthetic MP3s, without YouTube or Brave access.

## Progressive Web App

- Chrome 159 on macOS ARM64 (headless) and Chromium 156 on Debian ARM64
  (Xvfb in Docker) reported no installability errors. Verified the Musigo
  manifest name, installed icon pixels, maskable safe area, installation,
  standalone launch to **Playlists**, relaunch, and uninstall in temporary
  profiles. Installation used DevTools rather than the address bar. It
  initially opened a tab, so tests selected **Open in window** in `chrome://apps`
  and verified standalone display on both launches.
- Stopped the Go server and relaunched the installed app. Verified the
  startup command at 320 × 600 and keyboard **Retry** after restarting.
  Cache Storage contained only `/offline.html`, including after playback
  and playlist checks.
- With external networking disabled in Docker and external DNS blocked in
  Chrome, verified browsing, playback, keyboard seeking, and queue navigation
  using synthetic MP3s. A fake yt-dlp simulated failure and reconnection;
  **Retry check** succeeded with memberships and both MP3s intact. No live
  YouTube or Brave access.

## Media keys

- Chrome on macOS verified the Media Session action callbacks in an unfocused
  tab and in the installed PWA. Chromium on Debian ARM64 under Xvfb verified
  Play, Pause, Previous, and Next through the Linux desktop MPRIS interface
  in both modes, with networking disabled except for loopback.
- Both browsers verified queue and dock behavior, repeat and shuffle, replay
  after the final track, and the dock fallback without Media Session. These
  tests did not press physical media keys; that check remains open on both
  platforms.

## Known gaps

- Signed-in Brave access remains unverified on macOS and Linux. Linux ARM64
  used checksum-verified release binaries, not `mise install`. Linux x64 and
  Intel macOS remain cross-compile only.
- The playlist hero uses a plain seek slider when the waveform cannot be
  decoded or the track exceeds one hour. The dock always uses a progress
  line. Playback persists across in-app navigation, not page reloads.

## References

- [V1 PRD](PRD.md)
- [Design system](DESIGN.md)
- [Backlog](backlog.md)
- [Laravel Go docs](https://laravel.com/go/docs.md)
