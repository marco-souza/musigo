import { useEffect, useId, useRef } from 'react';
import Artwork from '@/components/Artwork';
import Icon from '@/components/Icon';
import { useDestinations } from '@/hooks/useDestinations';
import type { Track } from '@/types/library';

type Selection = Pick<Track, 'id' | 'title'>;

export function SaveTrackButton({
    track,
    open,
    disabled = false,
    search = false,
}: {
    track: Selection;
    open: (track: Selection) => void;
    disabled?: boolean;
    search?: boolean;
}) {
    return (
        <button
            type="button"
            title={search ? 'Add to playlists (Alt+Enter)' : 'Add to playlists'}
            aria-label={`Add to playlists: ${track.title}`}
            aria-haspopup="dialog"
            tabIndex={search ? -1 : undefined}
            disabled={disabled}
            className="playback-action size-11 shrink-0 border-0 focus-visible:-outline-offset-2"
            onClick={(event) => {
                if (!search) event.currentTarget.focus({ preventScroll: true });
                open(track);
            }}
        >
            <Icon name="bookmark" className="size-5" />
        </button>
    );
}

export default function PlaylistPicker({ track, onClose }: { track: Selection; onClose: () => void }) {
    const dialog = useRef<HTMLDialogElement>(null);
    const name = useRef<HTMLInputElement>(null);
    const newPlaylist = useRef<HTMLButtonElement>(null);
    const id = useId();
    const { playlists, creating, busy, error, notice, request, showForm } = useDestinations(track.id);
    useEffect(() => dialog.current?.showModal(), []);
    useEffect(() => {
        if (creating) name.current?.focus();
        else newPlaylist.current?.focus();
    }, [creating]);

    return (
        <dialog
            ref={dialog}
            aria-labelledby={id}
            onClose={(event) => {
                // The picker can sit inside Add tracks. Only close the top dialog.
                event.stopPropagation();
                onClose();
            }}
            onKeyDown={(event) => event.stopPropagation()}
            onCancel={(event) => {
                event.stopPropagation();
                if (busy && playlists) event.preventDefault();
            }}
            className="m-auto max-h-[calc(100dvh-1rem)] w-[min(24rem,calc(100%-1rem))] max-w-none flex-col gap-3 overflow-y-auto rounded-xl border border-line bg-surface p-4 text-ink open:flex backdrop:bg-black/70"
        >
            <div className="flex shrink-0 items-start justify-between gap-2">
                <div className="min-w-0">
                    <h2 id={id} className="text-lg font-semibold">
                        {creating ? 'New playlist' : 'Add to playlists'}
                    </h2>
                    <p className="line-clamp-2 wrap-anywhere text-muted">{track.title}</p>
                </div>
                <button
                    type="button"
                    className="playback-action size-11 shrink-0"
                    aria-label="Close"
                    disabled={busy && !!playlists}
                    onClick={() => dialog.current?.close()}
                >
                    <Icon name="close" />
                </button>
            </div>
            <span role="status" className="sr-only">
                {busy && playlists ? 'Saving…' : notice}
            </span>
            {creating ? (
                <form
                    className="grid gap-3"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (name.current) void request({ title: name.current.value });
                    }}
                >
                    <label className="grid gap-2 font-medium">
                        Playlist name
                        <input
                            ref={name}
                            name="title"
                            required
                            maxLength={255}
                            autoComplete="off"
                            readOnly={busy}
                            aria-invalid={!!error}
                            aria-describedby={error ? `${id}-error` : undefined}
                            className="min-h-11 min-w-0 rounded-lg border border-line bg-canvas px-3 text-base aria-invalid:border-error"
                        />
                    </label>
                    <div className="flex flex-wrap justify-end gap-2">
                        <button
                            type="button"
                            className="secondary-action min-h-11"
                            disabled={busy}
                            onClick={() => showForm(false)}
                        >
                            Cancel
                        </button>
                        <button type="submit" className="primary-action min-h-11" disabled={busy}>
                            Create and add
                        </button>
                    </div>
                </form>
            ) : !playlists ? (
                busy ? (
                    <p role="status">Loading playlists…</p>
                ) : (
                    <button type="button" className="secondary-action" onClick={() => void request()}>
                        Retry
                    </button>
                )
            ) : (
                <>
                    {playlists.length ? (
                        <ul
                            aria-label="Local playlists"
                            className="min-h-16 max-h-80 overflow-y-auto overscroll-contain border-y border-line/30 py-1"
                        >
                            {playlists.map(({ id, title, artwork_url, track_count, saved }) => (
                                <li key={id}>
                                    <button
                                        type="button"
                                        aria-disabled={saved || busy}
                                        onClick={() => {
                                            if (!saved && !busy) void request({ playlist_id: id });
                                        }}
                                        className="flex w-full items-center gap-3 rounded-lg p-2 text-left not-aria-disabled:hover:bg-raised focus-visible:-outline-offset-2"
                                    >
                                        <Artwork url={artwork_url} />
                                        <span className="grid min-w-0 flex-1 gap-1">
                                            <span className="font-medium wrap-anywhere">{title}</span>
                                            <span className="text-xs text-muted">
                                                {track_count} {track_count === 1 ? 'track' : 'tracks'}
                                            </span>
                                        </span>
                                        <Icon
                                            name="bookmark"
                                            className={saved ? 'size-5 fill-current text-action' : 'size-5'}
                                        />
                                        <span className="sr-only">{saved ? 'Saved' : 'Not saved'}</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-muted">No local playlists yet.</p>
                    )}
                    <button
                        type="button"
                        ref={newPlaylist}
                        className="primary-action min-h-11 shrink-0"
                        disabled={busy}
                        onClick={() => showForm(true)}
                    >
                        <Icon name="plus" /> New playlist
                    </button>
                </>
            )}
            {error && (
                <p
                    id={`${id}-error`}
                    role="alert"
                    className="max-h-20 shrink-0 overflow-y-auto wrap-anywhere text-error"
                >
                    {error}
                </p>
            )}
        </dialog>
    );
}
