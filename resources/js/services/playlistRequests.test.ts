import { expect, test, vi } from 'vite-plus/test';
import { pollPlaylist } from '@/services/playlistRequests';

test.each([true, false])('stopping playlist polling cancels only a pending request (pending: %s)', (pending) => {
    const destroy = vi.fn();
    type Poll = Parameters<typeof pollPlaylist>[0]['poll'];
    const poll = vi.fn<Poll>(() => ({ destroy }));
    const stop = pollPlaylist({ poll });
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
