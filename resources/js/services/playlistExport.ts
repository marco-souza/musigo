import type { PlaylistMembership } from '@/types/library';

export function exportPreview(memberships: PlaylistMembership[]) {
    const skipped = memberships.flatMap(({ id, track, source_unavailable, export_path_unsupported }) => {
        const reason = track?.playable
            ? export_path_unsupported
                ? 'Path unsupported by rekordbox'
                : ''
            : track?.downloaded_at
              ? 'Local MP3 missing'
              : source_unavailable
                ? 'Missing on YouTube'
                : 'Not downloaded';
        return reason ? [{ id, title: track?.title || 'Untitled track', reason }] : [];
    });
    return { count: memberships.length - skipped.length, skipped };
}

export function trackCountLabel(count: number) {
    return `${count} ${count === 1 ? 'track' : 'tracks'}`;
}

export type ExportState = { status: 'idle' | 'pending' } | { status: 'error' | 'success'; message: string };

type ExportAction =
    | { type: 'reset' | 'start' }
    | { type: 'failure'; message: string }
    | { type: 'downloaded'; count: number; expected: number };

export function exportReducer(state: ExportState, action: ExportAction): ExportState {
    switch (action.type) {
        case 'reset':
            return { status: 'idle' };
        case 'start':
            return { status: 'pending' };
        case 'failure':
            return state.status === 'pending' ? { status: 'error', message: action.message } : state;
        case 'downloaded':
            return state.status === 'pending'
                ? {
                      status: 'success',
                      message: `Exported ${trackCountLabel(action.count)}${action.count === action.expected ? '.' : ` (preview showed ${action.expected}).`}`,
                  }
                : state;
    }
}

type ExportResult = { blob: Blob; filename: string; count: number } | { error: string };

export async function requestPlaylistExport(get: typeof fetch, playlistId: number, signal: AbortSignal) {
    if (signal.aborted) return;
    let result: ExportResult;
    try {
        const response = await get(`/playlists/${playlistId}/exports/rekordbox`, {
            signal,
            mode: 'same-origin',
            redirect: 'error',
            cache: 'no-store',
        });
        result = await readExport(response);
    } catch {
        result = { error: 'Could not export the playlist. Try again.' };
    }
    if (!signal.aborted) return result;
}

async function readExport(response: Response): Promise<ExportResult> {
    if (response.status === 422) return { error: await response.text() };
    if (response.status === 404) return { error: 'This playlist is no longer available.' };
    const disposition = response.headers.get('Content-Disposition') ?? '';
    const count = Number(response.headers.get('X-Exported-Track-Count'));
    if (!response.ok || !disposition.startsWith('attachment;') || !Number.isSafeInteger(count) || count <= 0) {
        return { error: 'Could not export the playlist. Try again.' };
    }
    const encoded = /; filename\*=UTF-8''([^;]+)$/i.exec(disposition)?.[1];
    const fallback = /; filename="([^"]+)"/.exec(disposition)?.[1] ?? 'playlist.m3u8';
    const blob = await response.blob();
    return { blob, filename: encoded ? decodeURIComponent(encoded) : fallback, count };
}
