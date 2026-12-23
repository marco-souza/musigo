import { Form } from '@inertiajs/react';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import Artwork from '@/components/Artwork';
import Icon from '@/components/Icon';
import { SaveTrackButton } from '@/components/PlaylistPicker';
import { usePlaylistPicker } from '@/hooks/usePlaylistPicker';
import { usePlaylistTrackPicker } from '@/hooks/usePlaylistTrackPicker';
import type { PlaylistMembership, Track } from '@/types/library';

type Props = { playlistId: number; tracks: Track[]; members: PlaylistMembership[] };
type TrackSelection = { track_ids: number[] };

export default function AddPlaylistTracks(props: Props) {
    const [open, setOpen] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);
    return (
        <>
            <button
                ref={trigger}
                type="button"
                onClick={() => setOpen(true)}
                aria-haspopup="dialog"
                className="primary-action min-h-11 lg:min-h-10 lg:rounded-full"
            >
                <Icon name="plus" />
                Add tracks
            </button>
            {open && (
                <TrackPicker
                    {...props}
                    onClose={() => {
                        setOpen(false);
                        trigger.current?.focus({ preventScroll: true });
                    }}
                />
            )}
        </>
    );
}

function TrackPicker({ playlistId, tracks, members, onClose }: Props & { onClose: () => void }) {
    const dialog = useRef<HTMLDialogElement>(null);
    const search = useRef<HTMLInputElement>(null);
    const form = useRef<ComponentRef<typeof Form<TrackSelection>>>(null);
    const { open, picker } = usePlaylistPicker(search);
    const { query, dispatch, remaining, matches, selected } = usePlaylistTrackPicker(tracks, members);
    useEffect(() => {
        dialog.current?.showModal();
        search.current?.focus();
    }, []);

    function requestFailed() {
        form.current?.setError('track_ids', 'Could not add tracks. Try again.');
        return false;
    }

    return (
        <dialog
            ref={dialog}
            aria-labelledby="track-picker-title"
            onClose={onClose}
            onCancel={(event) => {
                if (form.current?.processing) event.preventDefault();
            }}
            className="m-auto w-[min(34rem,calc(100%-1rem))] max-w-none rounded-xl border border-line bg-surface text-ink backdrop:bg-black/70"
        >
            <Form<TrackSelection>
                ref={form}
                action={`/playlists/${playlistId}/tracks`}
                method="post"
                cancelOnUnmount
                transform={() => ({ track_ids: selected })}
                options={{ preserveScroll: true }}
                onBefore={() => selected.length > 0}
                onSuccess={() => dialog.current?.close()}
                onHttpException={requestFailed}
                onNetworkError={requestFailed}
                className="flex max-h-[min(38rem,calc(100dvh-1rem))] flex-col gap-3 overflow-y-auto p-4 sm:p-6"
            >
                {({ processing, errors }) => (
                    <>
                        <h2 id="track-picker-title" className="text-lg font-semibold">
                            Add tracks
                        </h2>
                        <label className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-line bg-canvas px-3 text-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-action">
                            <Icon name="search" />
                            <input
                                ref={search}
                                type="search"
                                aria-label="Search Library tracks"
                                placeholder="Search Library tracks"
                                value={query}
                                onChange={(event) => dispatch({ type: 'search', query: event.target.value })}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.preventDefault();
                                }}
                                className="h-11 min-w-0 flex-1 text-base text-ink outline-none placeholder:text-muted"
                            />
                        </label>
                        {matches.length ? (
                            <ul
                                aria-label="Library tracks"
                                className="min-h-16 grow overflow-y-auto overscroll-contain divide-y divide-line/30 border-y border-line/30 px-1 py-1"
                            >
                                {matches.map((track) => (
                                    <li key={track.id} className="flex items-center">
                                        <label className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1 hover:bg-raised has-checked:bg-action/10 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-action">
                                            <input
                                                type="checkbox"
                                                checked={selected.includes(track.id)}
                                                disabled={processing || !track.playable}
                                                onChange={() => dispatch({ type: 'toggle', id: track.id })}
                                                className="size-4 shrink-0 accent-action"
                                            />
                                            <Artwork url={track.artwork_url} size="compact" />
                                            <span className="min-w-0 wrap-anywhere">
                                                {track.title}
                                                {!track.playable && (
                                                    <span className="block text-xs text-muted">Unavailable</span>
                                                )}
                                            </span>
                                        </label>
                                        {track.playable && (
                                            <SaveTrackButton track={track} open={open} disabled={processing} />
                                        )}
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p role="status" className="py-3 text-muted">
                                {remaining ? 'No matching tracks.' : 'No remaining Library tracks.'}
                            </p>
                        )}
                        {Object.keys(errors).length > 0 && (
                            <p role="alert" className="wrap-anywhere text-error">
                                {Object.values(errors).join(' ')}
                            </p>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                            <p role="status" className="text-muted">
                                {selected.length} selected
                            </p>
                            <div className="ms-auto flex gap-2">
                                <button
                                    type="button"
                                    disabled={processing}
                                    className="secondary-action min-h-11"
                                    onClick={() => dialog.current?.close()}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={processing || !selected.length}
                                    className="primary-action min-h-11"
                                >
                                    {processing ? 'Adding…' : 'Add'}
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </Form>
            {picker}
        </dialog>
    );
}
