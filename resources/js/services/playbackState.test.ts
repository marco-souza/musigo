import { expect, test } from 'vite-plus/test';
import type { QueueEntry } from '@/services/playbackQueue';
import { crossfadeTarget, initialPlayback, reducePlayback } from '@/services/playbackState';

function entry(key: number, id = key): QueueEntry {
    return {
        key,
        track: {
            id,
            title: `Track ${id}`,
            youtube_video_id: `video-${id}`,
            artwork_url: null,
            downloaded_at: null,
            download_error: null,
            playable: true,
        },
    };
}

function playback() {
    let state = initialPlayback;
    return (action: Parameters<typeof reducePlayback>[1]) => {
        const result = reducePlayback(state, action);
        state = result.state;
        return result;
    };
}

const currentKey = ({ state: { queue } }: ReturnType<typeof reducePlayback>) => queue.entries[queue.index]?.key;

test('queue edits never start playback; Play loads the first idle occurrence', () => {
    const send = playback();
    expect(send({ type: 'enqueue', entry: entry(1), position: 'end' }).play).toBeUndefined();
    const added = send({ type: 'enqueue', entry: entry(2, 1), position: 'next' });
    expect(currentKey(added)).toBeUndefined();
    expect(added.play).toBeUndefined();
    const started = send({ type: 'play' });
    expect(currentKey(started)).toBe(2);
    expect(started.play).toBe('load');
    expect(send({ type: 'remove', key: 2 }).state).toBe(started.state);
    expect(send({ type: 'remove', key: 1 }).state.queue.entries.map(({ key }) => key)).toEqual([2]);
    expect(send({ type: 'play' }).play).toBe('resume');
});

test('moves do not start or restart audio, and Play and Next follow the edited order', () => {
    const send = playback();
    for (const key of [1, 2, 3]) send({ type: 'enqueue', entry: entry(key), position: 'end' });
    const idle = send({ type: 'move', key: 3, to: 0 });
    expect(idle.play).toBeUndefined();
    expect(currentKey(idle)).toBeUndefined();
    expect(currentKey(send({ type: 'play' }))).toBe(3);
    const moved = send({ type: 'move', key: 1, to: 1 });
    expect(moved.play).toBeUndefined();
    expect(currentKey(moved)).toBe(3);
    expect(currentKey(send({ type: 'advance', reason: 'next' }))).toBe(2);
    expect(currentKey(send({ type: 'previous' }))).toBe(3);
});

test('a shuffled source retains its selected occurrence and Repeat One does not reload it', () => {
    const send = playback();
    send({ type: 'shuffle', rolls: [] });
    const source = send({ type: 'source', queue: { entries: [entry(1), entry(2), entry(3)], index: 0 }, rolls: [0] });
    expect(source.state.queue.entries.map(({ key }) => key)).toEqual([1, 3, 2]);
    expect(source.play).toBe('load');
    send({ type: 'repeat' });
    send({ type: 'repeat' });
    expect(send({ type: 'advance', reason: 'ended' }).play).toBe('resume');
    expect(currentKey(send({ type: 'advance', reason: 'next' }))).toBe(3);
    expect(currentKey(send({ type: 'previous' }))).toBe(1);
});

test('Repeat All stops when every occurrence fails and an explicit retry clears those failures', () => {
    const send = playback();
    send({ type: 'repeat' });
    send({ type: 'source', queue: { entries: [entry(1), entry(2, 1)], index: 0 }, rolls: [] });
    const skipped = send({ type: 'advance', reason: 'error' });
    expect(currentKey(skipped)).toBe(2);
    expect(skipped.play).toBe('load');
    const stopped = send({ type: 'advance', reason: 'error' });
    expect(stopped.play).toBeUndefined();
    expect(stopped.state.failed).toEqual(new Set([1, 2]));
    expect(skipped.state.failed).toEqual(new Set([1]));
    const retry = send({ type: 'play' });
    expect(retry.play).toBe('resume');
    expect(retry.state.failed.size).toBe(0);
    expect(currentKey(send({ type: 'advance', reason: 'error' }))).toBe(1);
});

test('Auto DJ adopts only the current target occurrence, retaining history without loading it again', () => {
    const send = playback();
    const queue = { entries: [entry(1), entry(2, 1), entry(3, 1), entry(4)], index: 0 };
    expect(crossfadeTarget(send({ type: 'source', queue, rolls: [] }).state)).toBeUndefined();
    expect(crossfadeTarget(send({ type: 'autoDJ' }).state)?.key).toBe(2);
    const edited = send({ type: 'remove', key: 2 });
    expect(crossfadeTarget(edited.state)?.key).toBe(3);
    expect(send({ type: 'handoff', key: 2 })).toEqual({ state: edited.state });
    const adopted = send({ type: 'handoff', key: 3 });
    expect(adopted.play).toBe('adopt');
    expect(currentKey(adopted)).toBe(3);
    expect(send({ type: 'handoff', key: 3 })).toEqual({ state: adopted.state });
    expect(crossfadeTarget(adopted.state)?.key).toBe(4);
    expect(currentKey(send({ type: 'previous' }))).toBe(1);
});

test('editing the duration never toggles Auto DJ, loads audio, or changes the target', () => {
    const send = playback();
    const queue = { entries: [entry(1), entry(2)], index: 0 };
    send({ type: 'source', queue, rolls: [] });
    const enabled = send({ type: 'autoDJ' }).state;
    expect(enabled.fadeSeconds).toBe(6);
    expect(send({ type: 'fadeDuration', seconds: 0 }).state).toBe(enabled);
    const updated = send({ type: 'fadeDuration', seconds: 3 });
    expect(updated.play).toBeUndefined();
    expect(updated.state.queue).toBe(enabled.queue);
    expect(crossfadeTarget(updated.state)).toBe(crossfadeTarget(enabled));
    expect(send({ type: 'handoff', key: 2 }).state.fadeSeconds).toBe(3);
});

test('Auto DJ follows shuffled order and Repeat All, but not Repeat One or the end of the queue', () => {
    const send = playback();
    send({ type: 'autoDJ' });
    send({ type: 'shuffle', rolls: [] });
    const queue = { entries: [entry(1), entry(2), entry(3)], index: 0 };
    expect(crossfadeTarget(send({ type: 'source', queue, rolls: [0] }).state)?.key).toBe(3);
    expect(crossfadeTarget(send({ type: 'handoff', key: 3 }).state)?.key).toBe(2);
    expect(crossfadeTarget(send({ type: 'handoff', key: 2 }).state)).toBeUndefined();
    expect(crossfadeTarget(send({ type: 'repeat' }).state)?.key).toBe(1);
    const repeating = send({ type: 'repeat' });
    expect(crossfadeTarget(repeating.state)).toBeUndefined();
    expect(send({ type: 'handoff', key: 1 })).toEqual({ state: repeating.state });
    expect(crossfadeTarget(send({ type: 'repeat' }).state)).toBeUndefined();
    send({ type: 'source', queue: { entries: [entry(4)], index: 0 }, rolls: [] });
    expect(crossfadeTarget(send({ type: 'repeat' }).state)).toBeUndefined();
});

test('a skip beyond either end of the queue does not change playback or retry state', () => {
    const send = playback();
    send({ type: 'source', queue: { entries: [entry(1)], index: 0 }, rolls: [] });
    send({ type: 'repeat' }); // Repeat All does not skip a one-entry queue.
    const { state } = send({ type: 'advance', reason: 'error' });
    expect(send({ type: 'previous' })).toEqual({ state });
    const next = send({ type: 'advance', reason: 'next' });
    expect(next.play).toBeUndefined();
    expect(next.state).toBe(state);
});
