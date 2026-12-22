import { useCallback, useRef, useState } from 'react';
import { usePlayerAudio } from '@/hooks/usePlayerAudio';
import { queueFrom } from '@/services/playbackQueue';
import { initialPlayback, reducePlayback } from '@/services/playbackState';
import type { Track } from '@/types/library';

function shuffleRolls(length: number) {
    return Array.from({ length: Math.max(0, length - 1) }, () => Math.random());
}

export function usePlaybackController() {
    const [state, setState] = useState(initialPlayback);
    // Commit synchronously so back-to-back commands use the latest queue and click-to-play keeps user activation.
    const latest = useRef(initialPlayback);
    const sequence = useRef(0);
    const [notice, setNotice] = useState({ count: 0, message: '' });
    const announce = useCallback((message: string) => {
        setNotice(({ count }) => ({ count: count + 1, message }));
    }, []);

    const audio = usePlayerAudio(
        () => Boolean(send({ type: 'advance', reason: 'ended' }).play),
        () => {
            const { queue } = latest.current;
            const entry = queue.entries[queue.index];
            if (!entry || !send({ type: 'advance', reason: 'error' }).play) return false;
            announce(`Skipped ${entry.track.title}: could not play this track.`);
            return true;
        },
    );
    const { play, pauseIfPlaying } = audio;
    const send = useCallback(
        (action: Parameters<typeof reducePlayback>[1]) => {
            const previous = latest.current;
            const result = reducePlayback(previous, action);
            if (result.state !== previous) {
                latest.current = result.state;
                setState(result.state);
            }
            if (result.play === 'load') {
                const { queue } = result.state;
                play(queue.entries[queue.index].track.id);
            } else if (result.play === 'resume') {
                play();
            }
            return result;
        },
        [play],
    );

    const playFrom = useCallback(
        (ordered: (Track | null | undefined)[], index: number, playlistId?: number) => {
            const queue = queueFrom(ordered, index, (track) => ({ key: ++sequence.current, track, playlistId }));
            if (queue) {
                const rolls = latest.current.queue.originalUpcoming ? shuffleRolls(queue.entries.length - 1) : [];
                send({ type: 'source', queue, rolls });
            }
        },
        [send],
    );

    const addToQueue = useCallback(
        (track: Track, position: 'next' | 'end') => {
            if (!track.playable) return;
            send({ type: 'enqueue', entry: { key: ++sequence.current, track }, position });
            announce(position === 'next' ? `${track.title} will play next.` : `Added ${track.title} to the queue.`);
        },
        [announce, send],
    );

    const toggle = useCallback(() => {
        if (!pauseIfPlaying()) send({ type: 'play' });
    }, [pauseIfPlaying, send]);

    const playQueued = useCallback((key: number) => void send({ type: 'upcoming', key }), [send]);
    const removeQueued = useCallback(
        (key: number) => {
            const previous = latest.current;
            const { state } = send({ type: 'remove', key });
            return state !== previous && state.queue.entries.length === 0;
        },
        [send],
    );

    return {
        audio,
        queue: state.queue,
        repeat: state.repeat,
        notice,
        playFrom,
        addToQueue,
        toggle,
        playQueued,
        removeQueued,
        previous: () => send({ type: 'previous' }),
        next: () => send({ type: 'advance', reason: 'next' }),
        cycleRepeat: () => send({ type: 'repeat' }),
        shuffle: () => {
            const { queue } = latest.current;
            const rolls = queue.originalUpcoming ? [] : shuffleRolls(queue.entries.length - queue.index - 1);
            send({ type: 'shuffle', rolls });
        },
    };
}
