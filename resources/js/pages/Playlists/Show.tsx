import { Form, Head, useForm } from '@inertiajs/react';
import { useState } from 'react';
import PlaylistExport from '@/components/PlaylistExport';
import PlaylistHero from '@/components/PlaylistHero';
import PlaylistManagement from '@/components/PlaylistManagement';
import PlaylistSyncStatus, { type PlaylistSync } from '@/components/PlaylistSyncStatus';
import TrackRow from '@/components/TrackRow';
import { useMediaPolling } from '@/hooks/useMediaPolling';
import { usePlaylistPicker } from '@/hooks/usePlaylistPicker';
import { useReorder } from '@/hooks/useReorder';
import type { Playlist, PlaylistMembership } from '@/types/library';

interface Props {
    playlist: Playlist;
    memberships: PlaylistMembership[];
    sync?: PlaylistSync;
}

export default function Show({ playlist, memberships, sync }: Props) {
    const source = { id: playlist.id, title: playlist.title };
    const rows = memberships.map(({ track, ...membership }) => ({
        ...membership,
        track: track && { ...track, playlists: [source] },
    }));
    const queue = rows.map(({ track }) => track);
    useMediaPolling(playlist.id, sync?.media_busy ?? false);
    const { open, picker } = usePlaylistPicker();
    const order = useForm();
    const [notice, setNotice] = useState('');
    const reorder = useReorder(memberships, !order.processing && !sync?.media_busy, (from, to) => {
        const { id, track, position } = memberships[from];
        if (!track) return;
        order.transform(() => ({
            membership_id: id,
            track_id: track.id,
            from: position,
            to: memberships[to].position,
        }));
        order.patch(`/playlists/${playlist.id}/order`, {
            preserveScroll: true,
            onSuccess: () => setNotice(`Moved ${track.title} to position ${to + 1} of ${memberships.length}.`),
        });
    });

    return (
        <div className="grid gap-4 sm:gap-6">
            <Head title={`${playlist.title} · Musigo`} />
            <PlaylistHero
                playlist={playlist}
                queue={queue}
                emptyMessage={
                    sync
                        ? noAudioMessage(playlist, sync, memberships.length)
                        : 'Use Add tracks to choose playable tracks from the Library.'
                }
            />
            {sync && <PlaylistSyncStatus playlist={playlist} sync={sync} />}
            <section aria-labelledby="playlist-tracks" className="grid gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 id="playlist-tracks" className="text-base font-semibold">
                        Tracks
                    </h2>
                    <div key={playlist.id} className="flex flex-wrap items-center gap-2">
                        <PlaylistExport playlist={playlist} memberships={memberships} />
                        <PlaylistManagement playlist={playlist} busy={sync?.media_busy ?? false} />
                    </div>
                </div>
                <p role="status" className="sr-only">
                    {order.processing ? 'Saving track order…' : order.wasSuccessful && notice}
                </p>
                {order.hasErrors && (
                    <p className="text-error" role="alert">
                        {Object.values(order.errors).join(' ')}
                    </p>
                )}
                {memberships.length === 0 ? (
                    <p className="text-muted">
                        {!sync || playlist.last_checked_at
                            ? 'No tracks in this playlist.'
                            : 'Tracks appear after the first successful check.'}
                    </p>
                ) : (
                    <ol
                        ref={reorder.list}
                        className="list-decimal border-t border-line/30 pl-6 marker:text-xs marker:text-muted marker:tabular-nums sm:pl-8"
                    >
                        {rows.map(({ id, track, source_unavailable }, index) => (
                            <li
                                key={id}
                                data-track-id={track?.id}
                                tabIndex={reorder.movable ? 0 : -1}
                                {...reorder.rowProps(index)}
                                {...reorder.controls(index)}
                            >
                                {track ? (
                                    <TrackRow
                                        track={track}
                                        onSave={open}
                                        queue={queue}
                                        index={index}
                                        playlistId={playlist.id}
                                        sourceUnavailable={source_unavailable}
                                        downloading={!source_unavailable && sync?.current_track_id === track.id}
                                        compactAction={Boolean(sync)}
                                        action={
                                            !sync ? (
                                                <Form
                                                    action={`/playlists/${playlist.id}/tracks/${track.id}`}
                                                    method="delete"
                                                    options={{ preserveScroll: true }}
                                                >
                                                    {({ errors, processing }) => (
                                                        <>
                                                            <button
                                                                type="submit"
                                                                disabled={processing}
                                                                aria-label={`Remove ${track.title} from playlist`}
                                                                className="toolbar-action disabled:opacity-60"
                                                            >
                                                                Remove
                                                            </button>
                                                            {errors.membership && (
                                                                <p role="alert" className="text-error">
                                                                    {errors.membership}
                                                                </p>
                                                            )}
                                                        </>
                                                    )}
                                                </Form>
                                            ) : !source_unavailable &&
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
            {picker}
        </div>
    );
}

function noAudioMessage(playlist: Playlist, sync: PlaylistSync, trackCount: number) {
    if (sync.checking) return 'Checking for tracks you can sync.';
    if (sync.downloading) return 'Tracks become playable as downloads finish.';
    if (sync.media_busy) return 'No audio is playable yet. Wait for the current media operation to finish.';
    if (playlist.check_error) return 'No tracks are playable locally. Use Retry check in the topbar.';
    if (!playlist.last_checked_at) return 'Check for updates to find tracks you can sync.';
    if (sync.pending_count > 0) return 'Use Sync in the topbar to play the new tracks locally.';
    if (sync.missing_local_count > 0) return 'Restore the missing audio files, then reload the playlist to play them.';
    if (sync.failed_count > 0) return 'No audio is available yet. Retry eligible downloads in the track list.';
    if (trackCount > 0)
        return 'None of these tracks are available to play locally. Check for updates to see if that’s changed.';
    return 'This playlist is empty. Check for updates if you’ve added tracks to it.';
}
