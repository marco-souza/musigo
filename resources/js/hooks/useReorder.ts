import {
    useLayoutEffect,
    useRef,
    type KeyboardEvent,
    type MouseEvent,
    type PointerEvent as ReactPointerEvent,
} from 'react';

export function useReorder(items: readonly unknown[], enabled: boolean, onMove: (from: number, to: number) => void) {
    const list = useRef<HTMLOListElement>(null);
    const movable = enabled && items.length > 1;
    const cancel = useRef<(() => void) | null>(null);
    const dragged = useRef(false);
    const restoreFocus = useRef<HTMLElement | null>(null);

    // The browser decides whether a swipe can be canceled at touch start, before the hold timer fires.
    useLayoutEffect(() => {
        const panel = list.current;
        if (!panel || !movable) return;
        function onTouchMove(event: TouchEvent) {
            if (cancel.current && dragged.current && event.cancelable) event.preventDefault();
        }
        panel.addEventListener('touchmove', onTouchMove, { passive: false });
        return () => panel.removeEventListener('touchmove', onTouchMove);
    }, [movable]);

    // A new list snapshot (including playback advancing) invalidates the drop position.
    useLayoutEffect(() => () => cancel.current?.(), [items, movable]);

    useLayoutEffect(() => {
        const target = restoreFocus.current;
        restoreFocus.current = null;
        if (!target?.isConnected || (document.activeElement !== target && document.activeElement !== document.body))
            return;
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'nearest' });
    }, [items]);

    function move(from: number, to: number, target: HTMLElement) {
        if (!movable || to < 0 || to >= items.length || from === to) return;
        restoreFocus.current = target;
        onMove(from, to);
    }

    function cancelDrag() {
        cancel.current?.();
    }

    function startDrag(event: ReactPointerEvent<HTMLLIElement>, from: number) {
        if (!event.isPrimary || event.button !== 0 || cancel.current) return;
        dragged.current = false;
        const { currentTarget: row, pointerId, clientX, clientY } = event;
        const handle = row.querySelector<HTMLElement>('[data-reorder-focus]') ?? row;
        const control = (event.target as Element).closest('button, input, a, [popover]');
        const panel = row.closest<HTMLElement>('[data-reorder-scroll], [scroll-region]');
        if (!movable || !panel || (control && control !== handle)) return;

        handle.setPointerCapture(pointerId);
        const controller = new AbortController();
        const { signal } = controller;
        let marker: HTMLLIElement | null = null;
        let frame = 0;
        const begin = () => {
            dragged.current = true;
            row.dataset.dragging = 'true';
            handle.focus({ preventScroll: true });
        };
        const touch = event.pointerType === 'touch';
        const hold = touch ? window.setTimeout(begin, 300) : undefined;

        const targetAt = (x: number, y: number) => {
            const target = document.elementFromPoint(x, y)?.closest('li');
            return target && target !== row && target.parentElement === row.parentElement ? target : null;
        };
        const preview = (x: number, y: number) => {
            cancelAnimationFrame(frame);
            if (marker) delete marker.dataset.drop;
            marker = targetAt(x, y);
            if (marker) marker.dataset.drop = Number(marker.dataset.index) < from ? 'before' : 'after';

            const { top, bottom, left, right } = panel.getBoundingClientRect();
            if (x < left || x > right || y < top || y > bottom) return;
            const edge = Math.min(24, panel.clientHeight / 8);
            const step = y < top + edge ? -6 : y > bottom - edge ? 6 : 0;
            if (!step) return;
            const previous = panel.scrollTop;
            panel.scrollTop += step;
            if (panel.scrollTop !== previous) frame = requestAnimationFrame(() => preview(x, y));
        };

        cancel.current = () => {
            cancel.current = null;
            controller.abort();
            clearTimeout(hold);
            cancelAnimationFrame(frame);
            delete row.dataset.dragging;
            if (marker) delete marker.dataset.drop;
            if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
        };
        window.addEventListener(
            'keydown',
            (key) => {
                if (key.key !== 'Escape') return;
                key.preventDefault();
                key.stopPropagation();
                cancelDrag();
            },
            { capture: true, signal },
        );
        handle.addEventListener(
            'pointermove',
            (pointer: PointerEvent) => {
                if (pointer.pointerId !== pointerId) return;
                const { clientX: x, clientY: y } = pointer;
                if (!dragged.current) {
                    if (Math.hypot(x - clientX, y - clientY) < 6) return;
                    if (touch) return cancelDrag();
                    begin();
                }
                preview(x, y);
            },
            { signal },
        );
        handle.addEventListener(
            'pointerup',
            (pointer: PointerEvent) => {
                if (pointer.pointerId !== pointerId) return;
                const target = dragged.current && targetAt(pointer.clientX, pointer.clientY);
                cancelDrag();
                if (target) move(from, Number(target.dataset.index), handle);
            },
            { signal },
        );
        handle.addEventListener('lostpointercapture', cancelDrag, { signal });
        window.addEventListener('blur', cancelDrag, { signal });
    }

    function rowProps(index: number) {
        return {
            'data-index': index,
            'data-reorder': movable || undefined,
            onPointerDown: (event: ReactPointerEvent<HTMLLIElement>) => startDrag(event, index),
            onDragStart: (event: MouseEvent) => event.preventDefault(),
            onClickCapture: (event: MouseEvent) => {
                if (!event.detail || !dragged.current) return;
                event.preventDefault();
                event.stopPropagation();
            },
        };
    }

    function controls(index: number, description?: string) {
        if (!movable) return { 'aria-description': description };
        return {
            'aria-keyshortcuts': 'Alt+ArrowUp Alt+ArrowDown',
            'aria-description': `${description ? `${description}. ` : ''}Drag or use Alt plus Up or Down to reorder.`,
            onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
                if (!event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
                event.preventDefault();
                move(index, index + (event.key === 'ArrowUp' ? -1 : 1), event.target as HTMLElement);
            },
        };
    }

    return { list, movable, rowProps, controls };
}
