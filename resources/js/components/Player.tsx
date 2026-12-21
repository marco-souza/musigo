import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Track } from '../types/library';
import Artwork from './Artwork';
import Icon, { type IconName } from './Icon';
import WaveformSeek, { canDecodeWaveform, useWaveform } from './WaveformSeek';

type Selection = { tracks: Track[]; index: number; url: string; playlistId?: number };

const Playback = createContext<{
    currentTrackId: number | undefined;
    queuePlaylistId: number | undefined;
    playFrom: (tracks: (Track | null | undefined)[], index: number, playlistId?: number) => void;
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
    const attempt = useRef(0);
    const [queue, setQueue] = useState<Selection | null>(null);
    const [playing, setPlaying] = useState(false);
    const [elapsed, setElapsed] = useState(0);
    const [duration, setDuration] = useState(0);
    const [waveformSource, setWaveformSource] = useState<Selection | null>(null);
    const [error, setError] = useState('');
    const current = queue?.tracks[queue.index];
    const currentTrackId = current?.id;
    const waveform = useWaveform(waveformSource === queue ? queue : null);

    const start = useCallback((audio: HTMLAudioElement) => {
        const request = ++attempt.current;
        setError('');
        void audio.play().catch((err: unknown) => {
            if (request !== attempt.current) return;
            setError(
                err instanceof DOMException && err.name === 'NotAllowedError'
                    ? 'Playback was blocked. Press Play to resume.'
                    : 'Could not play this track. Press Play to retry.',
            );
        });
    }, []);

    const select = useCallback(
        (tracks: Track[], index: number, playlistId?: number) => {
            const audio = audioRef.current;
            const track = tracks[index];
            if (!audio || !track) return;
            const url = `/tracks/${track.id}/audio`;
            setQueue({ tracks, index, url, playlistId });
            setWaveformSource(null);
            setElapsed(0);
            setDuration(0);
            setPlaying(false);
            audio.src = url;
            audio.load();
            start(audio);
        },
        [start],
    );

    const playFrom = useCallback(
        (ordered: (Track | null | undefined)[], index: number, playlistId?: number) => {
            if (!ordered[index]?.playable) return;
            const tracks = ordered.filter((track): track is Track => Boolean(track?.playable));
            const startIndex = ordered.slice(0, index).filter((track) => track?.playable).length;
            select(tracks, startIndex, playlistId);
        },
        [select],
    );

    const toggle = useCallback(() => {
        const audio = audioRef.current;
        if (!audio || currentTrackId === undefined) return;
        if (!audio.paused) {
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
    }, [currentTrackId, start]);

    const queuePlaylistId = queue?.playlistId;
    const playback = useMemo(
        () => ({ currentTrackId, queuePlaylistId, playing, playFrom, toggle }),
        [currentTrackId, queuePlaylistId, playing, playFrom, toggle],
    );
    const hasPrevious = queue !== null && queue.index > 0;
    const hasNext = queue !== null && queue.index + 1 < queue.tracks.length;

    function move(step: number) {
        if (queue) select(queue.tracks, queue.index + step, queue.playlistId);
    }

    function seek(seconds: number) {
        const audio = audioRef.current;
        if (!audio || duration <= 0 || audio.error) return;
        audio.currentTime = seconds;
        setElapsed(audio.currentTime);
    }

    function updateDuration(audio: HTMLAudioElement) {
        const length = Number.isFinite(audio.duration) ? audio.duration : 0;
        setDuration(length);
        // Latch one decode per selection; a retry can reset duration without refetching peaks.
        if (canDecodeWaveform(length)) setWaveformSource(queue);
    }

    return (
        <Playback.Provider value={playback}>
            <Timeline.Provider value={{ selected: Boolean(current), elapsed, duration, waveform, onSeek: seek }}>
                {children}
                <section aria-label="Audio player" className="min-w-0 border-t border-line/50 bg-surface">
                    <audio
                        ref={audioRef}
                        preload="metadata"
                        onDurationChange={(event) => updateDuration(event.currentTarget)}
                        onTimeUpdate={(event) => setElapsed(event.currentTarget.currentTime)}
                        onPlay={(event) => setPlaying(!event.currentTarget.paused)}
                        onPause={(event) => setPlaying(!event.currentTarget.paused)}
                        onEnded={(event) => {
                            if (!event.currentTarget.ended) return;
                            setPlaying(false);
                            move(1);
                        }}
                        onError={(event) => {
                            if (event.currentTarget.error) {
                                setDuration(0);
                                setPlaying(false);
                                setError('Could not play this track. Press Play to retry.');
                            }
                        }}
                    />
                    <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,2fr)] sm:gap-x-6 sm:px-8">
                        <div className="flex min-w-0 items-center gap-2" aria-live="polite">
                            <Artwork url={current?.artwork_url ?? null} size="compact" />
                            <p className="truncate font-medium">{current?.title ?? 'Nothing playing'}</p>
                        </div>
                        <div className="flex items-center gap-1" role="group" aria-label="Playback controls">
                            <Control
                                label="Previous track"
                                icon="previous"
                                disabled={!hasPrevious}
                                onClick={() => move(-1)}
                            />
                            <Control
                                label={playing ? 'Pause' : 'Play'}
                                icon={playing ? 'pause' : 'play'}
                                disabled={!current}
                                onClick={toggle}
                                primary
                            />
                            <Control label="Next track" icon="next" disabled={!hasNext} onClick={() => move(1)} />
                        </div>
                        <div className="col-span-2 min-w-0 sm:col-span-1">
                            <PlaybackTimeline variant="dock" />
                        </div>
                        <p role="status" className="col-span-full text-xs text-error">
                            {error}
                        </p>
                    </div>
                </section>
            </Timeline.Provider>
        </Playback.Provider>
    );
}

function Control({
    label,
    icon,
    disabled,
    onClick,
    primary = false,
}: {
    label: string;
    icon: IconName;
    disabled: boolean;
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
