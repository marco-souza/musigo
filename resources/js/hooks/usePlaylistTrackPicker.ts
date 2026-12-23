import { useReducer } from 'react';
import { emptyPicker, pickerTracks, playlistTrackPicker } from '@/services/playlistTrackPicker';
import type { PlaylistMembership, Track } from '@/types/library';

export function usePlaylistTrackPicker(tracks: Track[], members: PlaylistMembership[]) {
    const [state, dispatch] = useReducer(playlistTrackPicker, emptyPicker);
    return { query: state.query, dispatch, ...pickerTracks(tracks, members, state) };
}
