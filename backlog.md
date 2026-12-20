# Musigo Backlog

## Project Setup

- [x] Approve the V1 PRD.
- [x] Scaffold Laravel Go with SQLite.
- [x] Pin Go and Node with mise.
- [x] Set up Git.
- [x] Set up Lefthook.
- [x] Run starter tests with SQLite.
- [x] Define the library and player design tokens and UI states before UI work.

## Add Playlist

- [ ] Build the playlist-first library home and **Add playlist** form.
- [ ] Validate and deduplicate YouTube playlist URLs without fetching on add.
- [ ] Show playlist tracks in source order and link to the local library.

## Check Updates + Sync New Tracks

- [ ] Pin yt-dlp and FFmpeg with mise.
- [ ] Add **Check for updates** and enable **Sync** only for new tracks.
- [ ] Update playlist membership and order without deleting local audio.
- [ ] Download MP3s with thumbnail cover art and reuse files by video ID.
- [ ] Show progress and failures; retry individual tracks.
- [ ] Verify tool installation, Brave profile access, and library paths on
  macOS, Windows, and Linux.

## Player

- [ ] Serve local MP3s with seek support.
- [ ] Build the persistent player and keyboard-accessible waveform seek control.
- [ ] Queue playable playlist tracks in source order.
- [ ] Validate the full add → check → sync → play flow on each target OS.

## Editor

TBD.

## Stem Separation

TBD.
