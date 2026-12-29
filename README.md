# Musigo

Musigo is a local web app for building and playing a music library from YouTube
playlists you're authorized to download. Add a playlist, check for updates,
sync new tracks as MP3s, and play them in your browser. V1 supports macOS and
Linux. It is single-user and intended for loopback access only.

## Local setup

From the project root, with Git and mise 2026.11.1 or newer installed:

```sh
mise trust
mise install
cp .env.example .env
mise exec -- npm ci
mise exec -- npm run build
mise exec -- go run . key:generate
mise exec -- go run . migrate
```

Don't overwrite an existing `.env` or regenerate its key.

Start Musigo with `mise exec -- go run .` from the project root, then open
[Musigo on localhost](http://127.0.0.1:8000). Musigo has no login and only
listens on loopback. A non-loopback `SERVER_HOST` falls back to `127.0.0.1`;
`serve --host` rejects non-loopback addresses. SQLite lives in
`storage/database.sqlite`. No separate database, queue worker, or Vite server
is needed with built assets.

## Install Musigo as an app

1. Start the server as above and open [Musigo](http://127.0.0.1:8000) in
   Chrome on macOS or Chromium on Linux. Select the install icon in the
   address bar, then **Install**. If Musigo opens in a tab, go to
   `chrome://apps`, right-click **Musigo**, and select **Open in window**.
2. Open **Musigo** from your applications menu or launcher. **Playlists**
   opens in a standalone window. Use the same host and port you installed
   from. Launching the app **does not start the Go server**. If it isn't
   running, run `mise exec -- go run .` from the project root and select
   **Retry**.
3. To remove the app, go to `chrome://apps`, right-click **Musigo**, and
   choose **Uninstall**.
   Uninstalling the browser app doesn't remove your SQLite database or MP3s.

With the server running, local browsing and all player controls work without
internet in a browser tab or the installed app. Reconnect to check or sync
playlists. The service worker caches only the server recovery page, not your
library or audio.

## Media tools

`mise install` downloads [yt-dlp 2026.12.12][yt-dlp-release] from its official
GitHub release and FFmpeg and ffprobe 8.1.2 from the third-party
[Shaka build `n8.1.2-2`][shaka-release]. Shaka builds both programs from FFmpeg
source, with the LAME MP3 encoder included. Mise checks the SHA-256 pinned for
all assets in `mise.toml`. No Homebrew, separate Python install, or system
FFmpeg is needed.

| Host                | yt-dlp asset           | FFmpeg asset         | ffprobe asset         |
| ------------------- | ---------------------- | -------------------- | --------------------- |
| macOS 26+ ARM64     | `yt-dlp_macos`         | `ffmpeg-osx-arm64`   | `ffprobe-osx-arm64`   |
| macOS 15+ Intel x64 | `yt-dlp_macos`         | `ffmpeg-osx-x64`     | `ffprobe-osx-x64`     |
| Linux x64 (glibc)   | `yt-dlp_linux`         | `ffmpeg-linux-x64`   | `ffprobe-linux-x64`   |
| Linux ARM64 (glibc) | `yt-dlp_linux_aarch64` | `ffmpeg-linux-arm64` | `ffprobe-linux-arm64` |

The yt-dlp Linux assets require glibc 2.17 or newer; use glibc 2.28 or newer for
Node LTS. Alpine/musl and 32-bit hosts are outside this matrix. Installation
needs network access to GitHub (including release assets). The ARM64 binaries
ran on macOS and Linux (Debian in Docker). The other rows were checked against
release metadata but not run.

After installation, check that all three paths are in mise's installs directory
with the versions above, not system paths. These commands don't download media:

```sh
mise which yt-dlp
mise which ffmpeg
mise which ffprobe
mise exec -- yt-dlp --ignore-config --version
mise exec -- ffmpeg -version
mise exec -- ffprobe -version
```

Start Musigo through `mise exec` so yt-dlp finds the pinned `ffmpeg` and
`ffprobe` first on `PATH`. Don't set `--ffmpeg-location`: mise installs the two
binaries in separate directories. For YouTube extraction, yt-dlp bundles its
[EJS scripts][yt-dlp-ejs] and needs a supported JavaScript runtime. Use the
project's Node LTS (Node 22+) with `--no-js-runtimes --js-runtimes node`.

MP3s go in `Musigo` under the host's Music folder: `~/Music` on macOS,
and `XDG_MUSIC_DIR` (falling back to `~/Music`) on Linux. The system Music
folder can be redirected, but playback and downloads require its `Musigo`
child to be a real directory, not a link.
The app needs write access there and under `storage/` for cached covers.
If YouTube requires sign-in, set
`MUSIGO_BRAVE_COOKIES=true` in `.env` and restart Musigo. yt-dlp reads cookies
directly from the host's Brave profile; Musigo does not export or store them.
The signed-in path has not been verified end to end.

## Use Musigo

1. In **Playlists**, open **Add playlist → Add YouTube playlist** and paste a
   YouTube playlist URL. Saving closes the dialog and adds the card to
   **Playlists** without checking YouTube.
2. Open the playlist and select **Check for updates** in the topbar. Select **Sync** when
   there are new tracks, or **Retry** next to a failed track. Checks and
   downloads run one at a time in the app process while you browse. If the
   app stops mid-sync, start it again and use **Sync** or **Retry**.
3. Play a downloaded track from the playlist or **Local library**. Starting
   playback from either view replaces the queue. Removing a track from its
   source playlist does not remove the local copy. If a downloaded file goes
   missing, the playlist reports it separately and sync does not fetch it
   again. Restore the original MP3 to resume playback.

For a single track, open **Local library → Add track**, paste a YouTube
watch or `youtu.be` link, and select **Download MP3**. Even if the link
includes a playlist, Musigo downloads only the video’s audio. You can browse
while it downloads. Return to **Local library** to play it or **Retry** a
failure. After a server restart, submit the link again if needed.

Use **Search Musigo** (⌘K on macOS, Ctrl+K on Linux) to find saved playlists
and tracks, even before download. Type at least two letters or digits. The
current page’s matches come first. Use ↑/↓ and Enter or tap a result to open
its playlist or highlight its track without changing playback. Escape returns
to the previous control. Search works offline with the local server running.

The **full-width bottom bar** is always visible. It says **Nothing playing**
until you select or queue a track, then keeps the track visible even when
paused or finished. Use **Play/Pause**, **Previous**, and **Next** in the bar.
Click the progress line or focus it and use the arrow keys to seek. The
playlist hero still offers a larger waveform. Press **Play** to start an
idle queue or replay the last track.

- **Media keys:** Start playback in Musigo first. Use your keyboard’s
  **Play/Pause**, **Previous**, and **Next** keys when your browser and OS
  route them to Musigo. This can work in a background tab or the installed
  app, including offline while the local server is running. If another app
  has the keys or your setup doesn’t support them, use the dock. System
  volume and mute are unchanged.
- **Queue:** Open it with the **Queue** button at the left end of the bar or
  by clicking an area of the bar outside its controls. It appears below the
  sidebar navigation on desktop and above the bar on narrow screens. Select
  the playlist name in the Queue header to open it without interrupting
  playback. Use a track's **Track actions** menu to **Play next** or **Add to
  queue** without starting or interrupting audio.
  In **Up next**, select a track to play it. Its three-dot menu offers
  **Add to playlists** and **Remove from queue** for that occurrence.
  Drag a card (hold first on touch) or focus it and press **Alt+↑/↓**.
  Drop outside the list or press Escape to cancel a drag. Reordering never
  changes the saved playlist. Close with **×** or Escape to return focus
  to **Queue**. On desktop, use the hamburger beside the Musigo logo to
  collapse navigation to icons. Opening Queue temporarily expands the sidebar.
  Drag its right edge or focus the divider and press ←/→ to resize. Musigo
  remembers your width in this browser. Double-click the divider or press
  Enter to reset. Hover or focus a queue row to scroll a long title.
- **Volume and modes:** The **Volume** slider turns gray while muted. Drag
  it or use the arrow keys to unmute at the new level. The mute button
  preserves the previous level. **Shuffle** reorders only upcoming tracks;
  turning it off restores their remaining order, keeping your edits.
  **Repeat** cycles **Off → All → One**: stop at the last track, wrap to the
  first, or replay the current track. You can still skip manually in **One**.
- **Auto DJ:** Click the turntable to blend automatic track changes. Right-click
  it or focus it and press Shift+F10 to set the duration (1–30 whole seconds,
  default 6). Type a number or use − and +. Press Enter or click outside to
  save in this browser. Escape cancels. Changes apply to the next fade. **Previous** still
  returns to the outgoing track, and manual skips stay immediate.
- **Full screen:** Show **Now playing** with a large local cover or a music-note
  placeholder, playlist links, and duration. Select a playlist name near the
  cover to open that playlist without interrupting playback. In-app
  navigation exits full screen. The gradient moves unless you prefer reduced
  motion. If the browser denies full
  screen, Musigo expands the view inside the window. The bar and Queue remain
  usable. Select **Exit full screen** to return to your browsing position
  without restarting playback.

## Manage playlists

**Playlists** has separate rows for local and YouTube playlists. Choose
**Add playlist → Create local playlist**. After saving, open the new card
and choose **Add tracks** to search and select playable tracks from the Library.
Selections persist as you search and append in selection order, without
duplicates.

Choose **Add to playlists** from a playable track’s three-dot menu in the
Library, either playlist type, or Up next. In Queue’s Now playing, Search,
or Add tracks, use the bookmark button. In Search, **Alt+Enter** opens the
picker for the highlighted track; **Enter** still navigates. Select as many local playlists as you like.
Each save takes effect immediately. **+ New playlist → Create and add**
starts a playlist with that track. Close or Escape keeps your saves. To undo
a save, use **Remove** in that playlist. This keeps the download.

Drag a track in a local or YouTube playlist (hold first on touch), or focus
its row and press **Alt+↑/↓**. Escape cancels a drag. Musigo saves the order
for the next time you play the playlist, without changing the current queue
or YouTube. After the first move, checks keep the remaining tracks in your
order and append new tracks in YouTube order. Replacing the source resets
this preference.

- **Edit source** on a YouTube playlist replaces the link and resets the
  track list, title, artwork, and check status. Check the new source when
  ready. Local downloads stay in your library.
- **Delete playlist** removes the playlist from Musigo only. All downloads
  stay in the library, and nothing changes on YouTube.
- In a Library track's three-dot menu, **Remove from library** is the only
  action that moves the MP3 to OS Trash. Confirm the track and affected
  local playlists. If the file or its memberships change, review the track
  again before confirming. The track stays listed in each YouTube playlist
  as **Not downloaded**. Sync from a checked, eligible playlist to get the
  audio back without re-adding it to local playlists.

Musigo uses `/usr/bin/trash` on macOS and `gio trash` (GLib) on Linux. If Trash
is unavailable, Musigo reports the failure instead of permanently deleting
files.

### Export to rekordbox

Open a local or YouTube playlist and choose **Export to rekordbox** next to
**Tracks**. Review the count and any skipped tracks, then download the M3U8.
In rekordbox, choose **File → Import → Import Playlist** and select that file.
Export works during Sync and offline with the local server running.

The file references existing MP3s by absolute path in saved playlist order,
including repeats. It does not copy the audio; rekordbox needs access to the
same paths. On macOS, rekordbox 7.3.0 imported scratch M3U8 playlists with
saved order, repeats, and Unicode paths. It reads embedded MP3 titles, not
M3U8 title hints. New downloads embed titles and available artist and genre
metadata. Older untagged MP3s may show hex filenames. After updating a file’s
tags, right-click the track in rekordbox and select **Reload Tag**.

Musigo skips paths containing `#`, which did not import reliably, and paths
that cannot be written on one UTF-8 line. Linux can generate the M3U8; this
is not native rekordbox support on Linux.

Verified export in Chrome on macOS and in Linux ARM64 HTTP tests. Rekordbox
7.3.0 imported a four-track Musigo export and picked up backfilled titles
with **Reload Tag**. Playback after import was not verified.

[yt-dlp-release]: https://github.com/yt-dlp/yt-dlp/releases/tag/2026.12.12
[shaka-release]: https://github.com/shaka-project/static-ffmpeg-binaries/releases/tag/n8.1.2-2
[yt-dlp-ejs]: https://github.com/yt-dlp/yt-dlp/wiki/EJS

## Checks

```sh
mise fmt --check
mise exec -- go test ./...
mise exec -- npm run check
mise exec -- npm run types:check
mise exec -- npm test
mise run build
```

Contributors can install pre-commit hooks with `mise exec -- lefthook install`.

## Verification

The live YouTube add-to-play flow passed without cookies in Chrome on macOS
ARM64 and Chromium on Linux ARM64 (XFCE in Docker). Linux Trash and restore
also passed. Signed-in Brave checks remain open. See [Handoff](HANDOFF.md)
for details.

## Project docs

- [V1 PRD](PRD.md) — requirements and acceptance criteria.
- [Design system](DESIGN.md) — palette, components, and interaction states.
- [Backlog](backlog.md) — checklist organized by epic.
- [Handoff](HANDOFF.md) — implementation starting point.
- [Context](CONTEXT.md) — shared vocabulary.
- [Async work](docs/async-work.md) — Laravel Go background tasks, queues, scheduling, and export during sync.
- [Contributor instructions](AGENTS.md) — project rules.
