import { afterEach, expect, test, vi } from 'vite-plus/test';
import { initialSidebar, resizeSidebar } from '@/services/sidebarWidth';

afterEach(() => vi.unstubAllGlobals());

test('uses a valid saved sidebar width and falls back if storage is unavailable or invalid', () => {
    const getItem = vi
        .fn()
        .mockReturnValueOnce('304')
        .mockReturnValueOnce('9000')
        .mockImplementation(() => {
            throw new Error('Storage blocked');
        });
    vi.stubGlobal('localStorage', { getItem });
    expect(initialSidebar().width).toBe(304);
    expect(initialSidebar().width).toBe(320);
    expect(initialSidebar().width).toBe(320);
});

test('measures from the grab point, limits both edges and distinguishes cancel from release', () => {
    const start = resizeSidebar({ width: 320 }, { type: 'start', x: 316 });
    const moved = resizeSidebar(start, { type: 'move', x: 360 });
    expect(moved.width).toBe(364);
    expect(resizeSidebar(moved, { type: 'move', x: 40 }).width).toBe(224);
    expect(resizeSidebar(moved, { type: 'move', x: 900 }).width).toBe(448);
    expect(resizeSidebar(moved, { type: 'cancel' })).toEqual({ width: 320 });
    expect(resizeSidebar(moved, { type: 'finish' })).toEqual({ width: 364 });
});
