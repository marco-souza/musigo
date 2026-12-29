import { useLayoutEffect, useReducer, useRef } from 'react';
import { exportReducer, requestPlaylistExport } from '@/services/playlistExport';

export function usePlaylistExport(playlistId: number) {
    const active = useRef<AbortController>(null);
    const [state, dispatch] = useReducer(exportReducer, { status: 'idle' });

    useLayoutEffect(() => () => active.current?.abort(), []);

    function cancel() {
        active.current?.abort();
        active.current = null;
        dispatch({ type: 'reset' });
    }

    async function download(expected: number) {
        if (active.current || expected === 0) return;
        const request = new AbortController();
        active.current = request;
        dispatch({ type: 'start' });
        const result = await requestPlaylistExport(fetch, playlistId, request.signal);
        if (!result || active.current !== request || request.signal.aborted) return;
        active.current = null;
        if ('error' in result) {
            dispatch({ type: 'failure', message: result.error });
            return;
        }

        const url = URL.createObjectURL(result.blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = result.filename;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        dispatch({ type: 'downloaded', count: result.count, expected });
    }

    return { state, cancel, download };
}
