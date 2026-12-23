import { http, HttpResponseError } from '@inertiajs/core';
import type { Playlist } from '@/types/library';

export type Destination = Pick<Playlist, 'id' | 'title' | 'artwork_url'> & { track_count: number; saved: boolean };
export type Save = { playlist_id: number } | { title: string };

type State = {
    playlists?: Destination[];
    creating: boolean;
    busy: boolean;
    error: string;
    notice: string;
};

export const initialDestinations: State = { creating: false, busy: true, error: '', notice: '' };

type Action =
    | { type: 'form'; open: boolean }
    | { type: 'request' }
    | { type: 'failed'; error: string }
    | { type: 'received'; playlists: Destination[]; save?: Save };

export function destinationReducer(state: State, action: Action): State {
    switch (action.type) {
        case 'form':
            return { ...state, creating: action.open, error: '', notice: '' };
        case 'request':
            return { ...state, busy: true, error: '', notice: '' };
        case 'failed':
            return { ...state, busy: false, error: action.error };
        case 'received': {
            const { playlists, save } = action;
            const title =
                save && ('title' in save ? save.title.trim() : playlists.find((p) => p.id === save.playlist_id)?.title);
            return { ...initialDestinations, busy: false, playlists, notice: title ? `Saved to ${title}.` : '' };
        }
    }
}

export async function requestDestinations(trackId: number, signal: AbortSignal, save?: Save): Promise<Action> {
    const create = save && 'title' in save;
    try {
        const response = await http.getClient().request({
            url: `/library/${trackId}/playlists${create ? '/local' : ''}`,
            method: save ? 'post' : 'get',
            headers: { Accept: 'application/json' },
            data: save,
            signal,
        });
        const playlists = JSON.parse(response.data);
        if (Array.isArray(playlists)) return { type: 'received', playlists, save };
    } catch (error) {
        if (error instanceof HttpResponseError) {
            const { status, data } = error.response;
            if (status === 404) {
                return {
                    type: 'failed',
                    error:
                        save && !create
                            ? 'This playlist is no longer available.'
                            : 'This track is no longer available.',
                };
            }
            if (status === 422) {
                try {
                    const { errors } = JSON.parse(data);
                    const message = errors?.title?.[0] ?? errors?.playlist_id?.[0];
                    if (typeof message === 'string') return { type: 'failed', error: message };
                } catch {
                    // A malformed response must still leave the form retryable.
                }
            }
        }
    }
    return { type: 'failed', error: save ? 'Could not save the track. Try again.' : 'Could not load playlists.' };
}
