import { router } from '@inertiajs/react';
import { useLayoutEffect, useRef, useState } from 'react';
import { requestDeletePreview, type DeletionPreview } from '@/services/playlistRequests';

type Result = { status: 'loading'; notice: string } | { status: 'ready'; notice: string; preview?: DeletionPreview };

export function useDeletePreview(playlistId: number) {
    const active = useRef<AbortController>(null);
    const [result, setResult] = useState<Result>();
    useLayoutEffect(() => () => active.current?.abort(), [playlistId]);

    function review(notice = '') {
        active.current?.abort();
        const request = new AbortController();
        active.current = request;
        setResult({ status: 'loading', notice });
        requestDeletePreview(router, playlistId, request.signal, (preview) => {
            active.current = null;
            setResult({ status: 'ready', notice, preview });
        });
    }

    function dismiss() {
        active.current?.abort();
        active.current = null;
        setResult(undefined);
    }

    return { result, review, dismiss };
}
