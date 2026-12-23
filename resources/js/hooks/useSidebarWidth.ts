import { useEffect, useReducer, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { initialSidebar, resizeSidebar, sidebar } from '@/services/sidebarWidth';

export function useSidebarWidth() {
    const [{ width, drag }, dispatch] = useReducer(resizeSidebar, undefined, initialSidebar);
    const committed = drag?.width ?? width;
    const saved = useRef(committed);
    useEffect(() => {
        if (saved.current === committed) return;
        saved.current = committed;
        try {
            localStorage.setItem(sidebar.key, String(committed));
        } catch {
            // Keep resizing available for this session even when storage is blocked.
        }
    }, [committed]);

    function onKeyDown(event: KeyboardEvent) {
        if (event.key === 'Escape' && drag) {
            event.preventDefault();
            dispatch({ type: 'cancel' });
            return;
        }
        const widths: Record<string, number> = {
            ArrowLeft: width - 8,
            ArrowRight: width + 8,
            Home: sidebar.min,
            End: sidebar.max,
            Enter: sidebar.default,
        };
        if (drag || !Object.hasOwn(widths, event.key)) return;
        event.preventDefault();
        dispatch({ type: 'resize', width: widths[event.key] });
    }

    return {
        width,
        divider: {
            'aria-valuemin': sidebar.min,
            'aria-valuemax': sidebar.max,
            'aria-valuenow': width,
            'aria-valuetext': `${width} pixels`,
            'data-dragging': !!drag || undefined,
            onKeyDown,
            onDoubleClick: () => dispatch({ type: 'resize', width: sidebar.default }),
            onPointerDown(event: PointerEvent<HTMLElement>) {
                if (!event.isPrimary || event.button !== 0) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                dispatch({ type: 'start', x: event.clientX });
            },
            onPointerMove(event: PointerEvent<HTMLElement>) {
                if (event.currentTarget.hasPointerCapture(event.pointerId))
                    dispatch({ type: 'move', x: event.clientX });
            },
            onPointerUp: () => dispatch({ type: 'finish' }),
            onLostPointerCapture: () => dispatch({ type: 'cancel' }),
        },
    };
}
