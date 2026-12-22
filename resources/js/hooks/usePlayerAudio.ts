import { useCallback, useEffect, useRef, useState } from 'react';
import { useWaveform } from '@/hooks/useWaveform';
import { canDecodeWaveform } from '@/services/waveform';

const retryMessage = 'Could not play this track. Press Play to retry.';

export function usePlayerAudio(onEnded: () => boolean, onError: () => boolean) {
    const ref = useRef<HTMLAudioElement>(null);
    const attempt = useRef(0);
    const [status, setStatus] = useState<'paused' | 'playing' | 'finished'>('paused');
    const [elapsed, setElapsed] = useState(0);
    const [duration, setDuration] = useState(0);
    const [waveformSource, setWaveformSource] = useState<{ url: string } | null>(null);
    const [error, setError] = useState('');
    const [level, setLevel] = useState({ volume: 100, muted: false });
    const waveform = useWaveform(waveformSource);

    useEffect(() => {
        const audio = ref.current;
        return () => {
            attempt.current++;
            audio?.pause();
        };
    }, []);

    const start = useCallback((audio: HTMLAudioElement) => {
        const request = ++attempt.current;
        setError('');
        void audio.play().catch((err: unknown) => {
            if (request !== attempt.current || audio.error) return;
            setError(
                err instanceof DOMException && err.name === 'NotAllowedError'
                    ? 'Playback was blocked. Press Play to resume.'
                    : retryMessage,
            );
        });
    }, []);

    const play = useCallback(
        (trackId?: number) => {
            const audio = ref.current;
            if (!audio) return;
            if (trackId !== undefined) {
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
            start(audio);
        },
        [start],
    );

    const isPlaying = useCallback(() => {
        const audio = ref.current;
        return Boolean(audio && !audio.paused && !audio.ended);
    }, []);

    const pauseIfPlaying = useCallback(() => {
        const audio = ref.current;
        if (!audio || !isPlaying()) return false;
        attempt.current++;
        audio.pause();
        return true;
    }, [isPlaying]);

    const seek = useCallback((seconds: number) => {
        const audio = ref.current;
        if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0 || audio.error) return;
        audio.currentTime = seconds;
        setElapsed(audio.currentTime);
        if (audio.currentTime < audio.duration) setStatus((value) => (value === 'finished' ? 'paused' : value));
    }, []);

    function updatePlayStatus({ currentTarget: audio }: React.SyntheticEvent<HTMLAudioElement>) {
        const paused = audio.paused;
        // An ended element can emit pause before or after ended.
        setStatus((value) => (paused ? (value === 'finished' ? value : 'paused') : 'playing'));
    }

    function toggleMute() {
        const audio = ref.current;
        if (audio) audio.muted = !audio.muted;
    }

    function changeVolume(volume: number) {
        const audio = ref.current;
        if (!audio) return;
        audio.volume = volume / 100;
        audio.muted = false;
        setLevel({ volume, muted: false });
    }

    return {
        play,
        isPlaying,
        pauseIfPlaying,
        toggleMute,
        changeVolume,
        level,
        status,
        error,
        timeline: { elapsed, duration, waveform, onSeek: seek },
        element: {
            ref,
            onVolumeChange: ({ currentTarget: audio }: React.SyntheticEvent<HTMLAudioElement>) => {
                setLevel({ volume: Math.round(audio.volume * 100), muted: audio.muted });
            },
            onDurationChange: ({ currentTarget: audio }: React.SyntheticEvent<HTMLAudioElement>) => {
                const length = Number.isFinite(audio.duration) ? audio.duration : 0;
                const url = audio.currentSrc;
                setDuration(length);
                // Queue edits and retries don't re-decode the current waveform.
                if (url && canDecodeWaveform(length)) setWaveformSource((source) => source ?? { url });
            },
            onTimeUpdate: ({ currentTarget: audio }: React.SyntheticEvent<HTMLAudioElement>) => {
                setElapsed(audio.currentTime);
            },
            onPlay: updatePlayStatus,
            onPause: updatePlayStatus,
            onEnded: ({ currentTarget: audio }: React.SyntheticEvent<HTMLAudioElement>) => {
                if (audio.ended && !audio.error) setStatus(onEnded() ? 'paused' : 'finished');
            },
            onError: ({ currentTarget: audio }: React.SyntheticEvent<HTMLAudioElement>) => {
                if (!audio.error || onError()) return;
                attempt.current++;
                setDuration(0);
                setStatus('paused');
                setError(retryMessage);
            },
        },
    };
}
