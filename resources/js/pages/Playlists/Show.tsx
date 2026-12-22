import { Form, Head, usePoll } from '@inertiajs/react';
import { useEffect } from 'react';
import PlaylistHero from '../../components/PlaylistHero';
import PlaylistManagement from '../../components/PlaylistManagement';
import PlaylistSyncToolbar, { type PlaylistSync } from '../../components/PlaylistSyncToolbar';
import TrackRow from '../../components/TrackRow';
import type { Playlist, PlaylistMembership } from '../../types/library';

interface Props {
    playlist: Playlist;
    memberships: PlaylistMembership[];
    sync: PlaylistSync;
}

export default function Show({ playlist, memberships, sync }: Props) {
    const source = { id: playlist.id, title: playlist.title };
    const rows = memberships.map(({ track, ...membership }) => ({
        ...membership,
        track: track && { ...track, playlists: [source] },
    }));
    const queue = rows.map(({ track }) => track);
    const { start, stop } = usePoll(1000, { only: ['playlist', 'memberships', 'sync'] }, { autoStart: false });
    useEffect(() => {
        if (sync.media_busy) start();
        else stop();
    }, [sync.media_busy, start, stop]);

    return (
        <div className="grid gap-4 sm:gap-6">
            <Head title={`${playlist.title} · Musigo`} />
            <PlaylistHero
                playlist={playlist}
                queue={queue}
                emptyMessage={noAudioMessage(playlist, sync, memberships.length)}
            />
            <PlaylistSyncToolbar playlist={playlist} sync={sync} />
            <section aria-labelledby="playlist-tracks" className="grid gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 id="playlist-tracks" className="text-base font-semibold">
                        Tracks
                    </h2>
                    <PlaylistManagement key={playlist.id} playlist={playlist} busy={sync.media_busy} />
                </div>
                {memberships.length === 0 ? (
                    <p className="text-muted">
                        {playlist.last_checked_at
                            ? 'No tracks in this playlist.'
                            : 'Tracks appear after the first successful check.'}
                    </p>
                ) : (
                    <ol className="list-decimal border-t border-line/30 pl-6 marker:text-xs marker:text-muted marker:tabular-nums sm:pl-8">
                        {rows.map(({ id, track, source_unavailable }, index) => (
                            <li key={id}>
                                {track ? (
                                    <TrackRow
                                        track={track}
                                        queue={queue}
                                        index={index}
                                        playlistId={playlist.id}
                                        sourceUnavailable={source_unavailable}
                                        downloading={!source_unavailable && sync.current_track_id === track.id}
                                        action={
                                            !source_unavailable &&
                                            !track.downloaded_at &&
                                            track.download_error !== null &&
                                            playlist.last_checked_at ? (
                                                <Form
                                                    action={`/playlists/${playlist.id}/tracks/${track.id}/retries`}
                                                    method="post"
                                                    options={{ preserveScroll: true }}
                                                >
                                                    {({ processing }) => (
                                                        <button
                                                            type="submit"
                                                            aria-label={`Retry download for ${track.title}`}
                                                            aria-disabled={processing || sync.media_busy || undefined}
                                                            aria-description={
                                                                processing
                                                                    ? 'Request in progress.'
                                                                    : sync.media_busy
                                                                      ? 'Wait for the current media operation to finish.'
                                                                      : undefined
                                                            }
                                                            onClick={(event) => {
                                                                if (processing || sync.media_busy)
                                                                    event.preventDefault();
                                                            }}
                                                            className="toolbar-action"
                                                        >
                                                            Retry
                                                        </button>
                                                    )}
                                                </Form>
                                            ) : null
                                        }
                                    />
                                ) : (
                                    <p className="border-b border-line/30 px-1 py-3 text-muted">Track unavailable</p>
                                )}
                            </li>
                        ))}
                    </ol>
                )}
            </section>
        </div>
    );
}

function noAudioMessage(playlist: Playlist, sync: PlaylistSync, trackCount: number) {
    if (sync.checking) return 'Checking for tracks you can sync.';
    if (sync.downloading) return 'Tracks become playable as downloads finish.';
    if (sync.media_busy) return 'No audio is playable yet. Wait for the current media operation to finish.';
    if (playlist.check_error) return 'No tracks are playable locally. Retry the check below.';
    if (!playlist.last_checked_at) return 'Check for updates to find tracks you can sync.';
    if (sync.pending_count > 0) return 'Sync the new tracks below to play them locally.';
    if (sync.missing_local_count > 0) return 'Restore the missing audio files, then reload the playlist to play them.';
    if (sync.failed_count > 0) return 'No audio is available yet. Retry eligible downloads in the track list.';
    if (trackCount > 0)
        return 'None of these tracks are available to play locally. Check for updates to see if that’s changed.';
    return 'This playlist is empty. Check for updates if you’ve added tracks to it.';
}
