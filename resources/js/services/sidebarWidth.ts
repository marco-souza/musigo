export const sidebar = { min: 224, max: 448, default: 320, key: 'musigo.sidebarWidth' };

type State = { width: number; drag?: { x: number; width: number } };
type Action =
    | { type: 'start'; x: number }
    | { type: 'move'; x: number }
    | { type: 'finish' | 'cancel' }
    | { type: 'resize'; width: number };

export function initialSidebar(): State {
    try {
        const width = Number(localStorage.getItem(sidebar.key));
        if (Number.isInteger(width) && width >= sidebar.min && width <= sidebar.max) return { width };
    } catch {
        // Storage may be unavailable in a private window.
    }
    return { width: sidebar.default };
}

function bounded(width: number) {
    return Math.max(sidebar.min, Math.min(sidebar.max, Math.round(width)));
}

export function resizeSidebar(state: State, action: Action): State {
    const { drag, width } = state;
    switch (action.type) {
        case 'start':
            return { width, drag: { x: action.x, width } };
        case 'move':
            return drag ? { drag, width: bounded(drag.width + action.x - drag.x) } : state;
        case 'finish':
            return { width };
        case 'cancel':
            return { width: drag?.width ?? width };
        case 'resize':
            return { width: bounded(action.width) };
    }
}
