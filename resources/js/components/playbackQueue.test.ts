import { expect, test } from 'vite-plus/test';
import type { Track } from '../types/library';
import { enqueue, queueFrom, removeUpcoming, type Queue, type QueueEntry } from './playbackQueue';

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

test('keeps playable tracks in source order and selects the requested track after filtering', () => {
    const source: (Track | null)[] = [entry(1).track, entry(2, 2, false).track, null, entry(3).track, entry(4).track];
    const entryFor = (track: Track) => ({ track, key: track.id, playlistId: 42 });
    expect(queueFrom(source, 1, entryFor)).toBeUndefined();
    const queue = queueFrom(source, 3, entryFor);
    expect(queue && keys(queue)).toEqual([1, 3, 4]);
    expect(queue?.index).toBe(1);
    expect(queue?.entries[1].playlistId).toBe(42);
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
