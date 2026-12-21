# Musigo Context

This glossary defines the shared terms for Musigo's V1 playlist and local
music library.

## Library

**Library**: The user's local collection of downloaded tracks, independent of
their source playlists.

**Track**: An audio item identified by its source video and represented in the
local library.

**Cover art**: The thumbnail image associated with a track and shown as its
music-library artwork.

**OS Trash**: The host's recoverable place for removed files, called the
Recycle Bin on Windows. It is not permanent deletion.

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
tracks in source order. **Play next** inserts at the front of **Up next**;
**Add to queue** appends to it. Neither action starts playback.

## Playlists and Sync

**Playlist**: A saved Musigo entry linked to one YouTube playlist. The entry
and its YouTube source are distinct.

**Playlist source**: The YouTube playlist ID associated with a saved playlist.
An **Edit source** action changes that association without removing local
tracks.

**Playlist membership**: The association between a playlist and a track. One
track can belong to multiple playlists while using one local audio file.

**Exclusive download**: A local MP3 whose track belongs to the selected saved
playlist and no other saved playlist. A track without any playlist membership
is not exclusive to any playlist.

**Shared download**: A local MP3 whose track belongs to more than one saved
playlist.

**Delete playlist**: An explicit local action that removes a saved playlist
and sends its exclusive downloads to the OS Trash. It does not modify
YouTube, shared downloads, or tracks outside that playlist.

**Check for updates**: A user-triggered comparison between a playlist's current
online contents and the items already recorded locally.

**Sync**: Downloading newly found playlist tracks into the local library. Sync
never deletes local audio because a track was removed from its source playlist.

**Failed track**: A playlist track whose audio could not be downloaded during
a sync attempt.
