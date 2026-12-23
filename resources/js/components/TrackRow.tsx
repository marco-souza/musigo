import { useCallback, useRef, type ReactNode } from 'react';
import Artwork from '@/components/Artwork';
import Icon from '@/components/Icon';
import StatusLabel from '@/components/StatusLabel';
import TrackActions, { type TrackAction } from '@/components/TrackActions';
import { usePlayback } from '@/hooks/usePlayback';
import type { Track } from '@/types/library';

export default function TrackRow({
    track,
    queue,
    index,
    playlistId,
    sourceUnavailable = false,
    downloading = false,
    compactAction = false,
    action,
    additionalActions = [],
    onSave,
}: {
    track: Track;
    queue: (Track | null | undefined)[];
    index: number;
    playlistId?: number;
    sourceUnavailable?: boolean;
    downloading?: boolean;
    compactAction?: boolean;
    action?: ReactNode;
    additionalActions?: TrackAction[];
    onSave: (track: Track) => void;
}) {
    const { currentTrackId, playFrom, addToQueue } = usePlayback();
    const playableActions: TrackAction[] = track.playable
        ? [
              { label: 'Play next', icon: 'next', onSelect: () => addToQueue(track, 'next') },
              { label: 'Add to queue', icon: 'plus', onSelect: () => addToQueue(track, 'end') },
              { label: 'Add to playlists', icon: 'bookmark', opensDialog: true, onSelect: () => onSave(track) },
          ]
        : [];
    const actions = [...playableActions, ...additionalActions];
    const hasMenu = actions.length > 0;
    const current = currentTrackId === track.id;
    const columns = compactAction
        ? 'sm:grid-cols-[auto_minmax(0,1fr)_4rem]'
        : 'sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,34%)]';
    const playButton = useRef<HTMLButtonElement>(null);
    const actionRef = useCallback((action: HTMLDivElement | null) => {
        if (!action) return;
        return () => {
            if (!action.contains(document.activeElement)) return;
            // A successful retry replaces the focused Retry action with Play.
            queueMicrotask(() => {
                if (document.activeElement === document.body) playButton.current?.focus();
            });
        };
    }, []);
    return (
        <div
            aria-current={current || undefined}
            className={`grid items-center gap-2 border-b border-line/30 px-1 py-2 sm:gap-3 ${hasMenu ? 'grid-cols-[auto_minmax(0,1fr)_auto]' : 'grid-cols-[auto_minmax(0,1fr)]'} ${columns} ${current ? 'bg-action/5' : ''}`}
        >
            <div className="grid grid-cols-[2.5rem_auto] items-center gap-1">
                {track.playable && (
                    <button
                        ref={playButton}
                        type="button"
                        aria-label={`Play ${track.title}`}
                        data-active={current || undefined}
                        onClick={() => playFrom(queue, index, playlistId)}
                        className="playback-action"
                    >
                        <Icon name="play" />
                    </button>
                )}
                <div className="col-start-2">
                    <Artwork url={track.artwork_url} />
                </div>
            </div>
            <div className="grid min-w-0 gap-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,40%)] sm:items-center sm:gap-3">
                <div className="grid min-w-0 justify-items-start">
                    <p className="text-base font-medium wrap-anywhere">{track.title}</p>
                    {current && <StatusLabel tone="playback">Current track</StatusLabel>}
                </div>
                <div className="grid min-w-0 justify-items-start gap-1">
                    {downloading ? (
                        <StatusLabel icon="download">Downloading…</StatusLabel>
                    ) : track.downloaded_at ? (
                        track.playable ? (
                            <StatusLabel icon="check" tone="success">
                                Downloaded
                            </StatusLabel>
                        ) : (
                            <StatusLabel icon="alert">Local audio unavailable</StatusLabel>
                        )
                    ) : track.download_error !== null ? (
                        <StatusLabel icon="alert" tone="error">
                            Download failed: {track.download_error}
                        </StatusLabel>
                    ) : (
                        <StatusLabel>Not downloaded</StatusLabel>
                    )}
                    {sourceUnavailable && <StatusLabel icon="alert">Unavailable on YouTube</StatusLabel>}
                </div>
            </div>
            {(action || hasMenu) && (
                <div className="contents sm:flex sm:min-w-0 sm:flex-wrap sm:items-center sm:justify-end sm:gap-2">
                    {action && (
                        <div ref={actionRef} className="col-start-2 -col-end-1 min-w-0">
                            {action}
                        </div>
                    )}
                    {hasMenu && (
                        <TrackActions title={track.title} actions={actions} className="col-start-3 row-start-1" />
                    )}
                </div>
            )}
        </div>
    );
}
