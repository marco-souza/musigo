import { useEffect, useState } from 'react';
import { decodePeaks } from '@/services/waveform';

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
