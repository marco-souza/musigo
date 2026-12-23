import { router } from '@inertiajs/react';
import { useEffect, useReducer, useRef } from 'react';
import { closedSearch, scheduleSearch, searchReducer, type SearchResult } from '@/services/search';

export function useOmniSearch(context: string) {
    const [state, dispatch] = useReducer(searchReducer, closedSearch);
    const input = useRef<HTMLInputElement>(null);
    const previous = useRef<HTMLElement | null>(null);
    const mac = typeof navigator !== 'undefined' && navigator.platform.startsWith('Mac');

    useEffect(() => {
        function shortcut(event: KeyboardEvent) {
            if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey) return;
            const shortcutKey = mac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
            if (!shortcutKey || event.key.toLowerCase() !== 'k') return;
            const target = document.activeElement;
            if (document.querySelector('dialog[open], [aria-modal="true"]')) return;
            if (
                target !== input.current &&
                target instanceof HTMLElement &&
                (target.isContentEditable || target.matches('textarea, input:not([type="range"]), [role="textbox"]'))
            )
                return;
            event.preventDefault();
            input.current?.focus();
        }
        document.addEventListener('keydown', shortcut);
        const unsubscribe = router.on('start', ({ detail }) => {
            // Partial reloads poll the visible playlist without leaving it.
            if (!detail.visit.only.length) input.current?.blur();
        });
        return () => {
            document.removeEventListener('keydown', shortcut);
            unsubscribe();
        };
    }, [mac]);

    useEffect(() => {
        if (state.status === 'loading') return scheduleSearch(state.query, context, dispatch);
    }, [state.status, state.query, context]);

    function dismiss() {
        input.current?.blur();
        previous.current?.focus({ preventScroll: true });
    }

    function select(result: SearchResult) {
        input.current?.blur();
        const path = result.playlist_id ? `/playlists/${result.playlist_id}` : '/library';
        if (result.kind === 'playlist') {
            router.visit(path);
            return;
        }
        function focusTrack() {
            if (location.pathname !== path) return;
            const row = document.querySelector<HTMLElement>(`main [data-track-id="${result.id}"]`);
            row?.focus({ preventScroll: true });
            row?.scrollIntoView({ block: 'center' });
        }
        if (location.pathname === path) focusTrack();
        else router.visit(path, { onSuccess: focusTrack });
    }

    return { state, dispatch, input, previous, mac, dismiss, select };
}
