import { useEffect, useId, useState, type CSSProperties } from 'react';

const maxWaveformDuration = 3600;

export function canDecodeWaveform(duration: number) {
    return duration > 0 && duration <= maxWaveformDuration;
}

// Each source object is one selection, even when the user reselects the same track.
export function useWaveform(source: { url: string } | null) {
    const [waveform, setWaveform] = useState<{ source: { url: string }; path: string | null }>();
    useEffect(() => {
        if (!source) return;
        const controller = new AbortController();
        const { signal } = controller;
        void decodePeaks(source.url, signal).then(
            (path) => {
                if (!signal.aborted) setWaveform({ source, path });
            },
            () => {
                if (!signal.aborted) setWaveform({ source, path: null });
            },
        );
        return () => controller.abort();
    }, [source]);
    return waveform && waveform.source === source ? waveform.path : undefined;
}

export default function WaveformSeek({
    variant,
    waveform,
    selected,
    elapsed,
    duration,
    onSeek,
}: {
    variant: 'playlist' | 'dock';
    waveform: string | null | undefined;
    selected: boolean;
    elapsed: number;
    duration: number;
    onSeek: (seconds: number) => void;
}) {
    const id = useId();
    const wide = variant === 'playlist';
    const path = wide && canDecodeWaveform(duration) ? waveform : undefined;
    const unavailable = wide && (path === null || duration > maxWaveformDuration);
    const position = Math.min(elapsed, duration);
    const percentage = duration > 0 ? (position / duration) * 100 : 0;
    const seekClass = wide ? (path ? 'waveform-seek' : '') : 'progress-seek';

    return (
        <div className="grid min-w-0 gap-1">
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 text-xs text-muted tabular-nums">
                <span>{formatTime(position)}</span>
                <div className={`relative grid items-center ${wide ? 'h-20' : 'h-6'}`}>
                    {path && (
                        <svg
                            aria-hidden="true"
                            viewBox="0 0 96 36"
                            preserveAspectRatio="none"
                            className="pointer-events-none absolute inset-x-1.5 h-18 w-[calc(100%-0.75rem)] forced-colors:hidden"
                        >
                            <path d={path} className="fill-line" />
                            <path
                                d={path}
                                className="fill-action"
                                style={{ clipPath: `inset(0 ${100 - percentage}% 0 0)` }}
                            />
                        </svg>
                    )}
                    <input
                        id={id}
                        name={`${variant}-seek`}
                        type="range"
                        aria-label={wide ? 'Seek current track in playlist' : 'Seek playback in player dock'}
                        aria-valuetext={duration > 0 ? `${formatTime(position)} of ${formatTime(duration)}` : undefined}
                        aria-describedby={unavailable ? `${id}-status` : undefined}
                        aria-disabled={duration <= 0 || undefined}
                        disabled={!selected || (!wide && duration <= 0)}
                        min={0}
                        max={duration || 1}
                        step="any"
                        value={position}
                        onChange={(event) => onSeek(event.currentTarget.valueAsNumber)}
                        className={`relative h-full w-full rounded accent-action enabled:cursor-pointer aria-disabled:opacity-50 ${seekClass}`}
                        style={wide ? undefined : ({ '--seek-progress': `${percentage}%` } as CSSProperties)}
                    />
                </div>
                <span>{duration > 0 ? formatTime(duration) : '—:—'}</span>
            </div>
            {unavailable && (
                <p id={`${id}-status`} className="text-xs text-muted">
                    Waveform unavailable. Use the seek slider.
                </p>
            )}
        </div>
    );
}

export function formatTime(seconds: number) {
    const total = Math.floor(seconds);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

async function decodePeaks(url: string, signal: AbortSignal) {
    const response = await fetch(url, { signal, mode: 'same-origin' });
    if (!response.ok) throw new Error('Waveform audio unavailable.');
    const data = await response.arrayBuffer();
    signal.throwIfAborted();
    const offline = new OfflineAudioContext(1, 1, 22050);
    const buffer = await offline.decodeAudioData(data);
    signal.throwIfAborted();

    const peaks = Array<number>(Math.min(96, buffer.length)).fill(0);
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        const samples = buffer.getChannelData(channel);
        for (let i = 0; i < peaks.length; i++) {
            const start = Math.floor((i * samples.length) / peaks.length);
            const end = Math.floor(((i + 1) * samples.length) / peaks.length);
            // ponytail: sample dense buckets rather than scanning every PCM frame on the UI thread.
            const stride = Math.max(1, Math.floor((end - start) / 1024));
            for (let j = start; j < end; j += stride) peaks[i] = Math.max(peaks[i], Math.abs(samples[j]));
        }
    }
    const width = 96 / peaks.length;
    const maxPeak = Math.max(...peaks);
    const scale = maxPeak > 0 ? 36 / maxPeak : 0;
    return peaks
        .map((peak, i) => {
            const height = Math.max(1, peak * scale);
            return `M${i * width} ${(36 - height) / 2}h${0.68 * width}v${height}h${-0.68 * width}z`;
        })
        .join('');
}
