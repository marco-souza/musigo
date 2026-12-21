import type { Track } from '../types/library';

export type QueueEntry = { key: number; track: Track; playlistId?: number };
export type Queue = { entries: QueueEntry[]; index: number };

export function queueFrom(
    ordered: (Track | null | undefined)[],
    index: number,
    entryFor: (track: Track) => QueueEntry,
) {
    if (!ordered[index]?.playable) return;
    const entries: QueueEntry[] = [];
    let start = 0;
    ordered.forEach((track, position) => {
        if (position === index) start = entries.length;
        if (track?.playable) entries.push(entryFor(track));
    });
    return { entries, index: start };
}

export function enqueue(queue: Queue, entry: QueueEntry, position: 'next' | 'end'): Queue {
    const insertAt = position === 'next' ? queue.index + 1 : queue.entries.length;
    return { ...queue, entries: queue.entries.toSpliced(insertAt, 0, entry) };
}

export function removeUpcoming(queue: Queue, key: number): Queue {
    const index = queue.entries.findIndex((entry) => entry.key === key);
    if (index <= queue.index) return queue;
    return { ...queue, entries: queue.entries.toSpliced(index, 1) };
}
