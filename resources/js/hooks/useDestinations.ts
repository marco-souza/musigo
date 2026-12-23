import { router, usePage } from '@inertiajs/react';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import {
    destinationReducer,
    initialDestinations,
    requestDestinations,
    type Save,
} from '@/services/playlistDestinations';
import type { Playlist } from '@/types/library';

export function useDestinations(trackId: number) {
    const [state, dispatch] = useReducer(destinationReducer, initialDestinations);
    const active = useRef<AbortController>(null);
    const { component, props } = usePage<{ playlist?: Playlist }>();
    const playlistId = props.playlist?.id;
    const request = useCallback(
        async (save?: Save) => {
            if (active.current) return;
            const controller = new AbortController();
            active.current = controller;
            dispatch({ type: 'request' });
            const result = await requestDestinations(trackId, controller.signal, save);
            if (controller.signal.aborted) return;
            function finish() {
                if (controller.signal.aborted) return;
                active.current = null;
                dispatch(result);
            }
            if (result.type !== 'received' || !save) return finish();

            // Refresh before restoring focus: Add tracks may lose the opening row.
            let only: string[];
            if (component === 'Library/Index') only = ['playlistsByTrack'];
            else if (component === 'Playlists/Index') only = ['playlists'];
            else if ('playlist_id' in save && save.playlist_id === playlistId)
                only = ['playlist', 'memberships', 'libraryTracks'];
            else return finish();
            router.reload({ only, onFinish: finish });
        },
        [component, playlistId, trackId],
    );

    useEffect(() => {
        void request();
        return () => {
            active.current?.abort();
            active.current = null;
        };
    }, [request]);
    return { ...state, request, showForm: (open: boolean) => dispatch({ type: 'form', open }) };
}
