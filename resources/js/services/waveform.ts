export const maxWaveformDuration = 3600;

export function canDecodeWaveform(duration: number) {
    return duration > 0 && duration <= maxWaveformDuration;
}

export async function decodePeaks(url: string, signal: AbortSignal) {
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
