import { Head, Link } from '@inertiajs/react';
import { useRef, useState } from 'react';
import EmptyState from '@/components/EmptyState';
import TrackRow from '@/components/TrackRow';
import { AddToPlaylistDialog, RemoveDownloadDialog } from '@/pages/Library/TrackDialogs';
import type { Playlist, Track } from '@/types/library';

interface Props {
    tracks: Track[];
    playlistsByTrack: Record<number, Pick<Playlist, 'id' | 'title'>[]>;
    localPlaylists: Pick<Playlist, 'id' | 'title'>[];
}

export default function Index({ tracks, playlistsByTrack, localPlaylists }: Props) {
    const heading = useRef<HTMLHeadingElement>(null);
    const [selection, setSelection] = useState<{ kind: 'add' | 'remove'; track: Track }>();
    const dialog = useRef<HTMLDialogElement>(null);
    const [selected, setSelected] = useState<Track>();
    const playbackTracks = tracks.map((track) => ({ ...track, playlists: playlistsByTrack[track.id] }));

    function playlistLinks(track: Track) {
        const playlists = playlistsByTrack[track.id];
        if (!playlists?.length) return <span className="text-xs text-muted">No playlist</span>;
        if (playlists.length === 1) {
            return (
                <Link
                    href={`/playlists/${playlists[0].id}`}
                    className="rounded wrap-anywhere text-action hover:underline"
                >
                    {playlists[0].title}
                </Link>
            );
        }
        return (
            <button
                type="button"
                aria-haspopup="dialog"
                aria-label={`${playlists.length} playlists for ${track.title}`}
                className="toolbar-action"
                onClick={() => {
                    setSelected(track);
                    dialog.current?.showModal();
                }}
            >
                {playlists.length} playlists
            </button>
        );
    }

    return (
        <div className="grid gap-6">
            <Head title="Local library · Musigo" />
            <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold">
                Local library
            </h1>
            {tracks.length === 0 ? (
                <EmptyState
                    title="No downloaded tracks yet"
                    action={
                        <Link href="/" className="secondary-action">
                            Browse playlists
                        </Link>
                    }
                >
                    Check and sync a playlist to make its tracks available here.
                </EmptyState>
            ) : (
                <ul role="list" className="border-t border-line/30">
                    {playbackTracks.map((track, index) => (
                        <li key={track.id}>
                            <TrackRow
                                track={track}
                                queue={playbackTracks}
                                index={index}
                                action={
                                    <div className="grid justify-items-start gap-2 sm:justify-items-end">
                                        {playlistLinks(track)}
                                        <div className="flex flex-wrap gap-2 sm:justify-end">
                                            {track.playable && (
                                                <button
                                                    type="button"
                                                    aria-haspopup="dialog"
                                                    aria-label={`Add ${track.title} to a local playlist`}
                                                    className="toolbar-action"
                                                    onClick={() => setSelection({ kind: 'add', track })}
                                                >
                                                    Add to playlist
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                aria-haspopup="dialog"
                                                aria-label={`Remove ${track.title} from library`}
                                                className="toolbar-action"
                                                onClick={() => setSelection({ kind: 'remove', track })}
                                            >
                                                Remove
                                            </button>
                                        </div>
                                    </div>
                                }
                            />
                        </li>
                    ))}
                </ul>
            )}
            {selection?.kind === 'add' && (
                <AddToPlaylistDialog
                    key={selection.track.id}
                    track={selection.track}
                    playlists={localPlaylists}
                    onClose={() => setSelection(undefined)}
                />
            )}
            {selection?.kind === 'remove' && (
                <RemoveDownloadDialog
                    key={selection.track.id}
                    track={selection.track}
                    onClose={() => setSelection(undefined)}
                    onRemoved={() => {
                        setSelection(undefined);
                        heading.current?.focus({ preventScroll: true });
                    }}
                />
            )}
            <dialog
                ref={dialog}
                aria-labelledby="track-playlists"
                className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-lg border border-line bg-surface p-4 text-ink backdrop:bg-black/70 sm:p-6"
            >
                <div className="mb-4 flex items-start justify-between gap-3">
                    <h2 id="track-playlists" className="text-base font-semibold wrap-anywhere">
                        Playlists for {selected?.title}
                    </h2>
                    <button type="button" className="secondary-action" onClick={() => dialog.current?.close()}>
                        Close
                    </button>
                </div>
                <ul className="divide-y divide-line/30">
                    {selected &&
                        playlistsByTrack[selected.id]?.map((playlist) => (
                            <li key={playlist.id}>
                                <Link
                                    href={`/playlists/${playlist.id}`}
                                    className="block rounded py-3 wrap-anywhere text-action hover:underline"
                                >
                                    {playlist.title}
                                </Link>
                            </li>
                        ))}
                </ul>
            </dialog>
        </div>
    );
}
