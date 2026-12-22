import { Form } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import PlaylistURL from '@/components/PlaylistURL';
import type { Playlist } from '@/types/library';

export default function PlaylistManagement({ playlist, busy }: { playlist: Playlist; busy: boolean }) {
    const edit = useRef<HTMLDialogElement>(null);
    const remove = useRef<HTMLDialogElement>(null);
    const cancel = useRef<HTMLButtonElement>(null);
    const [editing, setEditing] = useState(false);
    const action = `/playlists/${playlist.id}`;
    const local = playlist.youtube_playlist_id === null;
    const panel =
        'm-auto w-[min(32rem,calc(100%-2rem))] rounded-lg border border-line bg-surface p-4 text-ink backdrop:bg-black/70 sm:p-6';

    useEffect(() => {
        if (editing) edit.current?.showModal();
    }, [editing]);

    return (
        <div className="flex flex-wrap gap-2">
            {!local && (
                <button
                    type="button"
                    disabled={busy}
                    className="toolbar-action disabled:opacity-60"
                    onClick={() => setEditing(true)}
                >
                    Edit source
                </button>
            )}
            <button
                type="button"
                aria-haspopup="dialog"
                aria-disabled={busy || undefined}
                className="toolbar-action"
                onClick={() => {
                    if (busy) return;
                    remove.current?.showModal();
                    cancel.current?.focus();
                }}
            >
                Delete playlist
            </button>
            {!local && (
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
                                    <PlaylistURL
                                        source={playlist.youtube_playlist_id ?? undefined}
                                        error={errors.url}
                                    />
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
            )}
            <Form action={action} method="delete">
                {({ errors, processing, clearErrors }) => (
                    <dialog
                        ref={remove}
                        className={panel}
                        aria-labelledby="delete-title"
                        onClose={() => clearErrors()}
                        onCancel={(event) => {
                            if (processing) event.preventDefault();
                        }}
                    >
                        <h2 id="delete-title" className="text-base font-semibold wrap-anywhere">
                            Delete “{playlist.title}” from Musigo?
                        </h2>
                        <p className="my-3 text-muted">
                            All downloads stay in your library.{!local && ' Your playlist on YouTube won’t change.'}
                        </p>
                        {errors.confirmation && (
                            <p role="alert" className="text-error">
                                {errors.confirmation}
                            </p>
                        )}
                        <input type="hidden" name="confirmation" value="1" />
                        <div className="mt-6 flex flex-wrap justify-end gap-2">
                            <button
                                ref={cancel}
                                type="button"
                                className="secondary-action"
                                disabled={processing}
                                onClick={() => remove.current?.close()}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={processing || busy}
                                className="secondary-action border-error text-error"
                            >
                                {processing ? 'Deleting…' : 'Delete playlist'}
                            </button>
                        </div>
                    </dialog>
                )}
            </Form>
        </div>
    );
}
