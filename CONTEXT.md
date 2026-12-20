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

## Runtime

**Host**: The computer running Musigo and owning its local files and browser
profile.

**Local access**: Using Musigo from a browser on the host.

**Homelab deployment**: A future mode where Musigo runs on a home server and is
accessed over the network.

## Playback

**Player**: The in-browser controls for playing tracks from the local library.

**Playback queue**: The ordered tracks waiting to play. Starting from a
playlist track queues subsequent playable tracks in source order.

## Playlists and Sync

**Playlist**: A YouTube collection imported into Musigo as a source of tracks.

**Playlist membership**: The association between a playlist and a track. One
track can belong to multiple playlists while using one local audio file.

**Check for updates**: A user-triggered comparison between a playlist's current
online contents and the items already recorded locally.

**Sync**: Downloading newly found playlist tracks into the local library. Sync
never deletes local audio because a track was removed from its source playlist.

**Failed track**: A playlist track whose audio could not be downloaded during
a sync attempt.
