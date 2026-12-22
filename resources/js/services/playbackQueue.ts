import type { Track } from '@/types/library';

export type QueueEntry = { key: number; track: Track; playlistId?: number };
// The prefix is playback history; the suffix is the displayed playback order.
// While shuffled, originalUpcoming stores the same suffix in restore order.
// originalOrder also keeps consumed keys in canonical order for the next Repeat All lap.
export type Queue = { entries: QueueEntry[]; index: number; originalUpcoming?: number[]; originalOrder?: number[] };
export type RepeatMode = 'Off' | 'All' | 'One';

export function queueFrom(
    ordered: (Track | null | undefined)[],
    index: number,
    entryFor: (track: Track) => QueueEntry,
) {
    if (!ordered[index]?.playable) return;
    const entries = ordered.slice(index).flatMap((track) => (track?.playable ? [entryFor(track)] : []));
    return { entries, index: 0 };
}

export function enqueue(queue: Queue, entry: QueueEntry, position: 'next' | 'end'): Queue {
    const insertAt = position === 'next' ? queue.index + 1 : queue.entries.length;
    const { originalUpcoming, originalOrder } = queue;
    const entries = queue.entries.toSpliced(insertAt, 0, entry);
    if (!originalUpcoming || !originalOrder) return { ...queue, entries };
    const upcomingKeys = new Set(originalUpcoming);
    const firstUpcoming = position === 'next' ? originalOrder.findIndex((key) => upcomingKeys.has(key)) : -1;
    return {
        ...queue,
        entries,
        originalUpcoming: originalUpcoming.toSpliced(position === 'next' ? 0 : originalUpcoming.length, 0, entry.key),
        originalOrder: originalOrder.toSpliced(firstUpcoming < 0 ? originalOrder.length : firstUpcoming, 0, entry.key),
    };
}

export function removeUpcoming(queue: Queue, key: number): Queue {
    const index = queue.entries.findIndex((entry) => entry.key === key);
    if (index <= queue.index) return queue;
    const entries = queue.entries.toSpliced(index, 1);
    return {
        ...queue,
        entries,
        ...(queue.originalUpcoming && { originalUpcoming: queue.originalUpcoming.filter((item) => item !== key) }),
        ...(queue.originalOrder && { originalOrder: queue.originalOrder.filter((item) => item !== key) }),
    };
}

export function moveUpcoming(queue: Queue, key: number, to: number): Queue {
    const first = queue.index + 1;
    const from = queue.entries.findIndex((entry) => entry.key === key);
    const destination = first + to;
    if (
        from < first ||
        !Number.isInteger(to) ||
        to < 0 ||
        destination >= queue.entries.length ||
        from === destination
    ) {
        return queue;
    }

    const entries = queue.entries.toSpliced(from, 1);
    entries.splice(destination, 0, queue.entries[from]);
    if (!queue.originalUpcoming || !queue.originalOrder) return { ...queue, entries };

    const originalUpcoming = queue.originalUpcoming.filter((item) => item !== key);
    originalUpcoming.splice(to, 0, key);
    // Repeat All also needs the edited restore order. Leave already played slots in place.
    const upcoming = new Set(originalUpcoming);
    let i = 0;
    const originalOrder = queue.originalOrder.map((item) => (upcoming.has(item) ? originalUpcoming[i++] : item));
    return { ...queue, entries, originalUpcoming, originalOrder };
}

export function toggleShuffle(queue: Queue, random = Math.random): Queue {
    const { entries, index, originalUpcoming } = queue;
    const prefix = entries.slice(0, index + 1);
    const upcoming = entries.slice(index + 1);
    if (originalUpcoming) {
        const byKey = new Map(upcoming.map((entry) => [entry.key, entry] as const));
        return { index, entries: [...prefix, ...originalUpcoming.map((key) => byKey.get(key)!)] };
    }
    const original = upcoming.map(({ key }) => key);
    for (let i = upcoming.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [upcoming[i], upcoming[j]] = [upcoming[j], upcoming[i]];
    }
    return {
        index,
        entries: [...prefix, ...upcoming],
        originalUpcoming: original,
        originalOrder: entries.map(({ key }) => key),
    };
}

export function selectEntry(queue: Queue, index: number): Queue {
    if (!queue.entries[index] || index === queue.index) return queue;
    const { entries, originalUpcoming } = queue;
    if (index < queue.index) {
        if (!originalUpcoming) return { ...queue, index };
        const revisited = entries.slice(index + 1, queue.index + 1).map(({ key }) => key);
        return { ...queue, index, originalUpcoming: [...revisited, ...originalUpcoming] };
    }
    // A forward jump drops the skipped occurrences without adding them to Previous.
    const nextIndex = queue.index + 1;
    const next = { ...queue, index: nextIndex, entries: entries.toSpliced(nextIndex, index - nextIndex) };
    if (!originalUpcoming) return next;
    const skipped = new Set(entries.slice(nextIndex, index).map(({ key }) => key));
    const originalOrder = skipped.size ? queue.originalOrder?.filter((key) => !skipped.has(key)) : queue.originalOrder;
    skipped.add(entries[index].key);
    return { ...next, originalOrder, originalUpcoming: originalUpcoming.filter((key) => !skipped.has(key)) };
}

export function advancePlayback(
    queue: Queue,
    repeat: RepeatMode,
    reason: 'ended' | 'next' | 'error',
    failed: ReadonlySet<number>,
): Queue | undefined {
    const { entries, index, originalOrder } = queue;
    if (index < 0) return;
    if (reason === 'ended' && repeat === 'One') return queue;

    let next = index + 1;
    if (reason === 'error') {
        while (next < entries.length && failed.has(entries[next].key)) next++;
    }
    if (next >= entries.length) {
        if (repeat !== 'All' || (reason === 'next' && entries.length === 1)) return;
        next = reason === 'error' ? entries.findIndex(({ key }) => !failed.has(key)) : 0;
        if (next < 0) return;
    }
    if (next === index + 1) return selectEntry(queue, next);
    if (next === index) return queue;

    // Keep failed occurrences in the queue. On wrap, restore the canonical suffix for this lap.
    const restoreOrder = next < index ? originalOrder : queue.originalUpcoming;
    if (!restoreOrder) return { ...queue, index: next };
    const upcoming = new Set(entries.slice(next + 1).map(({ key }) => key));
    return { ...queue, index: next, originalUpcoming: restoreOrder.filter((key) => upcoming.has(key)) };
}
