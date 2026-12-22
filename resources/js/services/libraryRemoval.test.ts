import { expect, test, vi } from 'vite-plus/test';
import { removalReview, requestRemovalPreview, type RemovalPreview } from '@/services/libraryRemoval';

const preview: RemovalPreview = {
    title: 'Track',
    local_playlists: ['Favorites'],
    confirmation: 'snapshot',
    problem: '',
};

test('a closed or superseded removal review cannot publish a late preview', async () => {
    const aborted = new AbortController();
    const current = new AbortController();
    const onResult = vi.fn();
    const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json(preview));
    const staleRequest = requestRemovalPreview(fetch, '/library/1/removal', aborted.signal, onResult);
    aborted.abort();
    await staleRequest;
    expect(onResult).not.toHaveBeenCalled();
    await requestRemovalPreview(fetch, '/library/2/removal', current.signal, onResult);
    expect(fetch).toHaveBeenLastCalledWith('/library/2/removal', expect.objectContaining({ signal: current.signal }));
    expect(onResult).toHaveBeenCalledExactlyOnceWith(preview);
});

test('reviewing again drops the old confirmation and keeps the retry notice', () => {
    const review = removalReview({ status: 'ready', notice: '', preview }, { type: 'review', notice: 'File changed' });
    expect(review).toEqual({ status: 'loading', notice: 'File changed' });
    expect(removalReview(review, { type: 'resolved', preview })).toEqual({
        status: 'ready',
        notice: 'File changed',
        preview,
    });
});

test('a preview request failure leaves no confirmation to submit', async () => {
    const onResult = vi.fn();
    const fetch = vi.fn<typeof globalThis.fetch>(async () => new Response(null, { status: 500 }));
    await requestRemovalPreview(fetch, '/library/1/removal', new AbortController().signal, onResult);
    expect(onResult).toHaveBeenCalledExactlyOnceWith(undefined);
});
