export const fadeDuration = { min: 1, max: 30, default: 6, key: 'musigo.autoDJSeconds' };

export function validFadeSeconds(seconds: number) {
    return Number.isInteger(seconds) && seconds >= fadeDuration.min && seconds <= fadeDuration.max;
}

export function savedFadeSeconds() {
    try {
        const seconds = Number(localStorage.getItem(fadeDuration.key));
        if (validFadeSeconds(seconds)) return seconds;
    } catch {
        // Storage may be blocked in a private window.
    }
    return fadeDuration.default;
}

export function fadeWindow(outgoing: number, incoming: number, seconds = fadeDuration.default) {
    if (!Number.isFinite(outgoing) || !Number.isFinite(incoming) || outgoing <= 0 || incoming <= 0) return 0;
    // Leave playback beyond the handoff even when the incoming track is very short.
    return Math.min(seconds, outgoing, incoming <= seconds ? incoming / 2 : incoming);
}

export function fadeProgress(start: number, end: number, elapsed: number) {
    if (!(end > start)) return 0;
    return Math.min(1, Math.max(0, (elapsed - start) / (end - start)));
}

export function releaseAudio(audio: HTMLAudioElement) {
    audio.pause();
    if (audio.hasAttribute('src')) {
        audio.removeAttribute('src');
        audio.load();
    }
}

export type Blend = {
    key: number;
    audio: HTMLAudioElement;
    phase: 'ready' | 'starting' | 'fading' | 'failed';
    start: number;
    request: number;
};

export function prepareBlend(audio: HTMLAudioElement, key: number, trackId: number): Blend {
    audio.volume = 0;
    // Some browsers don't allow programmatic element volume. Leave the single-source path intact.
    const phase = audio.volume === 0 ? 'ready' : 'failed';
    if (phase === 'ready') audio.src = `/tracks/${trackId}/audio`;
    return { key, audio, phase, start: 0, request: 0 };
}
