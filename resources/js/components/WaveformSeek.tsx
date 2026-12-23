import { useId, type CSSProperties } from 'react';
import { canDecodeWaveform, maxWaveformDuration } from '@/services/waveform';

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
    const columns = wide ? 'grid-cols-[auto_minmax(0,1fr)_auto]' : 'grid-cols-[7ch_minmax(0,1fr)_7ch]';

    return (
        <div className="grid min-w-0 gap-1">
            <div className={`grid items-center gap-2 text-xs text-muted tabular-nums ${columns}`}>
                <span className="text-end">{formatTime(position)}</span>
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
