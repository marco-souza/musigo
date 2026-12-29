import { useId, useRef } from 'react';
import { usePlaylistExport } from '@/hooks/usePlaylistExport';
import { exportPreview, trackCountLabel } from '@/services/playlistExport';
import type { Playlist, PlaylistMembership } from '@/types/library';

export default function PlaylistExport({
    playlist,
    memberships,
}: {
    playlist: Playlist;
    memberships: PlaylistMembership[];
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const cancelButton = useRef<HTMLButtonElement>(null);
    const titleId = useId();
    const skippedId = useId();
    const { state, cancel, download } = usePlaylistExport(playlist.id);
    const { count, skipped } = exportPreview(memberships);

    return (
        <>
            <button
                ref={trigger}
                type="button"
                aria-haspopup="dialog"
                className="toolbar-action min-h-11"
                onClick={() => {
                    dialog.current?.showModal();
                    cancelButton.current?.focus();
                }}
            >
                Export to rekordbox
            </button>
            <dialog
                ref={dialog}
                aria-labelledby={titleId}
                className="m-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100%-2rem))] overflow-y-auto rounded-lg border border-line bg-surface p-4 text-ink backdrop:bg-black/70 sm:p-6"
                onCancel={cancel}
                onClose={() => {
                    cancel();
                    trigger.current?.focus();
                }}
            >
                <h2 id={titleId} className="text-base font-semibold">
                    Export to rekordbox
                </h2>
                <p className="mt-2 font-semibold wrap-anywhere">{playlist.title}</p>
                <p className="mt-2" role="status">
                    {count
                        ? `${trackCountLabel(count)} ready to export.`
                        : 'No tracks can be exported from this playlist.'}
                </p>
                <p className="mt-2 text-muted">
                    The M3U8 references MP3s on this computer. Rekordbox may show filenames for tracks without title
                    tags.
                </p>
                {skipped.length > 0 && (
                    <>
                        <h3 id={skippedId} className="mt-4 font-semibold">
                            Skipped tracks
                        </h3>
                        <ul
                            aria-labelledby={skippedId}
                            tabIndex={0}
                            className="max-h-[25dvh] divide-y divide-line/30 overflow-y-auto wrap-anywhere"
                        >
                            {skipped.map(({ id, title, reason }) => (
                                <li key={id} className="px-1 py-2">
                                    {title} <span className="block text-xs text-muted">{reason}</span>
                                </li>
                            ))}
                        </ul>
                    </>
                )}
                {state.status === 'error' && (
                    <p role="alert" className="mt-3 text-error">
                        {state.message}
                    </p>
                )}
                {state.status === 'success' && (
                    <p role="status" className="mt-3">
                        {state.message}
                    </p>
                )}
                <div className="mt-4 flex flex-wrap justify-end gap-2">
                    <button
                        ref={cancelButton}
                        type="button"
                        className="secondary-action min-h-11"
                        onClick={() => {
                            cancel();
                            dialog.current?.close();
                        }}
                    >
                        {state.status === 'success' ? 'Close' : 'Cancel'}
                    </button>
                    {count > 0 && (
                        <button
                            type="button"
                            disabled={state.status === 'pending'}
                            className="primary-action min-h-11"
                            onClick={() => void download(count)}
                        >
                            {state.status === 'pending' ? 'Exporting…' : `Export ${trackCountLabel(count)}`}
                        </button>
                    )}
                </div>
            </dialog>
        </>
    );
}
