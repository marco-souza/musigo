import { useEffect, useId } from 'react';
import Icon from '@/components/Icon';
import { useOmniSearch } from '@/hooks/useOmniSearch';

export default function OmniSearch({ context }: { context: string }) {
    const { state, dispatch, input, previous, mac, dismiss, select } = useOmniSearch(context);
    const { status, query, results, active } = state;
    const open = status !== 'closed';
    const listId = useId();
    const activeId = results[active] ? `${listId}-${active}` : undefined;
    const message = {
        closed: '',
        composing: '',
        hint: 'Enter at least two letters or digits.',
        loading: 'Searching…',
        ready: results.length ? `${results.length} ${results.length === 1 ? 'result' : 'results'}` : 'No matches.',
        error: 'Search failed. Press Enter to retry.',
    }[status];

    useEffect(() => {
        if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
    }, [activeId]);

    function retry() {
        dispatch({ type: 'edit', query });
    }

    return (
        <header className="relative z-10 shrink-0 border-b border-line/30 bg-canvas px-4 py-2 sm:px-8 lg:py-3">
            <div className="relative mx-auto lg:w-3/4">
                <label className="flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-action">
                    <Icon name="search" className="size-5" />
                    <input
                        ref={input}
                        role="combobox"
                        aria-label="Search Musigo"
                        aria-autocomplete="list"
                        aria-expanded={open}
                        aria-controls={open ? listId : undefined}
                        aria-activedescendant={activeId}
                        aria-keyshortcuts={mac ? 'Meta+K' : 'Control+K'}
                        placeholder="Search Musigo"
                        autoComplete="off"
                        spellCheck={false}
                        className="h-full min-w-0 flex-1 text-base text-ink outline-none placeholder:text-muted sm:text-sm"
                        value={query}
                        onFocus={(event) => {
                            previous.current = event.relatedTarget instanceof HTMLElement ? event.relatedTarget : null;
                            dispatch({ type: 'edit', query: '' });
                        }}
                        onBlur={() => dispatch({ type: 'close' })}
                        onChange={(event) =>
                            dispatch({
                                type: 'edit',
                                query: event.target.value,
                                composing: (event.nativeEvent as InputEvent).isComposing,
                            })
                        }
                        onCompositionStart={() => dispatch({ type: 'edit', query, composing: true })}
                        onCompositionEnd={(event) => dispatch({ type: 'edit', query: event.currentTarget.value })}
                        onKeyDown={(event) => {
                            if (event.nativeEvent.isComposing || status === 'composing') return;
                            if (event.key === 'Escape') {
                                event.preventDefault();
                                dismiss();
                            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                                event.preventDefault();
                                dispatch({ type: 'move', delta: event.key === 'ArrowDown' ? 1 : -1 });
                            } else if (event.key === 'Enter') {
                                event.preventDefault();
                                if (status === 'error') retry();
                                else if (results[active]) select(results[active]);
                            }
                        }}
                    />
                    <kbd aria-hidden="true" className="rounded border border-line/60 px-1.5 py-0.5 font-sans text-xs">
                        {mac ? '⌘K' : 'Ctrl+K'}
                    </kbd>
                </label>
                <div role="status" className="sr-only">
                    {message}
                </div>
                {open && (
                    <div
                        className="absolute inset-x-0 top-full mt-2 max-h-[min(24rem,calc(100dvh-9rem))] overflow-y-auto overscroll-contain rounded-lg border border-line bg-surface p-1 shadow-xl"
                        onMouseDown={(event) => event.preventDefault()}
                    >
                        {!results.length && (
                            <div className="flex items-center justify-between gap-2 px-3 py-2 text-muted">
                                {message}
                                {status === 'error' && (
                                    <button type="button" tabIndex={-1} onClick={retry} className="toolbar-action">
                                        Retry
                                    </button>
                                )}
                            </div>
                        )}
                        <ul id={listId} role="listbox" aria-label="Search results">
                            {results.map((result, index) => (
                                <li
                                    key={`${result.kind}-${result.id}`}
                                    id={`${listId}-${index}`}
                                    role="option"
                                    aria-selected={index === active}
                                    className="flex cursor-pointer items-center gap-3 rounded border-s-2 border-transparent px-3 py-2 hover:bg-raised aria-selected:border-action aria-selected:bg-raised"
                                    onClick={() => select(result)}
                                >
                                    <Icon name={result.kind === 'playlist' ? 'playlists' : 'music'} />
                                    <div className="grid min-w-0 gap-1 wrap-anywhere">
                                        <span className="font-medium">{result.title}</span>
                                        <span className="text-xs text-muted">
                                            {result.kind === 'track' && 'Track · '}
                                            {result.destination}
                                        </span>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </header>
    );
}
