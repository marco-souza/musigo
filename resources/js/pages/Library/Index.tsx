import { Form, Head, Link, usePage } from '@inertiajs/react';
import { useRef, useState } from 'react';
import EmptyState from '@/components/EmptyState';
import StatusLabel from '@/components/StatusLabel';
import TrackRow from '@/components/TrackRow';
import { useMediaPolling } from '@/hooks/useMediaPolling';
import { AddToPlaylistDialog, RemoveDownloadDialog } from '@/pages/Library/TrackDialogs';
import type { Playlist, Track } from '@/types/library';

interface Props {
    mediaBusy: boolean;
    downloadingVideo: string;
    downloadFailures: Record<string, string>;
    tracks: Track[];
    playlistsByTrack: Record<number, Pick<Playlist, 'id' | 'title'>[]>;
    localPlaylists: Pick<Playlist, 'id' | 'title'>[];
}

export default function Index({
    tracks,
    playlistsByTrack,
    localPlaylists,
    mediaBusy,
    downloadingVideo,
    downloadFailures,
}: Props) {
    useMediaPolling('library', mediaBusy);
    const { media_notice } = usePage().flash;
    const notice = typeof media_notice === 'string' ? media_notice : null;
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
            {(mediaBusy || notice) && (
                <div role="status">
                    {downloadingVideo ? (
                        <StatusLabel icon="download">Downloading MP3 for {downloadingVideo}…</StatusLabel>
                    ) : mediaBusy ? (
                        <StatusLabel icon="clock">
                            Another media operation is running. Try again when it finishes.
                        </StatusLabel>
                    ) : (
                        <StatusLabel icon="check" tone="success">
                            {notice}
                        </StatusLabel>
                    )}
                </div>
            )}
            {Object.entries(downloadFailures).map(([id, message]) => (
                <Form
                    key={id}
                    action="/library"
                    method="post"
                    cancelOnUnmount
                    className="flex flex-wrap items-center gap-3"
                >
                    {({ errors, processing }) => (
                        <>
                            <input type="hidden" name="url" value={`https://youtu.be/${id}`} />
                            <div role="alert" className="min-w-0 flex-1 basis-52">
                                <StatusLabel icon="alert" tone="error">
                                    Download failed for {id}: {errors.url || message}
                                </StatusLabel>
                            </div>
                            <button
                                type="submit"
                                disabled={processing || mediaBusy}
                                className="secondary-action min-h-11"
                                aria-label={`Retry download for ${id}`}
                            >
                                Retry
                            </button>
                        </>
                    )}
                </Form>
            ))}
            {tracks.length === 0 ? (
                <EmptyState
                    title="No downloaded tracks yet"
                    action={
                        <Link href="/" className="secondary-action">
                            Browse playlists
                        </Link>
                    }
                >
                    Use Add track to download a YouTube video as an MP3, or check and sync a playlist.
                </EmptyState>
            ) : (
                <ul role="list" className="border-t border-line/30">
                    {playbackTracks.map((track, index) => (
                        <li key={track.id} data-track-id={track.id} tabIndex={-1}>
                            <TrackRow
                                track={track}
                                queue={playbackTracks}
                                index={index}
                                action={playlistLinks(track)}
                                additionalActions={[
                                    ...(track.playable
                                        ? [
                                              {
                                                  label: 'Add to playlist',
                                                  icon: 'playlists' as const,
                                                  opensDialog: true,
                                                  onSelect: () => setSelection({ kind: 'add', track }),
                                              },
                                          ]
                                        : []),
                                    {
                                        label: 'Remove from library',
                                        icon: 'close',
                                        opensDialog: true,
                                        onSelect: () => setSelection({ kind: 'remove', track }),
                                    },
                                ]}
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
