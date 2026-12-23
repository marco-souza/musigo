import { Link } from '@inertiajs/react';
import { memo, useCallback, useRef } from 'react';
import Artwork from '@/components/Artwork';
import Icon from '@/components/Icon';
import { SaveTrackButton } from '@/components/PlaylistPicker';
import TrackActions from '@/components/TrackActions';
import { usePlaylistPicker } from '@/hooks/usePlaylistPicker';
import { useReorder } from '@/hooks/useReorder';
import type { QueueEntry } from '@/services/playbackQueue';
import type { Playlist, Track } from '@/types/library';

function playlistTitle(track: Track) {
    return track.playlists?.[0]?.title ?? 'Local library';
}

function QueueTrack({ track }: { track: Track }) {
    return (
        <>
            <Artwork url={track.artwork_url} size="compact" />
            <span className="min-w-0 flex-1 @container">
                <span className="queue-title block truncate font-medium">
                    <span>{track.title}</span>
                </span>
                <span className="block truncate text-xs text-muted">{playlistTitle(track)}</span>
            </span>
        </>
    );
}

export default memo(function PlayerQueue({
    id,
    open,
    current,
    playlist,
    status,
    upcoming,
    onClose,
    onNavigate,
    onPlay,
    onMove,
    onRemove,
}: {
    id: string;
    open: boolean;
    current: Track | undefined;
    playlist: Pick<Playlist, 'id' | 'title'> | undefined;
    status: string;
    upcoming: QueueEntry[];
    onClose: () => void;
    onNavigate: () => void;
    onPlay: (key: number) => void;
    onMove: (key: number, to: number) => void;
    onRemove: (key: number) => void;
}) {
    const reorder = useReorder(upcoming, open, (from, to) => onMove(upcoming[from].key, to));
    const closeButton = useRef<HTMLButtonElement>(null);
    const { open: save, picker } = usePlaylistPicker(closeButton);
    const focusClose = useCallback((button: HTMLButtonElement | null) => {
        closeButton.current = button;
        button?.focus();
    }, []);

    function remove(index: number) {
        const row = reorder.list.current?.children[index];
        const next = row?.nextElementSibling ?? row?.previousElementSibling;
        (next?.querySelector<HTMLButtonElement>('[popovertarget]') ?? closeButton.current)?.focus();
        onRemove(upcoming[index].key);
    }

    return (
        <section
            id={id}
            hidden={!open}
            aria-labelledby={`${id}-title`}
            className="col-start-1 row-start-4 flex max-h-[clamp(8rem,100dvh-28rem,min(35dvh,24rem))] min-h-0 min-w-0 flex-col border-t border-line/50 lg:row-start-3 lg:max-h-none"
            onKeyDown={(event) => {
                if (event.key === 'Escape') {
                    if (event.currentTarget.querySelector(':popover-open')) {
                        event.stopPropagation();
                        return;
                    }
                    event.preventDefault();
                    onClose();
                }
            }}
        >
            {open && (
                <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-col">
                    <div className="flex shrink-0 items-center justify-between gap-2 px-4 pt-3 pb-2 sm:px-8 lg:px-4">
                        <div className="min-w-0">
                            <h2 id={`${id}-title`} className="text-base font-semibold">
                                Play queue
                            </h2>
                            {playlist && (
                                <Link
                                    href={`/playlists/${playlist.id}`}
                                    onStart={onNavigate}
                                    title={playlist.title}
                                    className="block truncate rounded text-xs text-action underline underline-offset-2"
                                >
                                    {playlist.title}
                                </Link>
                            )}
                        </div>
                        <button
                            ref={focusClose}
                            type="button"
                            aria-label="Close queue"
                            className="playback-action shrink-0"
                            onClick={onClose}
                        >
                            <Icon name="close" />
                        </button>
                    </div>
                    <div
                        data-reorder-scroll
                        className="grid grid-cols-1 gap-3 overflow-y-auto overscroll-contain scroll-py-2 px-4 pt-1 pb-3 sm:px-8 lg:px-4"
                    >
                        <div className="grid grid-cols-1 gap-1">
                            <div className="flex items-center justify-between gap-2 text-xs text-muted">
                                <h3 className="font-semibold">Now playing</h3>
                                {current && <span>{status}</span>}
                            </div>
                            {current ? (
                                <div className="queue-track flex items-center gap-2 rounded-lg bg-raised p-2">
                                    <QueueTrack key={current.id} track={current} />
                                    {current.playable && <SaveTrackButton track={current} open={save} />}
                                </div>
                            ) : (
                                <p className="text-muted">Nothing playing. Press Play to start the queue.</p>
                            )}
                        </div>
                        <div className="grid grid-cols-1 gap-1">
                            <h3 className="text-xs font-semibold text-muted">Up next ({upcoming.length})</h3>
                            {upcoming.length === 0 ? (
                                <p className="text-muted">No tracks up next.</p>
                            ) : (
                                <ol ref={reorder.list} className="divide-y divide-line/30">
                                    {upcoming.map(({ key, track }, index) => (
                                        <li
                                            key={key}
                                            {...reorder.rowProps(index)}
                                            className="flex items-center py-1 select-none"
                                        >
                                            <button
                                                type="button"
                                                aria-label={`Play ${track.title} now`}
                                                data-reorder-focus
                                                {...reorder.controls(index, playlistTitle(track))}
                                                className="queue-track flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left hover:bg-raised lg:px-0"
                                                onClick={() => {
                                                    closeButton.current?.focus();
                                                    onPlay(key);
                                                }}
                                            >
                                                <QueueTrack track={track} />
                                            </button>
                                            <TrackActions
                                                title={track.title}
                                                className="size-11 shrink-0 border-0"
                                                actions={[
                                                    {
                                                        label: 'Add to playlists',
                                                        icon: 'bookmark',
                                                        opensDialog: true,
                                                        onSelect: () => save(track),
                                                    },
                                                    {
                                                        label: 'Remove from queue',
                                                        icon: 'close',
                                                        onSelect: () => remove(index),
                                                    },
                                                ]}
                                            />
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </div>
                    </div>
                </div>
            )}
            {picker}
        </section>
    );
});
