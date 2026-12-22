import { createContext, useContext } from 'react';
import type { Track } from '@/types/library';

export const PlaybackContext = createContext<{
    currentTrackId: number | undefined;
    currentPlaylistId: number | undefined;
    playFrom: (tracks: (Track | null | undefined)[], index: number, playlistId?: number) => void;
    addToQueue: (track: Track, position: 'next' | 'end') => void;
    playing: boolean;
    toggle: () => void;
} | null>(null);

// The playlist hero needs the clock across Inertia pages; the dock gets it through props.
export const TimelineContext = createContext<{
    selected: boolean;
    elapsed: number;
    duration: number;
    waveform: string | null | undefined;
    onSeek: (seconds: number) => void;
} | null>(null);

export function usePlayback() {
    const playback = useContext(PlaybackContext);
    if (!playback) throw new Error('Playback requires the library layout.');
    return playback;
}

export function usePlaylistTimeline() {
    const timeline = useContext(TimelineContext);
    if (!timeline) throw new Error('Timeline requires the library layout.');
    return timeline;
}
