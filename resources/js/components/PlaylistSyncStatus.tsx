import { Form, usePage } from '@inertiajs/react';
import { useId } from 'react';
import PlaylistCheckStatus from '@/components/PlaylistCheckStatus';
import StatusLabel from '@/components/StatusLabel';
import type { Playlist } from '@/types/library';

export interface PlaylistSync {
    checking: boolean;
    media_busy: boolean;
    downloading: boolean;
    current_track_id: number;
    download_total: number;
    download_processed: number;
    missing_local_count: number;
    pending_count: number;
    unavailable_count: number;
    failed_count: number;
    can_sync: boolean;
    up_to_date: boolean;
}

type Props = { playlist: Playlist; sync: PlaylistSync };

export function PlaylistSyncActions({ playlist, sync }: Props) {
    const describedBy = `playlist-${playlist.id}-sync-status`;
    return (
        <div role="group" aria-label="Playlist update actions" className="flex min-w-0 justify-end gap-2">
            <MediaAction
                action={`/playlists/${playlist.id}/checks`}
                label={playlist.check_error ? 'Retry check' : 'Check for updates'}
                inactive={sync.media_busy}
                describedBy={describedBy}
            />
            <MediaAction
                action={`/playlists/${playlist.id}/downloads`}
                label={
                    sync.can_sync
                        ? `Sync ${sync.pending_count} new ${sync.pending_count === 1 ? 'track' : 'tracks'}`
                        : 'Sync'
                }
                inactive={!sync.can_sync}
                primary={sync.can_sync}
                describedBy={describedBy}
            />
        </div>
    );
}

export default function PlaylistSyncStatus({ playlist, sync }: Props) {
    const notice = usePage().flash.media_notice;
    const status = sync.checking ? (
        <StatusLabel icon="clock">Checking for updates…</StatusLabel>
    ) : sync.downloading ? (
        <StatusLabel icon="download">Downloading audio…</StatusLabel>
    ) : sync.media_busy ? (
        <StatusLabel icon="clock">Another media operation is running. Try again when it finishes.</StatusLabel>
    ) : playlist.check_error ? (
        <StatusLabel icon="alert" tone="error">
            Check failed. Retry the check before syncing. {playlist.check_error}
        </StatusLabel>
    ) : !playlist.last_checked_at ? (
        <StatusLabel icon="clock">Not checked. Check for updates first.</StatusLabel>
    ) : sync.up_to_date ? (
        <StatusLabel icon="check" tone="success">
            Up to date
        </StatusLabel>
    ) : !sync.can_sync ? (
        <StatusLabel icon="clock">No new tracks to sync.</StatusLabel>
    ) : (
        <span className="sr-only">New tracks ready to sync.</span>
    );

    return (
        <section
            aria-label="Playlist updates"
            className="grid gap-3 rounded-lg border border-line/30 px-4 py-3 sm:px-6"
        >
            <div className="grid min-w-0 gap-1">
                <div
                    id={`playlist-${playlist.id}-sync-status`}
                    role="status"
                    className="flex flex-wrap gap-x-3 gap-y-1"
                >
                    {status}
                    {typeof notice === 'string' && <StatusLabel icon="alert">{notice}</StatusLabel>}
                </div>
                {playlist.last_checked_at && <PlaylistCheckStatus checkedAt={playlist.last_checked_at} compact />}
            </div>
            {sync.downloading && (
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                    <progress
                        aria-label="Tracks processed"
                        aria-valuetext={`${sync.download_processed} of ${sync.download_total} tracks processed`}
                        max={sync.download_total}
                        value={sync.download_processed}
                        className="accent-action"
                    />
                    <span aria-hidden="true">
                        {sync.download_processed} of {sync.download_total} tracks processed
                    </span>
                </div>
            )}
            {!sync.media_busy &&
                (sync.missing_local_count > 0 || sync.failed_count > 0 || sync.unavailable_count > 0) && (
                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                        {sync.missing_local_count > 0 && (
                            <StatusLabel icon="alert">
                                {sync.missing_local_count} missing locally. Restore the original audio files.
                            </StatusLabel>
                        )}
                        {sync.failed_count > 0 && (
                            <StatusLabel icon="alert" tone="error">
                                {sync.failed_count} failed. Retry eligible tracks below.
                            </StatusLabel>
                        )}
                        {sync.unavailable_count > 0 && (
                            <StatusLabel icon="alert">{sync.unavailable_count} unavailable on YouTube</StatusLabel>
                        )}
                    </div>
                )}
        </section>
    );
}

function MediaAction({
    action,
    label,
    inactive,
    describedBy,
    primary = false,
}: {
    action: string;
    label: string;
    inactive: boolean;
    describedBy: string;
    primary?: boolean;
}) {
    const pendingId = useId();
    return (
        <Form action={action} method="post" options={{ preserveScroll: true }} className="flex min-w-0">
            {({ processing }) => (
                <>
                    <button
                        type="submit"
                        aria-disabled={inactive || processing || undefined}
                        aria-describedby={processing ? pendingId : inactive ? describedBy : undefined}
                        onClick={(event) => {
                            // Keep focus while the request or background operation makes this action inert.
                            if (inactive || processing) event.preventDefault();
                        }}
                        className={`${primary ? 'primary-action' : 'toolbar-action'} min-h-11 px-2 leading-tight sm:px-3 lg:min-h-10 lg:rounded-full`}
                    >
                        {label}
                    </button>
                    {processing && (
                        <span id={pendingId} className="sr-only">
                            Request in progress.
                        </span>
                    )}
                </>
            )}
        </Form>
    );
}
