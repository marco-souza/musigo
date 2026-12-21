import { createContext, useCallback, useContext, useId, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Track } from '../types/library';
import Artwork from './Artwork';
import Icon, { type IconName } from './Icon';
import { enqueue, queueFrom, removeUpcoming, type Queue } from './playbackQueue';
import PlayerQueue from './PlayerQueue';
import WaveformSeek, { canDecodeWaveform, useWaveform } from './WaveformSeek';

const Playback = createContext<{
    currentTrackId: number | undefined;
    currentPlaylistId: number | undefined;
    playFrom: (tracks: (Track | null | undefined)[], index: number, playlistId?: number) => void;
    addToQueue: (track: Track, position: 'next' | 'end') => void;
    playing: boolean;
    toggle: () => void;
} | null>(null);

// Only the timelines subscribe to the audio clock; track rows use Playback.
const Timeline = createContext<{
    selected: boolean;
    elapsed: number;
    duration: number;
    waveform: string | null | undefined;
    onSeek: (seconds: number) => void;
} | null>(null);

export function PlaybackTimeline({ variant }: { variant: 'playlist' | 'dock' }) {
    const timeline = useContext(Timeline);
    if (!timeline) throw new Error('Timeline requires the library layout.');
    return <WaveformSeek variant={variant} {...timeline} />;
}

export function usePlayback() {
    const playback = useContext(Playback);
    if (!playback) throw new Error('Playback requires the library layout.');
    return playback;
}

export default function Player({ children }: { children: ReactNode }) {
    const audioRef = useRef<HTMLAudioElement>(null);
    const queueButton = useRef<HTMLButtonElement>(null);
    const queueId = useId();
    const sequence = useRef(0);
    const attempt = useRef(0);
    const [queue, setQueue] = useState<Queue>({ entries: [], index: -1 });
    // Media events and click handlers act on the latest queue, before React paints it.
    const queueRef = useRef(queue);
    const [open, setOpen] = useState(false);
    const [notice, setNotice] = useState({ count: 0, message: '' });
    const [playing, setPlaying] = useState(false);
    const [finished, setFinished] = useState(false);
    const [elapsed, setElapsed] = useState(0);
    const [duration, setDuration] = useState(0);
    const [waveformSource, setWaveformSource] = useState<{ url: string } | null>(null);
    const [error, setError] = useState('');
    const current = queue.index < 0 ? undefined : queue.entries[queue.index];
    const currentTrackId = current?.track.id;
    const currentPlaylistId = current?.playlistId;
    const upcoming = useMemo(() => queue.entries.slice(queue.index + 1), [queue]);
    const dockTrack = (current ?? upcoming[0])?.track;
    const waveform = useWaveform(waveformSource);

    const commit = useCallback((next: Queue) => {
        queueRef.current = next;
        setQueue(next);
    }, []);

    const announce = useCallback((message: string) => {
        setNotice(({ count }) => ({ count: count + 1, message }));
    }, []);

    const start = useCallback((audio: HTMLAudioElement) => {
        const request = ++attempt.current;
        setError('');
        void audio.play().catch((err: unknown) => {
            if (request !== attempt.current || audio.error) return;
            setError(
                err instanceof DOMException && err.name === 'NotAllowedError'
                    ? 'Playback was blocked. Press Play to resume.'
                    : 'Could not play this track. Press Play to retry.',
            );
        });
    }, []);

    const select = useCallback(
        (next: Queue, index: number) => {
            const audio = audioRef.current;
            const entry = next.entries[index];
            if (!audio || !entry) return;
            commit({ ...next, index });
            setWaveformSource(null);
            setElapsed(0);
            setDuration(0);
            setPlaying(false);
            setFinished(false);
            audio.src = `/tracks/${entry.track.id}/audio`;
            audio.load();
            start(audio);
        },
        [commit, start],
    );

    const playFrom = useCallback(
        (ordered: (Track | null | undefined)[], index: number, playlistId?: number) => {
            const source = queueFrom(ordered, index, (track) => ({ key: ++sequence.current, track, playlistId }));
            if (source) select(source, source.index);
        },
        [select],
    );

    const addToQueue = useCallback(
        (track: Track, position: 'next' | 'end') => {
            if (!track.playable) return;
            commit(enqueue(queueRef.current, { key: ++sequence.current, track }, position));
            announce(position === 'next' ? `${track.title} will play next.` : `Added ${track.title} to the queue.`);
        },
        [announce, commit],
    );

    const toggle = useCallback(() => {
        const audio = audioRef.current;
        const latest = queueRef.current;
        if (!audio) return;
        if (latest.index < 0) {
            select(latest, 0);
            return;
        }
        if (!audio.paused && !audio.ended) {
            attempt.current++;
            audio.pause();
            return;
        }
        if (audio.error) {
            setElapsed(0);
            setDuration(0);
            audio.load();
        }
        start(audio);
    }, [select, start]);

    const playback = useMemo(
        () => ({ currentTrackId, currentPlaylistId, playing, playFrom, addToQueue, toggle }),
        [currentTrackId, currentPlaylistId, playing, playFrom, addToQueue, toggle],
    );

    const closeQueue = useCallback(() => {
        setOpen(false);
        queueButton.current?.focus();
    }, []);

    const playQueued = useCallback(
        (key: number) => {
            const latest = queueRef.current;
            const index = latest.entries.findIndex((entry) => entry.key === key);
            if (index > latest.index) select(latest, index);
        },
        [select],
    );

    const removeQueued = useCallback(
        (key: number) => {
            const latest = queueRef.current;
            const next = removeUpcoming(latest, key);
            if (latest === next) return;
            if (next.entries.length === 0) {
                setOpen(false);
                document.querySelector('main')?.focus();
            }
            commit(next);
        },
        [commit],
    );

    function move(step: number) {
        const latest = queueRef.current;
        select(latest, latest.index + step);
    }

    function seek(seconds: number) {
        const audio = audioRef.current;
        if (!audio || duration <= 0 || audio.error) return;
        audio.currentTime = seconds;
        setElapsed(audio.currentTime);
        if (audio.currentTime < duration) setFinished(false);
    }

    return (
        <Playback.Provider value={playback}>
            <Timeline.Provider value={{ selected: Boolean(current), elapsed, duration, waveform, onSeek: seek }}>
                {children}
                <audio
                    ref={audioRef}
                    hidden
                    preload="metadata"
                    onDurationChange={({ currentTarget: audio }) => {
                        const length = Number.isFinite(audio.duration) ? audio.duration : 0;
                        const url = audio.currentSrc;
                        setDuration(length);
                        // Queue edits and retries don't re-decode the current waveform.
                        if (url && canDecodeWaveform(length)) setWaveformSource((source) => source ?? { url });
                    }}
                    onTimeUpdate={({ currentTarget: audio }) => setElapsed(audio.currentTime)}
                    onPlay={({ currentTarget: audio }) => {
                        setPlaying(!audio.paused);
                        if (!audio.paused) setFinished(false);
                    }}
                    onPause={({ currentTarget: audio }) => setPlaying(!audio.paused)}
                    onEnded={({ currentTarget: audio }) => {
                        if (!audio.ended) return;
                        setPlaying(false);
                        const latest = queueRef.current;
                        if (latest.index + 1 < latest.entries.length) move(1);
                        else setFinished(true);
                    }}
                    onError={({ currentTarget: audio }) => {
                        if (!audio.error) return;
                        const latest = queueRef.current;
                        const failed = latest.entries[latest.index];
                        if (failed && latest.index + 1 < latest.entries.length) {
                            announce(`Skipped ${failed.track.title}: could not play this track.`);
                            select({ ...latest, entries: latest.entries.toSpliced(latest.index, 1) }, latest.index);
                        } else {
                            setDuration(0);
                            setPlaying(false);
                            setError('Could not play this track. Press Play to retry.');
                        }
                    }}
                />
                <div role="status" className="sr-only">
                    <span key={notice.count}>{notice.message}</span>
                </div>
                {queue.entries.length > 0 && (
                    <section
                        aria-label="Audio player"
                        className="row-start-3 flex min-w-0 flex-col-reverse bg-surface lg:col-start-1 lg:row-start-2 lg:max-h-full lg:self-end"
                        onKeyDown={(event) => {
                            if (open && event.key === 'Escape') {
                                event.preventDefault();
                                closeQueue();
                            }
                        }}
                    >
                        <div
                            className="shrink-0 cursor-pointer border-t border-line/50"
                            onClick={(event) => {
                                if (!(event.target instanceof Element) || event.target.closest('button, input')) return;
                                if (open) closeQueue();
                                else setOpen(true);
                            }}
                        >
                            <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 px-4 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,2fr)] sm:gap-x-6 sm:px-8 lg:grid-cols-1 lg:gap-y-2 lg:px-4 lg:pt-3">
                                <div className="flex min-w-0 items-center gap-2" aria-live="polite">
                                    <Artwork url={dockTrack?.artwork_url ?? null} size="compact" />
                                    <div className="min-w-0">
                                        {(!current || (finished && !error)) && (
                                            <p className="text-xs text-muted">{current ? 'Finished' : 'Queued'}</p>
                                        )}
                                        <p title={dockTrack?.title} className="truncate font-medium">
                                            {dockTrack?.title}
                                        </p>
                                    </div>
                                </div>
                                <div
                                    className="flex items-center gap-1 lg:justify-between"
                                    role="group"
                                    aria-label="Playback controls"
                                >
                                    <Control
                                        label="Previous track"
                                        icon="previous"
                                        disabled={queue.index <= 0}
                                        onClick={() => move(-1)}
                                    />
                                    <Control
                                        label={playing ? 'Pause' : 'Play'}
                                        icon={playing ? 'pause' : 'play'}
                                        onClick={toggle}
                                        primary
                                    />
                                    <Control
                                        label="Next track"
                                        icon="next"
                                        disabled={!current || upcoming.length === 0}
                                        onClick={() => move(1)}
                                    />
                                    <button
                                        ref={queueButton}
                                        type="button"
                                        aria-label="Queue"
                                        aria-description={`${upcoming.length} up next`}
                                        aria-expanded={open}
                                        aria-controls={queueId}
                                        title="Queue"
                                        data-active={open || undefined}
                                        onClick={() => (open ? closeQueue() : setOpen(true))}
                                        className="playback-action relative"
                                    >
                                        <Icon name="queue" className="size-5" />
                                        {upcoming.length > 0 && (
                                            <span className="absolute -end-1 -top-1 rounded-full border border-line bg-surface px-1 text-[0.625rem] leading-4 tabular-nums">
                                                {upcoming.length > 99 ? '99+' : upcoming.length}
                                            </span>
                                        )}
                                    </button>
                                </div>
                                <div className="col-span-2 min-w-0 sm:col-span-1">
                                    <PlaybackTimeline variant="dock" />
                                </div>
                                <p role="status" className="col-span-full text-xs text-error">
                                    {error}
                                </p>
                            </div>
                        </div>
                        <PlayerQueue
                            id={queueId}
                            open={open}
                            current={current?.track}
                            status={
                                playing ? 'Playing' : error ? 'Playback unavailable' : finished ? 'Finished' : 'Paused'
                            }
                            upcoming={upcoming}
                            onClose={closeQueue}
                            onPlay={playQueued}
                            onRemove={removeQueued}
                        />
                    </section>
                )}
            </Timeline.Provider>
        </Playback.Provider>
    );
}

function Control({
    label,
    icon,
    disabled = false,
    onClick,
    primary = false,
}: {
    label: string;
    icon: IconName;
    disabled?: boolean;
    onClick: () => void;
    primary?: boolean;
}) {
    return (
        <button
            type="button"
            aria-label={label}
            aria-disabled={disabled || undefined}
            data-prominent={primary || undefined}
            tabIndex={disabled ? -1 : undefined}
            onClick={disabled ? undefined : onClick}
            className="playback-action aria-disabled:opacity-40"
        >
            <Icon name={icon} className="size-5" />
        </button>
    );
}
