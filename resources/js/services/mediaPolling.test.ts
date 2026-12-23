import { expect, test, vi } from 'vite-plus/test';
import { pollMedia } from '@/services/mediaPolling';

test.each([true, false])('stopping media polling cancels only a pending request (pending: %s)', (pending) => {
    const destroy = vi.fn();
    type Poll = Parameters<typeof pollMedia>[0]['poll'];
    const poll = vi.fn<Poll>(() => ({ destroy }));
    const stop = pollMedia({ poll }, 1);
    const [interval, visit, config] = poll.mock.lastCall!;
    expect(interval).toBe(1000);
    expect(config).toEqual({ mode: 'rest' });
    expect(visit.only).toEqual(['playlist', 'memberships', 'sync']);

    const cancel = vi.fn();
    visit.onCancelToken({ cancel });
    if (!pending) visit.onFinish();
    stop();
    expect(destroy).toHaveBeenCalledOnce();
    expect(cancel).toHaveBeenCalledTimes(pending ? 1 : 0);
});

test('library polling refreshes downloads and membership links together', () => {
    const poll = vi.fn<Parameters<typeof pollMedia>[0]['poll']>(() => ({ destroy: vi.fn() }));
    pollMedia({ poll }, 'library')();
    expect(poll.mock.lastCall![1].only).toEqual([
        'tracks',
        'playlistsByTrack',
        'mediaBusy',
        'downloadingVideo',
        'downloadFailures',
    ]);
});
