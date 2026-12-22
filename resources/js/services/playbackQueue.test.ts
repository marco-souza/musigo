import { expect, test } from 'vite-plus/test';
import {
    advancePlayback,
    enqueue,
    moveUpcoming,
    queueFrom,
    removeUpcoming,
    selectEntry,
    toggleShuffle,
    type Queue,
    type QueueEntry,
} from '@/services/playbackQueue';
import type { Track } from '@/types/library';

function entry(key: number, id = key, playable = true): QueueEntry {
    return {
        key,
        track: {
            id,
            title: `Track ${id}`,
            youtube_video_id: `video-${id}`,
            artwork_url: null,
            downloaded_at: null,
            download_error: null,
            playable,
        },
    };
}

const keys = (queue: Queue) => queue.entries.map(({ key }) => key);

test('starts at the requested track, keeping only subsequent playable tracks in source order', () => {
    const source: (Track | null)[] = [entry(1).track, entry(2, 2, false).track, null, entry(3).track, entry(4).track];
    const entryFor = (track: Track) => ({ track, key: track.id, playlistId: 42 });
    expect(queueFrom(source, 1, entryFor)).toBeUndefined();
    const queue = queueFrom(source, 3, entryFor);
    expect(queue && keys(queue)).toEqual([3, 4]);
    expect(queue?.index).toBe(0);
    expect(queue?.entries[0].playlistId).toBe(42);
    expect(queueFrom(source, 0, entryFor)?.entries.map(({ key }) => key)).toEqual([1, 3, 4]);
});

test('inserts at both ends of an idle queue without selecting a track', () => {
    const tail = enqueue({ entries: [], index: -1 }, entry(1), 'end');
    const queue = enqueue(tail, entry(2), 'next');
    expect(keys(queue)).toEqual([2, 1]);
    expect(queue.index).toBe(-1);
    expect(removeUpcoming(removeUpcoming(queue, 2), 1)).toEqual({ entries: [], index: -1 });
});

test('preserves the current track and removes only the selected upcoming occurrence', () => {
    const playing: Queue = { entries: [entry(1), entry(2), entry(3)], index: 1 };
    const queue = enqueue(enqueue(playing, entry(4, 2), 'next'), entry(5, 2), 'end');
    expect(keys(queue)).toEqual([1, 2, 4, 3, 5]);
    expect(queue.entries[queue.index]).toBe(playing.entries[playing.index]);
    expect(removeUpcoming(queue, 1)).toBe(queue);
    expect(removeUpcoming(queue, 2)).toBe(queue);
    expect(removeUpcoming(queue, 99)).toBe(queue);
    expect(keys(removeUpcoming(queue, 4))).toEqual([1, 2, 3, 5]);
});

test('moves one duplicate in Up next without changing history, the current entry, or the source', () => {
    const queue = { entries: [entry(1), entry(2), entry(3, 2), entry(4), entry(5, 2)], index: 1 };
    const moved = moveUpcoming(queue, 5, 0);
    expect(keys(moved)).toEqual([1, 2, 5, 3, 4]);
    expect(moved.index).toBe(1);
    expect(keys(queue)).toEqual([1, 2, 3, 4, 5]);
    expect(moveUpcoming(moved, 5, 2)).toEqual(queue);
    for (const [key, to] of [
        [1, 1],
        [2, 1],
        [99, 0],
        [3, 0],
        [3, -1],
        [3, 3],
    ]) {
        expect(moveUpcoming(queue, key, to)).toBe(queue);
    }
});

test('a shuffled move uses the same destination in restore order, including after Repeat All', () => {
    const source = { entries: [entry(0), entry(1), entry(2), entry(3), entry(4)], index: 0 };
    const rolls = [0.25, 0.5, 0];
    const shuffled = toggleShuffle(source, () => rolls.shift()!);
    expect(keys(shuffled)).toEqual([0, 3, 1, 4, 2]);
    const moved = moveUpcoming(shuffled, 4, 1);
    expect(keys(moved)).toEqual([0, 3, 4, 1, 2]);
    expect(keys(toggleShuffle(moved))).toEqual([0, 1, 4, 2, 3]);
    expect(toggleShuffle(shuffled)).toEqual(source);

    const next = advancePlayback(moved, 'All', 'next', new Set())!;
    expect(next.entries[next.index].key).toBe(3);
    let edited = moveUpcoming(next, 2, 0);
    expect(keys(toggleShuffle(edited))).toEqual([0, 3, 2, 1, 4]);
    for (let i = 0; i < 4; i++) edited = advancePlayback(edited, 'All', 'ended', new Set())!;
    expect(keys(toggleShuffle(edited))).toEqual([0, 2, 1, 4, 3]);
});

test('shuffles an idle queue once and leaves empty and single-entry queues usable', () => {
    for (const queue of [
        { entries: [], index: -1 },
        { entries: [entry(1)], index: 0 },
    ]) {
        const shuffled = toggleShuffle(queue, () => {
            throw new Error('Nothing to permute');
        });
        expect(shuffled.originalUpcoming).toEqual([]);
        expect(toggleShuffle(shuffled)).toEqual(queue);
    }
    const idle = { entries: [entry(1), entry(2)], index: -1 };
    const shuffled = toggleShuffle(idle, () => 0);
    expect(shuffled.index).toBe(-1);
    expect(keys(shuffled)).toEqual([2, 1]);
    const started = selectEntry(shuffled, 0);
    expect(started.entries[started.index].key).toBe(2);
    expect(toggleShuffle(started).originalUpcoming).toBeUndefined();
});

test('consumes displayed order and restores only remaining entries, including edits to duplicates', () => {
    const playing = { entries: [entry(1), entry(2), entry(3, 2), entry(4), entry(5)], index: 0 };
    const shuffled = toggleShuffle(playing, () => 0);
    expect(keys(shuffled)).toEqual([1, 3, 4, 5, 2]);
    expect(shuffled.entries[shuffled.index]).toBe(playing.entries[0]);
    const advanced = selectEntry(shuffled, 1);
    const edited = removeUpcoming(enqueue(enqueue(advanced, entry(6, 2), 'next'), entry(7), 'end'), 4);
    expect(keys(edited)).toEqual([1, 3, 6, 5, 2, 7]);
    expect(edited.entries[edited.index]).toBe(advanced.entries[advanced.index]);
    expect(keys(toggleShuffle(edited))).toEqual([1, 3, 6, 2, 5, 7]);
    expect(keys(playing)).toEqual([1, 2, 3, 4, 5]);
    expect(shuffled.originalUpcoming).toEqual([2, 3, 4, 5]);
});

test('shuffling a newly selected playlist leaves its selected occurrence in place', () => {
    const source = [entry(1), entry(2), entry(3), entry(4)].map(({ track }) => track);
    const queue = queueFrom(source, 1, (track) => ({ key: track.id, track, playlistId: 42 }));
    if (!queue) throw new Error('Expected a playable playlist');
    const shuffled = toggleShuffle(queue, () => 0);
    expect(keys(shuffled)).toEqual([2, 4, 3]);
    expect(shuffled.entries[shuffled.index]).toBe(queue.entries[queue.index]);
    expect(toggleShuffle(shuffled)).toEqual(queue);
});

test('a shuffled jump discards skipped occurrences, and Previous retraces actual selections', () => {
    const shuffled = toggleShuffle(
        { entries: [entry(1), entry(2), entry(3, 2), entry(4), entry(5)], index: 0 },
        () => 0,
    );
    const jumped = selectEntry(shuffled, 3);
    expect(keys(jumped)).toEqual([1, 5, 2]);
    expect(jumped.index).toBe(1);
    const previous = selectEntry(jumped, 0);
    expect(previous.entries[previous.index].key).toBe(1);
    expect(selectEntry(previous, 1)).toEqual(jumped);
    expect(keys(toggleShuffle(previous))).toEqual([1, 5, 2]);
    expect(keys(toggleShuffle(jumped))).toEqual([1, 5, 2]);
    const last = selectEntry(jumped, 2);
    const wrapped = advancePlayback(last, 'All', 'ended', new Set())!;
    expect(keys(toggleShuffle(wrapped))).toEqual([1, 2, 5]);
});

const currentKey = (queue: Queue | undefined) => queue?.entries[queue.index]?.key;

test.each(['Off', 'All', 'One'] as const)('%s handles end, manual Next and failure on a single entry', (mode) => {
    const queue = { entries: [entry(1)], index: 0 };
    const failed = new Set<number>();
    expect(advancePlayback(queue, mode, 'ended', failed)).toBe(mode === 'Off' ? undefined : queue);
    expect(advancePlayback(queue, mode, 'next', failed)).toBeUndefined();
    failed.add(1);
    expect(advancePlayback(queue, mode, 'error', failed)).toBeUndefined();
});

test('One repeats the current occurrence on completion but Next selects the following occurrence', () => {
    const queue = { entries: [entry(1, 10), entry(2, 10)], index: 0 };
    const failed = new Set<number>();
    expect(advancePlayback(queue, 'One', 'ended', failed)).toBe(queue);
    const last = advancePlayback(queue, 'One', 'next', failed)!;
    expect(currentKey(last)).toBe(2);
    expect(advancePlayback(last, 'One', 'next', failed)).toBeUndefined();
    expect(advancePlayback(last, 'Off', 'ended', failed)).toBeUndefined();
    expect(currentKey(advancePlayback(last, 'All', 'next', failed))).toBe(1);
});

test('All keeps the shuffled lap and can restore the remaining canonical order after wrapping', () => {
    const shuffled = toggleShuffle(
        { entries: [entry(1), entry(2), entry(3, 2), entry(4), entry(5)], index: 0 },
        () => 0,
    );
    const advanced = selectEntry(shuffled, 1);
    let queue = removeUpcoming(enqueue(enqueue(advanced, entry(6, 2), 'next'), entry(7), 'end'), 4);
    const failed = new Set<number>();
    const played = [];
    for (let i = 0; i < 6; i++) {
        queue = advancePlayback(queue, 'All', 'ended', failed)!;
        played.push(currentKey(queue));
    }
    expect(played).toEqual([6, 5, 2, 7, 1, 3]);
    expect(keys(queue)).toEqual([1, 3, 6, 5, 2, 7]);
    expect(queue.originalUpcoming).toEqual([6, 2, 5, 7]);
    expect(keys(toggleShuffle(queue))).toEqual([1, 3, 6, 2, 5, 7]);
});

test.each(['Off', 'All', 'One'] as const)('%s skips unavailable audio by occurrence and bounds recovery', (mode) => {
    const queue = { entries: [entry(1), entry(2, 1), entry(3)], index: 1 };
    const failed = new Set([2]);
    const next = advancePlayback(queue, mode, 'error', failed)!;
    expect(currentKey(next)).toBe(3);
    failed.add(3);
    const wrapped = advancePlayback(next, mode, 'error', failed);
    if (mode === 'All') {
        expect(currentKey(wrapped)).toBe(1);
        failed.add(1);
        expect(advancePlayback(wrapped!, mode, 'error', failed)).toBeUndefined();
    } else {
        expect(wrapped).toBeUndefined();
    }
    expect(keys(next)).toEqual([1, 2, 3]);
});

test('All can recover past an already failed shuffled prefix without reviving it in Up next', () => {
    const queue = toggleShuffle({ entries: [entry(1), entry(2), entry(3), entry(4)], index: -1 }, () => 0);
    expect(keys(queue)).toEqual([2, 3, 4, 1]);
    const last = selectEntry(selectEntry(selectEntry(selectEntry(queue, 0), 1), 2), 3);
    const recovered = advancePlayback(last, 'All', 'error', new Set([2, 1]))!;
    expect(currentKey(recovered)).toBe(3);
    expect(recovered.originalUpcoming).toEqual([1, 4]);
    expect(keys(toggleShuffle(recovered))).toEqual([2, 3, 1, 4]);
});
