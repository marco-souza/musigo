import { Form } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import PlaylistURL from '@/components/PlaylistURL';
import { useDeletePreview } from '@/hooks/useDeletePreview';
import type { Playlist } from '@/types/library';

export default function PlaylistManagement({ playlist, busy }: { playlist: Playlist; busy: boolean }) {
    const edit = useRef<HTMLDialogElement>(null);
    const remove = useRef<HTMLDialogElement>(null);
    const cancel = useRef<HTMLButtonElement>(null);
    const [editing, setEditing] = useState(false);
    const { result, review, dismiss } = useDeletePreview(playlist.id);
    const loading = result?.status === 'loading';
    const preview = result?.status === 'ready' ? result.preview : undefined;
    const notice = result?.notice;
    const action = `/playlists/${playlist.id}`;
    const panel =
        'm-auto w-[min(32rem,calc(100%-2rem))] rounded-lg border border-line bg-surface p-4 text-ink backdrop:bg-black/70 sm:p-6';

    useEffect(() => {
        if (editing) edit.current?.showModal();
    }, [editing]);

    useEffect(() => {
        if (result?.status === 'ready' && remove.current?.open) cancel.current?.focus();
    }, [result]);

    function closeDelete() {
        dismiss();
        remove.current?.close();
    }

    return (
        <div className="flex flex-wrap gap-2">
            <button
                type="button"
                disabled={busy}
                className="toolbar-action disabled:opacity-60"
                onClick={() => setEditing(true)}
            >
                Edit source
            </button>
            <button
                type="button"
                aria-disabled={busy || loading || undefined}
                className="toolbar-action"
                onClick={() => {
                    if (busy || loading) return;
                    remove.current?.showModal();
                    cancel.current?.focus();
                    review();
                }}
            >
                Delete playlist
            </button>
            <dialog ref={edit} aria-labelledby="edit-title" className={panel} onClose={() => setEditing(false)}>
                <h2 id="edit-title" className="mb-4 text-base font-semibold">
                    Edit source
                </h2>
                {editing && (
                    <Form
                        action={action}
                        method="patch"
                        noValidate
                        options={{ preserveScroll: true }}
                        onSuccess={() => edit.current?.close()}
                    >
                        {({ errors, processing }) => (
                            <>
                                <PlaylistURL source={playlist.youtube_playlist_id} error={errors.url} />
                                <div className="mt-6 flex flex-wrap justify-end gap-2">
                                    <button
                                        type="button"
                                        className="secondary-action"
                                        onClick={() => edit.current?.close()}
                                        disabled={processing}
                                    >
                                        Cancel
                                    </button>
                                    <button type="submit" className="primary-action" disabled={busy || processing}>
                                        Save source
                                    </button>
                                </div>
                            </>
                        )}
                    </Form>
                )}
            </dialog>
            <Form
                action={action}
                method="delete"
                options={{ preserveScroll: true }}
                onError={(errors) => review(errors.confirmation)}
            >
                {({ processing }) => (
                    <dialog
                        ref={remove}
                        className={panel}
                        aria-labelledby="delete-title"
                        onCancel={(event) => {
                            if (processing) event.preventDefault();
                            else dismiss();
                        }}
                    >
                        <h2 id="delete-title" className="text-base font-semibold wrap-anywhere">
                            Delete “{preview?.title ?? playlist.title}” from Musigo?
                        </h2>
                        <p className="my-3 text-muted">
                            YouTube won’t change. Shared downloads and tracks outside this playlist stay in your
                            library.
                        </p>
                        {notice && (
                            <p role="alert" className="mb-3 wrap-anywhere text-error">
                                {notice}
                            </p>
                        )}
                        {loading ? (
                            <p role="status">Checking local files…</p>
                        ) : !preview || preview.problem ? (
                            <p role="alert" className="wrap-anywhere text-error">
                                {preview?.problem || 'Could not load the file list.'}
                            </p>
                        ) : (
                            <>
                                <input type="hidden" name="confirmation" value={preview.confirmation} />
                                {preview.files.length ? (
                                    <>
                                        <p>These MP3s will move to the OS Trash:</p>
                                        <ul
                                            tabIndex={0}
                                            aria-label="MP3s to move to Trash"
                                            className="mt-2 max-h-[35dvh] divide-y divide-line/30 overflow-y-auto wrap-anywhere"
                                        >
                                            {preview.files.map((file) => (
                                                <li key={file.name} className="py-2">
                                                    {file.title}
                                                    <span className="block text-xs text-muted">{file.name}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </>
                                ) : (
                                    <p>No files will move to Trash.</p>
                                )}
                            </>
                        )}
                        <div className="mt-6 flex flex-wrap justify-end gap-2">
                            <button
                                ref={cancel}
                                type="button"
                                className="secondary-action"
                                disabled={processing}
                                onClick={closeDelete}
                            >
                                Cancel
                            </button>
                            {!loading && !preview?.confirmation ? (
                                <button type="button" className="primary-action" onClick={() => review()}>
                                    Retry preview
                                </button>
                            ) : (
                                <button
                                    type="submit"
                                    disabled={processing || busy || loading || !preview?.confirmation}
                                    className="secondary-action border-error text-error"
                                >
                                    {processing ? 'Deleting…' : 'Delete playlist'}
                                </button>
                            )}
                        </div>
                    </dialog>
                )}
            </Form>
        </div>
    );
}
