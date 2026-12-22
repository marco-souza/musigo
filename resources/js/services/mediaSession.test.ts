import { expect, test, vi } from 'vite-plus/test';
import { bindMediaActions } from '@/services/mediaSession';

function fixture(unsupported?: MediaSessionAction) {
    const actions = { play: vi.fn(), pause: vi.fn(), previoustrack: vi.fn(), nexttrack: vi.fn() };
    const handlers = new Map<MediaSessionAction, MediaSessionActionHandler>();
    const session = {
        playbackState: 'playing' as const,
        setActionHandler: vi.fn((action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
            if (action === unsupported) throw new DOMException('Unavailable', 'NotSupportedError');
            if (handler) handlers.set(action, handler);
            else handlers.delete(action);
        }),
    };
    return { actions, handlers, session };
}

test('delivers each media action to its player command and removes handlers on teardown', () => {
    const { actions, handlers, session } = fixture();
    const unbind = bindMediaActions(session, actions);
    expect([...handlers.keys()]).toEqual(['play', 'pause', 'previoustrack', 'nexttrack']);
    for (const [action, handler] of handlers) handler({ action });
    for (const command of Object.values(actions)) expect(command).toHaveBeenCalledOnce();

    unbind?.();
    expect(handlers.size).toBe(0);
    expect(session.playbackState).toBe('none');
});

test('works without Media Session and skips an unsupported action without dropping the others', () => {
    const { actions, handlers, session } = fixture('previoustrack');
    expect(bindMediaActions(undefined, actions)).toBeUndefined();
    const unbind = bindMediaActions(session, actions);
    expect([...handlers.keys()]).toEqual(['play', 'pause', 'nexttrack']);
    handlers.get('nexttrack')?.({ action: 'nexttrack' });
    expect(actions.nexttrack).toHaveBeenCalledOnce();

    unbind?.();
    expect(handlers.size).toBe(0);
    expect(session.setActionHandler).not.toHaveBeenCalledWith('previoustrack', null);
});
