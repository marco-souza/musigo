import type { PlaylistMembership, Track } from '@/types/library';

export const emptyPicker = { query: '', selected: [] as number[] };

type PickerAction = { type: 'search'; query: string } | { type: 'toggle'; id: number };

export function playlistTrackPicker(state: typeof emptyPicker, action: PickerAction) {
    if (action.type === 'search') return { ...state, query: action.query };
    return {
        ...state,
        selected: state.selected.includes(action.id)
            ? state.selected.filter((id) => id !== action.id)
            : [...state.selected, action.id],
    };
}

export function pickerTracks(tracks: Track[], members: PlaylistMembership[], { query, selected }: typeof emptyPicker) {
    const memberIds = new Set(members.map(({ track }) => track?.id));
    const candidates = tracks.filter(({ id }) => !memberIds.has(id));
    const playable = new Set(candidates.filter((track) => track.playable).map(({ id }) => id));
    const match = query.trim().toLowerCase();
    return {
        remaining: candidates.length,
        matches: candidates.filter(({ title }) => title.toLowerCase().includes(match)),
        selected: selected.filter((id) => playable.has(id)),
    };
}
