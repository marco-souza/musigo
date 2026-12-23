import { useEffect, useId } from 'react';
import Icon from '@/components/Icon';
import { SaveTrackButton } from '@/components/PlaylistPicker';
import { useOmniSearch } from '@/hooks/useOmniSearch';
import { usePlaylistPicker } from '@/hooks/usePlaylistPicker';

export default function OmniSearch({ context }: { context: string }) {
    const { state, dispatch, input, previous, mac, dismiss, select } = useOmniSearch(context);
    const { status, query, results, active } = state;
    const { open: save, picker } = usePlaylistPicker(input);
    const open = status !== 'closed';
    const current = results[active];
    const listId = useId();
    const activeId = current ? `${listId}-${active}` : undefined;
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
        <div className="z-10 w-full min-w-0 max-w-xl justify-self-center @min-[38rem]:relative">
            <label className="flex h-11 cursor-text items-center gap-2 rounded-lg border border-line bg-surface px-2 text-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-action lg:h-10 lg:rounded-full lg:ps-4 lg:pe-0">
                <span className="shrink-0 lg:order-last lg:grid lg:h-full lg:w-14 lg:place-items-center lg:rounded-e-full lg:border-s lg:border-line lg:bg-raised">
                    <Icon name="search" className="size-4 lg:size-5" />
                </span>
                <input
                    ref={input}
                    role="combobox"
                    aria-label="Search Musigo"
                    aria-autocomplete="list"
                    aria-expanded={open}
                    aria-controls={open ? listId : undefined}
                    aria-activedescendant={activeId}
                    aria-keyshortcuts={`${mac ? 'Meta+K' : 'Control+K'}${current?.playable ? ' Alt+Enter' : ''}`}
                    aria-description={current?.playable ? 'Alt+Enter to add to playlists.' : undefined}
                    placeholder="Search Musigo"
                    autoComplete="off"
                    spellCheck={false}
                    className="h-full min-w-0 flex-1 text-base text-ink outline-none placeholder:text-muted sm:text-sm"
                    value={query}
                    onFocus={(event) => {
                        if (open) return;
                        previous.current = event.relatedTarget instanceof HTMLElement ? event.relatedTarget : null;
                        dispatch({ type: 'edit', query: '' });
                    }}
                    onBlur={(event) => {
                        if (!picker || !event.relatedTarget?.closest('dialog')) dispatch({ type: 'close' });
                    }}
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
                            else if (event.altKey && current?.playable) save(current);
                            else if (current) select(current);
                        }
                    }}
                />
                <kbd
                    aria-hidden="true"
                    className="hidden shrink-0 rounded border border-line/60 px-1.5 py-0.5 font-sans text-xs @min-[38rem]:[@media(pointer:fine)]:inline"
                >
                    {mac ? '⌘K' : 'Ctrl+K'}
                </kbd>
            </label>
            <div role="status" className="sr-only">
                {message}
            </div>
            {open && (
                <div
                    className="absolute inset-x-3 top-[3.25rem] mt-2 max-h-[max(4rem,min(24rem,calc(100cqh-19rem)))] overflow-y-auto overscroll-contain rounded-lg border border-line bg-surface p-1 shadow-xl sm:inset-x-6 lg:max-h-[min(24rem,calc(100cqh-9rem))] @min-[38rem]:inset-x-0 @min-[38rem]:top-full"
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
                            <li key={`${result.kind}-${result.id}`} role="presentation" className="flex items-center">
                                <div
                                    id={`${listId}-${index}`}
                                    role="option"
                                    aria-selected={index === active}
                                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded border-s-2 border-transparent px-3 py-2 hover:bg-raised aria-selected:border-action aria-selected:bg-raised"
                                    onClick={() => select(result)}
                                >
                                    <Icon name={result.kind === 'playlist' ? 'playlists' : 'music'} />
                                    <div className="grid min-w-0 gap-1 wrap-anywhere">
                                        <span className="font-medium">{result.title}</span>
                                        <span className="text-xs text-muted">
                                            {result.kind === 'track' && 'Track · '}
                                            {result.destination}
                                        </span>
                                        {index === active && result.playable && (
                                            <span className="text-xs text-muted">Alt+Enter · Add to playlists</span>
                                        )}
                                    </div>
                                </div>
                                {result.playable && <SaveTrackButton track={result} open={save} search />}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {picker}
        </div>
    );
}
