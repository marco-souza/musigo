import { useCallback, useLayoutEffect, useReducer, useRef } from 'react';
import { removalReview, requestRemovalPreview } from '@/services/libraryRemoval';

export function useRemovalPreview(url: string) {
    const active = useRef<AbortController>(null);
    const [result, dispatch] = useReducer(removalReview, { status: 'loading', notice: '' });

    const review = useCallback(
        (notice = '') => {
            active.current?.abort();
            const request = new AbortController();
            active.current = request;
            dispatch({ type: 'review', notice });
            void requestRemovalPreview(fetch, url, request.signal, (preview) => {
                active.current = null;
                dispatch({ type: 'resolved', preview });
            });
        },
        [url],
    );

    useLayoutEffect(() => {
        review();
        return () => active.current?.abort();
    }, [review]);

    return { result, review };
}
