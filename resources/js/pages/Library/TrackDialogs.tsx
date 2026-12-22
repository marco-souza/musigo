import { Form, Link } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import { useRemovalPreview } from '@/hooks/useRemovalPreview';
import type { Playlist, Track } from '@/types/library';

const panel =
    'm-auto w-[min(28rem,calc(100%-2rem))] rounded-lg border border-line bg-surface p-4 text-ink backdrop:bg-black/70 sm:p-6';

type DialogProps = { track: Track; onClose: () => void };

export function AddToPlaylistDialog({
    track,
    playlists,
    onClose,
}: DialogProps & { playlists: Pick<Playlist, 'id' | 'title'>[] }) {
    const dialog = useRef<HTMLDialogElement>(null);
    useEffect(() => dialog.current?.showModal(), []);

    return (
        <dialog ref={dialog} className={panel} aria-labelledby="add-track-title" onClose={onClose}>
            <h2 id="add-track-title" className="mb-4 text-base font-semibold wrap-anywhere">
                Add “{track.title}” to a playlist
            </h2>
            {playlists.length === 0 ? (
                <div className="grid gap-4">
                    <p>You don’t have a local playlist yet.</p>
                    <div className="flex flex-wrap justify-end gap-2">
                        <button type="button" className="secondary-action" onClick={() => dialog.current?.close()}>
                            Cancel
                        </button>
                        <Link href="/playlists/local/create" className="primary-action">
                            Create local playlist
                        </Link>
                    </div>
                </div>
            ) : (
                <Form
                    action={`/library/${track.id}/playlists`}
                    method="post"
                    options={{ preserveScroll: true }}
                    onSuccess={() => dialog.current?.close()}
                >
                    {({ errors, processing }) => (
                        <div className="grid gap-2">
                            <label htmlFor="add-track-playlist">Local playlist</label>
                            <select
                                id="add-track-playlist"
                                name="playlist_id"
                                required
                                defaultValue={playlists.length === 1 ? String(playlists[0].id) : ''}
                                aria-invalid={Boolean(errors.playlist_id)}
                                aria-describedby={errors.playlist_id ? 'add-track-error' : undefined}
                                className="min-h-10 min-w-0 rounded-lg border border-line bg-canvas px-2"
                            >
                                <option value="" disabled>
                                    Choose a playlist
                                </option>
                                {playlists.map(({ id, title }) => (
                                    <option key={id} value={id}>
                                        {title}
                                    </option>
                                ))}
                            </select>
                            {errors.playlist_id && (
                                <p id="add-track-error" role="alert" className="text-error">
                                    {errors.playlist_id}
                                </p>
                            )}
                            <div className="mt-4 flex flex-wrap justify-end gap-2">
                                <button
                                    type="button"
                                    disabled={processing}
                                    className="secondary-action"
                                    onClick={() => dialog.current?.close()}
                                >
                                    Cancel
                                </button>
                                <button type="submit" disabled={processing} className="primary-action">
                                    {processing ? 'Adding…' : 'Add to playlist'}
                                </button>
                            </div>
                        </div>
                    )}
                </Form>
            )}
        </dialog>
    );
}

export function RemoveDownloadDialog({ track, onClose, onRemoved }: DialogProps & { onRemoved: () => void }) {
    const dialog = useRef<HTMLDialogElement>(null);
    const cancel = useRef<HTMLButtonElement>(null);
    const url = `/library/${track.id}/removal`;
    const { result, review } = useRemovalPreview(url);
    const preview = result.status === 'ready' ? result.preview : undefined;

    useEffect(() => {
        dialog.current?.showModal();
        cancel.current?.focus();
    }, []);

    return (
        <Form
            action={url}
            method="delete"
            options={{ preserveScroll: true }}
            onError={(errors) => review(errors.confirmation)}
            onSuccess={() => {
                dialog.current?.close();
                onRemoved();
            }}
        >
            {({ processing }) => (
                <dialog
                    ref={dialog}
                    className={panel}
                    aria-labelledby="remove-track-title"
                    onClose={onClose}
                    onCancel={(event) => {
                        if (processing) event.preventDefault();
                    }}
                >
                    <h2 id="remove-track-title" className="text-base font-semibold wrap-anywhere">
                        Remove “{preview?.title ?? track.title}” from the library?
                    </h2>
                    <p className="my-3 text-muted">
                        The MP3 will move to the OS Trash and the track will be removed from local playlists. You can
                        download it again from an eligible YouTube playlist with Sync.
                    </p>
                    {result.notice && (
                        <p role="alert" className="mb-2 text-error">
                            {result.notice}
                        </p>
                    )}
                    {result.status === 'loading' ? (
                        <p role="status">Checking the download…</p>
                    ) : !preview?.confirmation ? (
                        <p role="alert" className="text-error">
                            {preview?.problem || 'Could not check the download.'}
                        </p>
                    ) : (
                        <>
                            <input type="hidden" name="confirmation" value={preview.confirmation} />
                            {preview.local_playlists.length > 0 && (
                                <>
                                    <p id="affected-playlists">Local playlists affected:</p>
                                    <ul
                                        tabIndex={0}
                                        aria-labelledby="affected-playlists"
                                        className="max-h-[25dvh] list-disc overflow-y-auto p-1 pl-6 wrap-anywhere text-muted"
                                    >
                                        {preview.local_playlists.map((title, i) => (
                                            <li key={i}>{title}</li>
                                        ))}
                                    </ul>
                                </>
                            )}
                        </>
                    )}
                    <div className="mt-6 flex flex-wrap justify-end gap-2">
                        <button
                            ref={cancel}
                            type="button"
                            disabled={processing}
                            className="secondary-action"
                            onClick={() => dialog.current?.close()}
                        >
                            Cancel
                        </button>
                        {result.status === 'ready' && !preview?.confirmation ? (
                            <button type="button" className="secondary-action" onClick={() => review()}>
                                Retry preview
                            </button>
                        ) : (
                            <button
                                type="submit"
                                disabled={processing || !preview?.confirmation}
                                className="secondary-action border-error text-error"
                            >
                                {processing ? 'Removing…' : 'Move MP3 to Trash'}
                            </button>
                        )}
                    </div>
                </dialog>
            )}
        </Form>
    );
}
