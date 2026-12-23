import { expect, test } from 'vite-plus/test';
import { emptyPicker, pickerTracks, playlistTrackPicker } from '@/services/playlistTrackPicker';
import type { PlaylistMembership, Track } from '@/types/library';

const track = (id: number, title: string, playable = true): Track => ({
    id,
    title,
    playable,
    youtube_video_id: '',
    artwork_url: null,
    downloaded_at: null,
    download_error: null,
});

const membership = (track: Track): PlaylistMembership => ({
    id: track.id,
    position: 1,
    source_unavailable: false,
    track,
});

const a = track(1, 'Same');
const b = track(2, 'Same');
const c = track(3, 'Café');
const missing = track(4, 'Missing', false);
const tracks = [missing, b, c, a];

test('filters by title in Library order and excludes existing members by identity', () => {
    expect(pickerTracks(tracks, [membership(a)], emptyPicker).matches).toEqual([missing, b, c]);
    const query = playlistTrackPicker(emptyPicker, { type: 'search', query: ' SAME ' });
    expect(pickerTracks(tracks, [membership(a)], query)).toEqual({ remaining: 3, matches: [b], selected: [] });
    expect(pickerTracks([a], [membership(a)], query).remaining).toBe(0);
});

test('selection order survives searches and ignores newly unavailable tracks or new memberships', () => {
    let state = playlistTrackPicker(emptyPicker, { type: 'toggle', id: c.id });
    state = playlistTrackPicker(state, { type: 'search', query: 'same' });
    state = playlistTrackPicker(state, { type: 'toggle', id: b.id });
    expect(pickerTracks(tracks, [], state).selected).toEqual([c.id, b.id]);
    expect(pickerTracks([{ ...c, playable: false }, b], [], state).selected).toEqual([b.id]);
    expect(pickerTracks(tracks, [membership(b)], state).selected).toEqual([c.id]);
    state = playlistTrackPicker(state, { type: 'toggle', id: c.id });
    state = playlistTrackPicker(state, { type: 'toggle', id: c.id });
    expect(pickerTracks(tracks, [], state).selected).toEqual([b.id, c.id]);
    expect(pickerTracks(tracks, [], emptyPicker).selected).toEqual([]);
});
