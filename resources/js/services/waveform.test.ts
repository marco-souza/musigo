import { afterEach, expect, test, vi } from 'vite-plus/test';
import { decodePeaks } from '@/services/waveform';

const audio = { length: 1, numberOfChannels: 1, getChannelData: () => Float32Array.of(-0.5) };
const url = '/tracks/1/audio';

afterEach(() => vi.unstubAllGlobals());

test('requests audio with the caller’s abort signal and builds a path from its peaks', async () => {
    const { signal } = new AbortController();
    const fetch = vi.fn(async () => new Response(new Uint8Array([1])));
    vi.stubGlobal('fetch', fetch);
    vi.stubGlobal(
        'OfflineAudioContext',
        class {
            async decodeAudioData() {
                return audio;
            }
        },
    );

    await expect(decodePeaks(url, signal)).resolves.toMatch(/^M0 0h[\d.]+v36h-[\d.]+z$/);
    expect(fetch).toHaveBeenCalledExactlyOnceWith(url, { signal, mode: 'same-origin' });
});

test('discards a decode that finishes after cancellation', async () => {
    const controller = new AbortController();
    const started = Promise.withResolvers<void>();
    const decoded = Promise.withResolvers<typeof audio>();
    vi.stubGlobal('fetch', async () => new Response(new Uint8Array([1])));
    vi.stubGlobal(
        'OfflineAudioContext',
        class {
            decodeAudioData() {
                started.resolve();
                return decoded.promise;
            }
        },
    );

    const result = decodePeaks(url, controller.signal);
    await started.promise;
    controller.abort();
    decoded.resolve(audio);
    await expect(result).rejects.toMatchObject({ name: 'AbortError' });
});
