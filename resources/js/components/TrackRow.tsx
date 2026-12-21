import { useCallback, useRef, type ReactNode } from 'react';
import type { Track } from '../types/library';
import Artwork from './Artwork';
import Icon from './Icon';
import { usePlayback } from './Player';
import StatusLabel from './StatusLabel';

export default function TrackRow({
    track,
    queue,
    index,
    playlistId,
    sourceUnavailable = false,
    downloading = false,
    action,
}: {
    track: Track;
    queue: (Track | null | undefined)[];
    index: number;
    playlistId?: number;
    sourceUnavailable?: boolean;
    downloading?: boolean;
    action?: ReactNode;
}) {
    const { currentTrackId, playFrom } = usePlayback();
    const current = currentTrackId === track.id;
    const columns =
        playlistId === undefined
            ? 'sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,25%)]'
            : 'sm:grid-cols-[auto_minmax(0,1fr)_4rem]';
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
            className={`grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 border-b border-line/30 px-1 py-2 sm:gap-3 ${columns} ${current ? 'bg-action/5' : ''}`}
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
                    ) : !sourceUnavailable ? (
                        <StatusLabel>Not downloaded</StatusLabel>
                    ) : null}
                    {sourceUnavailable && <StatusLabel icon="alert">Unavailable on YouTube</StatusLabel>}
                </div>
            </div>
            {action && (
                <div ref={actionRef} className="col-start-2 min-w-0 justify-self-start sm:col-auto sm:justify-self-end">
                    {action}
                </div>
            )}
        </div>
    );
}
