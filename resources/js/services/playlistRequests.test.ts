import { expect, test, vi } from 'vite-plus/test';
import { pollPlaylist, requestDeletePreview } from '@/services/playlistRequests';

type Reload = Parameters<typeof requestDeletePreview>[0]['reload'];

function load(playlistId: number, onResult = vi.fn()) {
    const controller = new AbortController();
    const reload = vi.fn<Reload>();
    requestDeletePreview({ reload }, playlistId, controller.signal, onResult);
    const options = reload.mock.lastCall![0];
    const cancel = vi.fn();
    options.onCancelToken({ cancel });
    return { controller, onResult, options, cancel };
}

const preview = { title: 'Playlist', files: [], confirmation: 'snapshot', problem: '' };

function respond({ options }: ReturnType<typeof load>, playlistId: number) {
    options.onSuccess({ props: { playlist: { id: playlistId }, deletion: preview } });
    options.onFinish();
}

test('a closed or superseded preview cancels its visit and ignores late callbacks', () => {
    const onResult = vi.fn();
    const stale = load(1, onResult);
    stale.controller.abort();
    const current = load(1, onResult);
    respond(stale, 1);
    expect(stale.cancel).toHaveBeenCalledOnce();
    expect(onResult).not.toHaveBeenCalled();
    respond(current, 1);
    expect(onResult).toHaveBeenCalledExactlyOnceWith(preview);
    current.controller.abort();
    expect(current.cancel).not.toHaveBeenCalled();
});

test('a response from another playlist cannot populate the active confirmation', () => {
    const visit = load(2);
    respond(visit, 1);
    expect(visit.onResult).toHaveBeenCalledExactlyOnceWith(undefined);
});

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
