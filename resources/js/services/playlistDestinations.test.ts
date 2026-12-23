import { http, HttpResponseError } from '@inertiajs/core';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import { destinationReducer, initialDestinations, requestDestinations } from '@/services/playlistDestinations';

const playlist = { id: 3, title: 'Mix', track_count: 1, artwork_url: null, saved: true };
const response = { status: 200, data: JSON.stringify([playlist]), headers: {} };

afterEach(() => vi.restoreAllMocks());

test('loads by track identity, accepts server counts, and keeps previous saves after a stale destination', async () => {
    const { signal } = new AbortController();
    const request = vi
        .spyOn(http.getClient(), 'request')
        .mockResolvedValueOnce({ ...response, data: '[]' })
        .mockResolvedValueOnce(response)
        .mockRejectedValueOnce(new HttpResponseError('Deleted', { ...response, status: 404 }));
    let state = destinationReducer(initialDestinations, await requestDestinations(7, signal));
    expect(request).toHaveBeenCalledWith(
        expect.objectContaining({ url: '/library/7/playlists', method: 'get', signal }),
    );
    expect(state.playlists).toEqual([]);
    state = destinationReducer(state, await requestDestinations(7, signal, { playlist_id: 3 }));
    expect(state).toMatchObject({ playlists: [playlist], notice: 'Saved to Mix.', busy: false });
    state = destinationReducer(state, { type: 'request' });
    state = destinationReducer(state, await requestDestinations(7, signal, { playlist_id: 8 }));
    expect(state).toMatchObject({ playlists: [playlist], error: 'This playlist is no longer available.', busy: false });
});

test('keeps the name form open on validation failure and returns to the picker on cancel or success', async () => {
    const { signal } = new AbortController();
    const request = vi
        .spyOn(http.getClient(), 'request')
        .mockRejectedValueOnce(
            new HttpResponseError('Invalid', {
                status: 422,
                data: JSON.stringify({ errors: { title: ['Enter a playlist name.'] } }),
                headers: {},
            }),
        )
        .mockResolvedValueOnce(response);
    let state = destinationReducer(initialDestinations, { type: 'received', playlists: [] });
    state = destinationReducer(state, { type: 'form', open: true });
    state = destinationReducer(state, await requestDestinations(7, signal, { title: ' ' }));
    expect(state).toMatchObject({ creating: true, error: 'Enter a playlist name.' });
    expect(destinationReducer(state, { type: 'form', open: false })).toMatchObject({
        creating: false,
        error: '',
        playlists: [],
    });
    state = destinationReducer(state, await requestDestinations(7, signal, { title: 'Mix' }));
    expect(request).toHaveBeenLastCalledWith(
        expect.objectContaining({ url: '/library/7/playlists/local', method: 'post', data: { title: 'Mix' } }),
    );
    expect(state).toMatchObject({ creating: false, error: '', playlists: [playlist] });
});
