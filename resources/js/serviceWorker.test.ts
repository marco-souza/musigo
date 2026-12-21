import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, test, vi } from 'vite-plus/test';

test('only a failed launch navigation uses the cached recovery page', async () => {
    const scope = 'http://127.0.0.1:8000/';
    const listeners: Record<string, (event: object) => void> = {};
    const add = vi.fn();
    const match = vi.fn().mockResolvedValue('recovery');
    const fetch = vi.fn().mockRejectedValueOnce(new TypeError('unreachable')).mockResolvedValue({ status: 500 });
    runInNewContext(readFileSync('public/sw.js', 'utf8'), {
        self: {
            registration: { scope },
            addEventListener: (name: string, handler: (event: object) => void) => (listeners[name] = handler),
        },
        caches: { open: () => Promise.resolve({ add }), match },
        fetch,
    });

    const waitUntil = vi.fn();
    listeners.install({ waitUntil });
    await waitUntil.mock.calls[0][0];
    expect(add.mock.calls).toEqual([['/offline.html']]);

    const respondWith = vi.fn();
    const launch = { mode: 'navigate', method: 'GET', url: scope };
    for (const request of [
        { ...launch, mode: 'cors' },
        { ...launch, method: 'POST' },
        { ...launch, url: `${scope}tracks/1/audio` },
    ]) {
        listeners.fetch({ request, respondWith });
    }
    expect(respondWith).not.toHaveBeenCalled();

    listeners.fetch({ request: launch, respondWith });
    await expect(respondWith.mock.calls[0][0]).resolves.toBe('recovery');
    listeners.fetch({ request: launch, respondWith });
    await expect(respondWith.mock.calls[1][0]).resolves.toEqual({ status: 500 });
    expect(match).toHaveBeenCalledTimes(1);
});
