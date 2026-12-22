import { useLayoutEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import type { QueueEntry } from '@/services/playbackQueue';

export function useQueueReorder(upcoming: QueueEntry[], open: boolean, onMove: (key: number, to: number) => void) {
    const scroller = useRef<HTMLDivElement>(null);
    const cancel = useRef<(() => void) | null>(null);
    const dragged = useRef(false);
    const restoreFocus = useRef<HTMLButtonElement | null>(null);

    // The browser decides whether a swipe can be canceled at touch start, before the hold timer fires.
    useLayoutEffect(() => {
        const panel = scroller.current;
        if (!panel) return;
        function onTouchMove(event: TouchEvent) {
            if (cancel.current && dragged.current && event.cancelable) event.preventDefault();
        }
        panel.addEventListener('touchmove', onTouchMove, { passive: false });
        return () => panel.removeEventListener('touchmove', onTouchMove);
    }, [open]);

    useLayoutEffect(() => {
        const button = restoreFocus.current;
        restoreFocus.current = null;
        button?.focus({ preventScroll: true });
        button?.scrollIntoView({ block: 'nearest' });
        // A new queue snapshot (including auto-advance) invalidates the drop position.
        return () => cancel.current?.();
    }, [upcoming, open]);

    function move(from: number, to: number, button: HTMLButtonElement) {
        if (!upcoming[to] || from === to) return;
        restoreFocus.current = button;
        onMove(upcoming[from].key, to);
    }

    function cancelDrag() {
        if (!cancel.current) return false;
        cancel.current();
        return true;
    }

    function startDrag(event: ReactPointerEvent<HTMLLIElement>, from: number) {
        if (!event.isPrimary || event.button !== 0 || cancel.current) return;
        dragged.current = false;
        const { currentTarget: row, pointerId, clientX, clientY } = event;
        const play = row.querySelector('button');
        const panel = scroller.current;
        if (!play || !panel || upcoming.length < 2 || (event.target as Element).closest('[data-queue-remove]')) return;

        play.setPointerCapture(pointerId);
        const controller = new AbortController();
        const { signal } = controller;
        let marker: HTMLLIElement | null = null;
        let frame = 0;
        const begin = () => {
            dragged.current = true;
            row.dataset.dragging = 'true';
            play.focus({ preventScroll: true });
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
            const step = y < top + 24 ? -6 : y > bottom - 24 ? 6 : 0;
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
            if (play.hasPointerCapture(pointerId)) play.releasePointerCapture(pointerId);
        };
        play.addEventListener(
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
        play.addEventListener(
            'pointerup',
            (pointer: PointerEvent) => {
                if (pointer.pointerId !== pointerId) return;
                const target = dragged.current && targetAt(pointer.clientX, pointer.clientY);
                cancelDrag();
                if (target) move(from, Number(target.dataset.index), play);
            },
            { signal },
        );
        play.addEventListener('lostpointercapture', cancelDrag, { signal });
        window.addEventListener('blur', cancelDrag, { signal });
    }

    return { scroller, startDrag, cancelDrag, dragged, move };
}
