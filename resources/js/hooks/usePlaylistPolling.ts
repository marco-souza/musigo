import { router } from '@inertiajs/react';
import { useEffect } from 'react';
import { pollPlaylist } from '@/services/playlistRequests';

export function usePlaylistPolling(playlistId: number, busy: boolean) {
    useEffect(() => {
        if (busy) return pollPlaylist(router);
    }, [playlistId, busy]);
}
