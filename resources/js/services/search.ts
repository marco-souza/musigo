export type SearchResult = {
    kind: 'playlist' | 'track';
    id: number;
    title: string;
    playlist_id: number;
    destination: string;
    playable: boolean;
};

type State = {
    query: string;
    status: 'closed' | 'hint' | 'composing' | 'loading' | 'ready' | 'error';
    results: SearchResult[];
    active: number;
};

type Action =
    | { type: 'edit'; query: string; composing?: boolean }
    | { type: 'close' }
    | { type: 'move'; delta: number }
    | { type: 'resolved'; results?: SearchResult[] };

export const closedSearch: State = { query: '', status: 'closed', results: [], active: 0 };

export function searchReducer(state: State, action: Action): State {
    switch (action.type) {
        case 'close':
            return closedSearch;
        case 'edit': {
            const valid = /[\p{L}\p{Nd}].*[\p{L}\p{Nd}]/su.test(action.query);
            return {
                ...closedSearch,
                query: action.query,
                status: action.composing ? 'composing' : valid ? 'loading' : 'hint',
            };
        }
        case 'move':
            return { ...state, active: Math.max(0, Math.min(state.active + action.delta, state.results.length - 1)) };
        case 'resolved':
            if (state.status !== 'loading') return state;
            return { ...state, status: action.results ? 'ready' : 'error', results: action.results ?? [] };
    }
}

export function scheduleSearch(query: string, context: string, dispatch: (action: Action) => void) {
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(async () => {
        const params = new URLSearchParams(context);
        params.set('q', query.trim());
        let results: SearchResult[] | undefined;
        try {
            const response = await fetch(`/search?${params}`, { signal, headers: { Accept: 'application/json' } });
            if (response.ok) results = (await response.json()) as SearchResult[];
        } catch {
            // Network and JSON errors share the same retry action.
        }
        if (!signal.aborted) dispatch({ type: 'resolved', results });
    }, 200);
    return () => {
        clearTimeout(timer);
        controller.abort();
    };
}
