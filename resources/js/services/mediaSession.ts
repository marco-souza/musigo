const supportedActions = ['play', 'pause', 'previoustrack', 'nexttrack'] as const;
type Action = (typeof supportedActions)[number];
export type MediaActions = Record<Action, () => void>;

export function bindMediaActions(
    session: Pick<MediaSession, 'setActionHandler' | 'playbackState'> | undefined,
    actions: MediaActions,
) {
    if (!session) return;
    const registered: Action[] = [];
    for (const action of supportedActions) {
        try {
            session.setActionHandler(action, actions[action]);
            registered.push(action);
        } catch {
            // Individual actions can be unavailable even when Media Session exists.
        }
    }
    return () => {
        for (const action of registered) session.setActionHandler(action, null);
        session.playbackState = 'none';
    };
}
