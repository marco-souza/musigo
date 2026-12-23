import { afterEach, expect, test, vi } from 'vite-plus/test';
import { fadeProgress, fadeWindow, prepareBlend, savedFadeSeconds } from '@/services/crossfade';

afterEach(() => vi.unstubAllGlobals());

test('restores whole seconds from this browser, defaulting to six for missing, invalid, or blocked storage', () => {
    const getItem = vi.fn();
    vi.stubGlobal('localStorage', { getItem });
    for (const value of [null, '0', '2.5', '31', 'NaN']) {
        getItem.mockReturnValueOnce(value);
        expect(savedFadeSeconds()).toBe(6);
    }
    for (const seconds of [1, 3, 30]) {
        getItem.mockReturnValueOnce(String(seconds));
        expect(fadeWindow(90, 60, savedFadeSeconds())).toBe(seconds);
    }
    getItem.mockImplementation(() => {
        throw new Error('Storage blocked');
    });
    expect(savedFadeSeconds()).toBe(6);
    expect(fadeWindow(60, 4, 30)).toBe(2);
});

test('blends the last six seconds but leaves room for short tracks and buffers unknown lengths', () => {
    expect(fadeWindow(60, 30)).toBe(6);
    expect(fadeWindow(2, 12)).toBe(2);
    expect(fadeWindow(12, 2)).toBe(1);
    expect(fadeWindow(12, NaN)).toBe(0);
    expect(fadeProgress(5, 10, 4)).toBe(0);
    expect(fadeProgress(5, 10, 7.5)).toBe(0.5);
    expect(fadeProgress(5, 10, 11)).toBe(1);
});

test('cues at silence and falls back without loading when independent volume is unavailable', () => {
    const audio = { src: '', volume: 1 } as HTMLAudioElement;
    expect(prepareBlend(audio, 22, 2)).toMatchObject({ key: 22, phase: 'ready' });
    expect(audio).toMatchObject({ src: '/tracks/2/audio', volume: 0 });
    const unsupported = {
        src: '',
        get volume() {
            return 1;
        },
        set volume(_value: number) {},
    } as HTMLAudioElement;
    expect(prepareBlend(unsupported, 22, 2).phase).toBe('failed');
    expect(unsupported.src).toBe('');
});
