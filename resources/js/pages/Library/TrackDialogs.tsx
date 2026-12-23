import { Form } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import { useRemovalPreview } from '@/hooks/useRemovalPreview';
import type { Track } from '@/types/library';

const panel =
    'm-auto w-[min(28rem,calc(100%-2rem))] rounded-lg border border-line bg-surface p-4 text-ink backdrop:bg-black/70 sm:p-6';

type DialogProps = { track: Track; onClose: () => void };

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
