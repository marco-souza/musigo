import { fadeDuration, validFadeSeconds } from '@/services/crossfade';
import {
    advancePlayback,
    enqueue,
    moveUpcoming,
    removeUpcoming,
    selectEntry,
    toggleShuffle,
} from '@/services/playbackQueue';
import type { Queue, QueueEntry, RepeatMode } from '@/services/playbackQueue';

type PlaybackState = {
    queue: Queue;
    repeat: RepeatMode;
    failed: ReadonlySet<number>;
    autoDJ: boolean;
    fadeSeconds: number;
};
type Action =
    | { type: 'source'; queue: Queue; rolls: number[] }
    | { type: 'enqueue'; entry: QueueEntry; position: 'next' | 'end' }
    | { type: 'remove'; key: number }
    | { type: 'move'; key: number; to: number }
    | { type: 'shuffle'; rolls: number[] }
    | { type: 'repeat' | 'previous' | 'play' | 'autoDJ' }
    | { type: 'fadeDuration'; seconds: number }
    | { type: 'upcoming' | 'handoff'; key: number }
    | { type: 'advance'; reason: 'ended' | 'next' | 'error' };

type Transition = { state: PlaybackState; play?: 'load' | 'resume' | 'adopt' };

const noFailures = new Set<number>();
const nextRepeat = { Off: 'All', All: 'One', One: 'Off' } as const;
export const initialPlayback: PlaybackState = {
    queue: { entries: [], index: -1 },
    repeat: 'Off',
    failed: noFailures,
    autoDJ: false,
    fadeSeconds: fadeDuration.default,
};

function nextBlend(state: PlaybackState) {
    if (!state.autoDJ) return;
    const next = advancePlayback(state.queue, state.repeat, 'ended', noFailures);
    if (next !== state.queue) return next;
}

export function crossfadeTarget(state: PlaybackState) {
    const queue = nextBlend(state);
    if (queue) return queue.entries[queue.index];
}

function shuffle(queue: Queue, rolls: number[]) {
    let i = 0;
    return toggleShuffle(queue, () => rolls[i++]);
}

export function reducePlayback(state: PlaybackState, action: Action): Transition {
    const { queue, repeat } = state;
    const updateQueue = (next: Queue): Transition => ({ state: next === queue ? state : { ...state, queue: next } });
    const select = (index: number): Transition =>
        queue.entries[index]
            ? { state: { ...state, queue: selectEntry(queue, index), failed: noFailures }, play: 'load' }
            : { state };

    switch (action.type) {
        case 'source': {
            const next = queue.originalUpcoming ? shuffle(action.queue, action.rolls) : action.queue;
            return { state: { ...state, queue: next, failed: noFailures }, play: 'load' };
        }
        case 'enqueue':
            return updateQueue(enqueue(queue, action.entry, action.position));
        case 'remove':
            return updateQueue(removeUpcoming(queue, action.key));
        case 'move':
            return updateQueue(moveUpcoming(queue, action.key, action.to));
        case 'shuffle':
            return updateQueue(shuffle(queue, action.rolls));
        case 'repeat':
            return { state: { ...state, repeat: nextRepeat[repeat] } };
        case 'autoDJ':
            return { state: { ...state, autoDJ: !state.autoDJ } };
        case 'fadeDuration':
            return validFadeSeconds(action.seconds) ? { state: { ...state, fadeSeconds: action.seconds } } : { state };
        case 'handoff': {
            const next = nextBlend(state);
            if (!next || next.entries[next.index].key !== action.key) return { state };
            return { state: { ...state, queue: next, failed: noFailures }, play: 'adopt' };
        }
        case 'previous':
            return select(queue.index - 1);
        case 'upcoming': {
            const index = queue.entries.findIndex(({ key }) => key === action.key);
            return index > queue.index ? select(index) : { state };
        }
        case 'play':
            return queue.index < 0 ? select(0) : { state: { ...state, failed: noFailures }, play: 'resume' };
        case 'advance': {
            const current = queue.entries[queue.index];
            if (!current) return { state };
            // Track failures by occurrence, until completion or an explicit playback action.
            const failed = action.reason === 'error' ? new Set([...state.failed, current.key]) : noFailures;
            const next = advancePlayback(queue, repeat, action.reason, failed);
            if (!next && action.reason === 'next') return { state };
            return {
                state: { ...state, queue: next ?? queue, failed },
                play: next && (next === queue ? 'resume' : 'load'),
            };
        }
    }
}
