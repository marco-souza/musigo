import { router } from '@inertiajs/react';
import { useEffect } from 'react';
import { pollMedia } from '@/services/mediaPolling';

export function useMediaPolling(owner: number | 'library', busy: boolean) {
    useEffect(() => {
        if (busy) return pollMedia(router, owner);
    }, [owner, busy]);
}
