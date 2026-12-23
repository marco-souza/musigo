# Musigo Context

This glossary defines the shared terms for Musigo's playlists and local
music library.

## Library

**Library**: The user's local collection of downloaded tracks, independent of
their source playlists.

**Track**: An audio item identified by its YouTube video ID. A track can
appear in a playlist before it is downloaded to the Library.

**Cover art**: The thumbnail image associated with a track and shown as its
music-library artwork.

**OS Trash**: The host's recoverable place for removed files. It is not
permanent deletion.

**Remove from library**: The explicit action that moves a track's MP3 to the
OS Trash and removes it from the library and local playlists. YouTube
playlist entries remain as not downloaded. This is the only Musigo action
that moves audio to Trash.

## Search

See the [approved requirements](PRD.md#12-omni-search) and
[implementation checklist](backlog.md#epic-omni-search). Sorting and filters
are separate work.

**Omni search**: One **Search Musigo** field in the header (⌘K on macOS,
Ctrl+K on Linux). It searches the titles of local and YouTube playlists,
Library tracks, and saved playlist entries, including undownloaded tracks.
It never queries YouTube. Search runs 200 ms after the last edit once the
trimmed query contains at least two letters or digits.

**Search context**: The page being browsed, not the track playing or the
open Queue. **Playlists** prioritizes playlists, a playlist detail page
prioritizes that playlist and its members, and **Local library** prioritizes
downloaded tracks.
Context changes priority, never which matches are eligible.

**Search destination**: The page or row opened by a result. A playlist opens
its detail page. A track appears once per video ID. Prefer its first row in
the open playlist, then its Library row, then its first row in the oldest
saved playlist containing it. Selecting a track focuses and highlights the
row without starting playback or changing the queue.

## Runtime

**Host**: The computer running Musigo and owning its local files and browser
profile.

**Local access**: Using Musigo from a browser on the host.

**Homelab deployment**: A future mode where Musigo runs on a home server and is
accessed over the network.

## Playback

**Player**: The in-browser controls for playing tracks from the local library.

**Playback queue**: The current track (when selected) and the ordered tracks
waiting to play. Starting from a playlist track queues subsequent playable
tracks in saved playlist order. YouTube playlists follow source order until
manually reordered; new tracks then append, as in local playlists. Reordering
a playlist does not change the active queue. **Play next** inserts at the
front of **Up next**; **Add to queue** appends to it. Neither action starts
playback.

## Playlists and Sync

**Playlist**: A saved collection of tracks in Musigo. A playlist is either a
local playlist or a YouTube playlist.

**Local playlist**: A named collection of library tracks managed in Musigo,
with no YouTube source.

**YouTube playlist**: A saved Musigo entry linked to one playlist on YouTube.
The saved entry and its source are distinct.

**Playlist source**: The YouTube playlist ID associated with a saved YouTube
playlist. **Edit source** changes that association without removing local
tracks.

**Playlist membership**: The association between a playlist and a track. One
track can belong to multiple playlists while using one local audio file.

**Delete playlist**: An explicit action that removes a saved playlist and
its memberships from Musigo. It does not modify YouTube or remove audio
from the library.

**Check for updates**: A user-triggered comparison between a playlist's current
online contents and the items already recorded locally.

**Sync**: Downloading pending YouTube playlist tracks into the library,
including tracks previously removed from the library. Sync never deletes
local audio or restores local playlist memberships.

**Failed track**: A playlist track whose audio could not be downloaded during
a sync attempt.
