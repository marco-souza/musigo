import { afterEach, expect, test, vi } from 'vite-plus/test';
import { closedSearch, scheduleSearch, searchReducer, type SearchResult } from '@/services/search';

const result: SearchResult = {
    id: 2,
    title: 'Mix',
    kind: 'playlist',
    destination: 'Local playlist',
    playlist_id: 2,
    playable: false,
};

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

test('edits clear options immediately, require two Unicode letters or digits and wait for composition', () => {
    const loading = searchReducer(closedSearch, { type: 'edit', query: 'U2' });
    expect(loading.status).toBe('loading');
    const ready = searchReducer(loading, { type: 'resolved', results: [result, { ...result, id: 3 }] });
    expect(ready.active).toBe(0);
    const moved = searchReducer(ready, { type: 'move', delta: 1 });
    expect(moved.active).toBe(1);
    expect(searchReducer(moved, { type: 'move', delta: 1 }).active).toBe(1);
    for (const query of ['', ' m%_ ', '東', '🙂9']) {
        expect(searchReducer(moved, { type: 'edit', query })).toMatchObject({ status: 'hint', results: [] });
    }
    expect(searchReducer(moved, { type: 'edit', query: '東京', composing: true }).status).toBe('composing');
    expect(searchReducer(moved, { type: 'edit', query: '東京' })).toMatchObject({
        status: 'loading',
        results: [],
        active: 0,
    });
    expect(searchReducer(moved, { type: 'close' })).toEqual(closedSearch);
});

test('only the last edit searches after 200 ms and late responses cannot overwrite a newer list', async () => {
    vi.useFakeTimers();
    const pending = Promise.withResolvers<Response>();
    const get = vi
        .fn<typeof fetch>()
        .mockReturnValueOnce(pending.promise)
        .mockResolvedValueOnce(Response.json([result]));
    vi.stubGlobal('fetch', get);
    const dispatch = vi.fn();
    const cancel = scheduleSearch('mi', '', dispatch);
    await vi.advanceTimersByTimeAsync(150);
    cancel();
    const abort = scheduleSearch('  mix%_  ', 'playlist_id=8', dispatch);
    await vi.advanceTimersByTimeAsync(199);
    expect(get).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(get).toHaveBeenCalledExactlyOnceWith('/search?playlist_id=8&q=mix%25_', expect.anything());
    abort();
    expect(get.mock.calls[0][1]?.signal?.aborted).toBe(true);
    scheduleSearch('mix', 'page=library', dispatch);
    await vi.advanceTimersByTimeAsync(200);
    pending.resolve(Response.json([]));
    await vi.runAllTimersAsync();
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: 'resolved', results: [result] });
});

test('failure can be retried and an empty response is not an error', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
        'fetch',
        vi
            .fn()
            .mockResolvedValueOnce(new Response(null, { status: 500 }))
            .mockResolvedValueOnce(Response.json([])),
    );
    let state = closedSearch;
    for (const expected of ['error', 'ready']) {
        state = searchReducer(state, { type: 'edit', query: 'mi' });
        scheduleSearch(state.query, '', (action) => {
            state = searchReducer(state, action);
        });
        await vi.advanceTimersByTimeAsync(200);
        expect(state.status).toBe(expected);
        expect(state.results).toEqual([]);
    }
});
