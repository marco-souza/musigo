import { Link } from '@inertiajs/react';
import { memo, useCallback, useRef } from 'react';
import Artwork from '@/components/Artwork';
import Icon from '@/components/Icon';
import { useQueueReorder } from '@/hooks/useQueueReorder';
import type { QueueEntry } from '@/services/playbackQueue';
import type { Playlist, Track } from '@/types/library';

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
    const { scroller, startDrag, cancelDrag, dragged, move } = useQueueReorder(upcoming, open, onMove);
    const closeButton = useRef<HTMLButtonElement>(null);
    const focusClose = useCallback((button: HTMLButtonElement | null) => {
        closeButton.current = button;
        button?.focus();
    }, []);

    return (
        <section
            id={id}
            hidden={!open}
            aria-labelledby={`${id}-title`}
            className="col-start-1 row-start-3 flex max-h-[clamp(8rem,100dvh-28rem,min(35dvh,24rem))] min-h-0 min-w-0 flex-col border-t border-line/50 lg:row-start-2 lg:max-h-none"
            onKeyDown={(event) => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    if (!cancelDrag()) onClose();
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
                        ref={scroller}
                        className="grid grid-cols-1 gap-3 overflow-y-auto overscroll-contain scroll-py-2 px-4 pt-1 pb-3 sm:px-8 lg:px-4"
                    >
                        <div className="grid grid-cols-1 gap-1">
                            <h3 className="text-xs font-semibold text-muted">Now playing</h3>
                            {current ? (
                                <div className="flex items-center gap-2 rounded-lg bg-raised p-2">
                                    <Artwork url={current.artwork_url} size="compact" />
                                    <div className="min-w-0">
                                        <p title={current.title} className="line-clamp-2 font-medium wrap-anywhere">
                                            {current.title}
                                        </p>
                                        <p className="text-xs text-muted">{status}</p>
                                    </div>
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
                                <ol className="divide-y divide-line/30">
                                    {upcoming.map(({ key, track }, index) => (
                                        <li
                                            key={key}
                                            data-index={index}
                                            className="queue-entry flex items-center gap-2 py-1 select-none"
                                            onPointerDown={(event) => startDrag(event, index)}
                                            onDragStart={(event) => event.preventDefault()}
                                        >
                                            <button
                                                type="button"
                                                aria-label={`Play ${track.title} now`}
                                                aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
                                                aria-description="Drag or use Alt plus Up or Down to reorder."
                                                className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left hover:bg-raised"
                                                onKeyDown={(event) => {
                                                    if (!event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key))
                                                        return;
                                                    event.preventDefault();
                                                    move(
                                                        index,
                                                        index + (event.key === 'ArrowUp' ? -1 : 1),
                                                        event.currentTarget,
                                                    );
                                                }}
                                                onClick={(event) => {
                                                    if (event.detail && dragged.current) return;
                                                    closeButton.current?.focus();
                                                    onPlay(key);
                                                }}
                                            >
                                                <Icon name="play" />
                                                <Artwork url={track.artwork_url} size="compact" />
                                                <span title={track.title} className="truncate font-medium">
                                                    {track.title}
                                                </span>
                                            </button>
                                            <button
                                                type="button"
                                                aria-label={`Remove ${track.title} from queue`}
                                                title="Remove from queue"
                                                data-queue-remove
                                                className="playback-action shrink-0"
                                                onClick={(event) => {
                                                    const row = event.currentTarget.parentElement;
                                                    const next = row?.nextElementSibling ?? row?.previousElementSibling;
                                                    (
                                                        next?.querySelector<HTMLButtonElement>('[data-queue-remove]') ??
                                                        closeButton.current
                                                    )?.focus();
                                                    onRemove(key);
                                                }}
                                            >
                                                <Icon name="close" />
                                            </button>
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
});
