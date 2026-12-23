import { useCallback, useEffect, useRef, useState } from 'react';
import { useWaveform } from '@/hooks/useWaveform';
import { fadeProgress, fadeWindow, prepareBlend, releaseAudio, type Blend } from '@/services/crossfade';
import type { QueueEntry } from '@/services/playbackQueue';
import { canDecodeWaveform } from '@/services/waveform';

const retryMessage = 'Could not play this track. Press Play to retry.';

export function usePlayerAudio(
    onEnded: () => boolean,
    onError: () => boolean,
    onHandoff: (key: number) => boolean,
    getFadeSeconds: () => number,
) {
    const first = useRef<HTMLAudioElement>(null);
    const second = useRef<HTMLAudioElement>(null);
    const active = useRef(first);
    const blend = useRef<Blend | null>(null);
    const frame = useRef<number | null>(null);
    const attempt = useRef(0);
    const [status, setStatus] = useState<'paused' | 'playing' | 'finished'>('paused');
    const [elapsed, setElapsed] = useState(0);
    const [duration, setDuration] = useState(0);
    const [waveformSource, setWaveformSource] = useState<{ url: string } | null>(null);
    const [error, setError] = useState('');
    const [level, setLevel] = useState({ volume: 100, muted: false });
    const master = useRef(level);
    const waveform = useWaveform(waveformSource);

    const applyLevel = useCallback(() => {
        const audio = active.current.current;
        if (!audio) return;
        const incoming = blend.current;
        const progress =
            incoming?.phase === 'fading' ? fadeProgress(incoming.start, audio.duration, audio.currentTime) : 0;
        const { volume, muted } = master.current;
        audio.volume = (volume / 100) * (1 - progress);
        audio.muted = muted;
        if (incoming) {
            incoming.audio.volume = (volume / 100) * progress;
            incoming.audio.muted = muted;
        }
    }, []);

    const clearFrame = useCallback(() => {
        if (frame.current !== null) cancelAnimationFrame(frame.current);
        frame.current = null;
    }, []);

    const cancelBlend = useCallback(() => {
        clearFrame();
        const incoming = blend.current;
        blend.current = null;
        if (incoming) releaseAudio(incoming.audio);
        applyLevel();
    }, [applyLevel, clearFrame]);

    const cue = useCallback(
        (entry?: QueueEntry) => {
            if (entry?.key === blend.current?.key) return;
            cancelBlend();
            const standby = (active.current === first ? second : first).current;
            if (entry && standby) {
                blend.current = prepareBlend(standby, entry.key, entry.track.id);
                applyLevel();
            }
        },
        [applyLevel, cancelBlend],
    );

    const failBlend = useCallback(
        (incoming: Blend) => {
            if (blend.current !== incoming || incoming.phase === 'failed') return;
            incoming.phase = 'failed';
            clearFrame();
            releaseAudio(incoming.audio);
            applyLevel();
        },
        [applyLevel, clearFrame],
    );

    const adopt = useCallback(() => {
        const audio = active.current.current;
        const incoming = blend.current;
        if (!audio || !incoming) return;
        ++attempt.current;
        clearFrame();
        blend.current = null;
        active.current = active.current === first ? second : first;
        releaseAudio(audio);
        applyLevel();
        const next = incoming.audio;
        setError('');
        setStatus(next.paused ? 'paused' : 'playing');
        setElapsed(next.currentTime);
        setDuration(next.duration);
        setWaveformSource(canDecodeWaveform(next.duration) ? { url: next.currentSrc } : null);
    }, [applyLevel, clearFrame]);

    useEffect(() => {
        const sources = [first.current, second.current];
        return () => {
            attempt.current++;
            clearFrame();
            blend.current = null;
            for (const audio of sources) if (audio) releaseAudio(audio);
        };
    }, [clearFrame]);

    const start = useCallback(
        (audio: HTMLAudioElement) => {
            const request = ++attempt.current;
            setError('');
            void audio.play().catch((err: unknown) => {
                if (request !== attempt.current || audio.error) return;
                const incoming = blend.current;
                if (incoming && incoming.phase !== 'ready') failBlend(incoming);
                setError(
                    err instanceof DOMException && err.name === 'NotAllowedError'
                        ? 'Playback was blocked. Press Play to resume.'
                        : retryMessage,
                );
                setStatus('paused');
            });
            return request;
        },
        [failBlend],
    );

    const play = useCallback(
        (trackId?: number) => {
            const audio = active.current.current;
            if (!audio) return;
            if (trackId !== undefined) {
                cancelBlend();
                setWaveformSource(null);
                setStatus('paused');
                audio.src = `/tracks/${trackId}/audio`;
            }
            if (trackId !== undefined || audio.error) {
                setElapsed(0);
                setDuration(0);
                audio.load();
            }
            // Resume an ended element without reloading its waveform or source.
            const request = start(audio);
            const incoming = blend.current;
            if (incoming?.phase === 'fading') {
                const resume = incoming.request;
                void incoming.audio.play().catch(() => {
                    if (request === attempt.current && resume === incoming.request) failBlend(incoming);
                });
            }
        },
        [cancelBlend, failBlend, start],
    );

    const isPlaying = useCallback(() => {
        const audio = active.current.current;
        return Boolean(audio && !audio.paused && !audio.ended);
    }, []);

    const pauseIfPlaying = useCallback(() => {
        const audio = active.current.current;
        if (!audio || !isPlaying()) return false;
        attempt.current++;
        audio.pause();
        const incoming = blend.current;
        if (incoming?.phase === 'starting') {
            incoming.request++;
            incoming.phase = 'ready';
        }
        incoming?.audio.pause();
        clearFrame();
        return true;
    }, [clearFrame, isPlaying]);

    const seek = useCallback(
        (seconds: number) => {
            const audio = active.current.current;
            if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0 || audio.error) return;
            const incoming = blend.current;
            if (incoming && (incoming.phase === 'starting' || incoming.phase === 'fading')) {
                // Keep the selected target buffered but invalidate its old play request.
                incoming.request++;
                incoming.audio.pause();
                incoming.audio.currentTime = 0;
                incoming.phase = 'ready';
                clearFrame();
                applyLevel();
            }
            audio.currentTime = seconds;
            setElapsed(audio.currentTime);
            if (audio.currentTime < audio.duration) setStatus((value) => (value === 'finished' ? 'paused' : value));
        },
        [applyLevel, clearFrame],
    );

    function handoff(incoming: Blend) {
        return (
            incoming.phase === 'fading' &&
            !incoming.audio.paused &&
            !incoming.audio.ended &&
            !incoming.audio.error &&
            onHandoff(incoming.key)
        );
    }

    function updateBlend() {
        const audio = active.current.current;
        const incoming = blend.current;
        if (!audio || !incoming || audio.paused || audio.seeking || audio.ended || audio.error) return;
        if (incoming.phase === 'fading') {
            applyLevel();
        } else if (incoming.phase === 'ready' && incoming.audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
            const window = fadeWindow(audio.duration, incoming.audio.duration, getFadeSeconds());
            const remaining = audio.duration - audio.currentTime;
            if (!window || remaining > window + 0.35) return;
            if (remaining <= window) {
                const minimum = Math.min(0.25, window / 2);
                if (remaining < minimum) return;
                incoming.phase = 'starting';
                const request = ++incoming.request;
                void incoming.audio.play().then(
                    () => {
                        if (blend.current !== incoming || request !== incoming.request || incoming.phase !== 'starting')
                            return;
                        if (audio.paused || incoming.audio.ended || audio.duration - audio.currentTime < minimum) {
                            failBlend(incoming);
                            return;
                        }
                        incoming.phase = 'fading';
                        incoming.start = audio.currentTime;
                        updateBlend();
                    },
                    () => {
                        if (request === incoming.request) failBlend(incoming);
                    },
                );
                return;
            }
        } else return;
        // Playback position drives the fade; media timeupdate also runs when animation frames are throttled.
        if (frame.current === null) {
            frame.current = requestAnimationFrame(() => {
                frame.current = null;
                updateBlend();
            });
        }
    }

    function changeVolume(volume: number) {
        master.current = { volume, muted: false };
        setLevel(master.current);
        applyLevel();
    }

    function toggleMute() {
        master.current = { ...master.current, muted: !master.current.muted };
        setLevel(master.current);
        applyLevel();
    }

    const element = {
        onDurationChange: ({ currentTarget: audio }: React.SyntheticEvent<HTMLAudioElement>) => {
            if (audio !== active.current.current) return;
            const length = Number.isFinite(audio.duration) ? audio.duration : 0;
            const url = audio.currentSrc;
            setDuration(length);
            // Queue edits and retries don't re-decode the current waveform.
            if (url && canDecodeWaveform(length)) setWaveformSource((source) => source ?? { url });
        },
        onTimeUpdate: ({ currentTarget: audio }: React.SyntheticEvent<HTMLAudioElement>) => {
            if (audio !== active.current.current) return;
            setElapsed(audio.currentTime);
            updateBlend();
        },
        onCanPlay: updateBlend,
        onPlay: ({ currentTarget: audio }: React.SyntheticEvent<HTMLAudioElement>) => {
            if (audio === active.current.current && !audio.paused) setStatus('playing');
        },
        onPause: ({ currentTarget: audio }: React.SyntheticEvent<HTMLAudioElement>) => {
            if (audio === active.current.current && audio.paused) {
                setStatus((value) => (value === 'finished' ? value : 'paused'));
            }
        },
        onEnded: ({ currentTarget: audio }: React.SyntheticEvent<HTMLAudioElement>) => {
            if (audio !== active.current.current || !audio.ended || audio.error) return;
            const incoming = blend.current;
            if (incoming && handoff(incoming)) return;
            cancelBlend();
            setStatus(onEnded() ? 'paused' : 'finished');
        },
        onError: ({ currentTarget: audio }: React.SyntheticEvent<HTMLAudioElement>) => {
            if (!audio.error) return;
            if (audio !== active.current.current) {
                if (blend.current?.audio === audio) failBlend(blend.current);
                return;
            }
            cancelBlend();
            if (onError()) return;
            attempt.current++;
            setDuration(0);
            setStatus('paused');
            setError(retryMessage);
        },
        onWaiting: ({ currentTarget: audio }: React.SyntheticEvent<HTMLAudioElement>) => {
            const incoming = blend.current;
            if (
                incoming?.audio === audio &&
                incoming.phase === 'fading' &&
                !audio.paused &&
                audio.readyState < HTMLMediaElement.HAVE_FUTURE_DATA
            )
                failBlend(incoming);
        },
    };

    return {
        play,
        isPlaying,
        pauseIfPlaying,
        cue,
        adopt,
        toggleMute,
        changeVolume,
        level,
        status,
        error,
        timeline: { elapsed, duration, waveform, onSeek: seek },
        elements: [
            { ...element, ref: first },
            { ...element, ref: second },
        ],
    };
}
