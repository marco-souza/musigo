import { expect, test, vi } from 'vite-plus/test';
import { exportPreview, exportReducer, requestPlaylistExport } from '@/services/playlistExport';
import type { PlaylistMembership, Track } from '@/types/library';

const local: Track = {
    id: 7,
    youtube_video_id: 'TestVideo01',
    title: 'On disk',
    artwork_url: null,
    downloaded_at: '2026-12-29',
    download_error: null,
    playable: true,
};

function entry(id: number, track: Track, options: Partial<PlaylistMembership> = {}): PlaylistMembership {
    return { id, position: id, source_unavailable: false, track, ...options };
}

function attachment() {
    return new Response('#EXTM3U\r\n/Music/track.mp3\r\n', {
        headers: {
            'Content-Disposition': 'attachment; filename="Mix _.m3u8"; filename*=UTF-8\'\'Mix%20%E6%9D%B1.m3u8',
            'X-Exported-Track-Count': '1',
        },
    });
}

test('previews occurrences and labels the distinct skip reasons', () => {
    const pending = { ...local, downloaded_at: null, playable: false };
    const missing = { ...local, playable: false };
    const rows = [
        entry(1, local),
        entry(2, pending),
        entry(3, pending, { source_unavailable: true }),
        entry(4, missing, { source_unavailable: true }),
        entry(5, local, { source_unavailable: true }),
        entry(6, local, { export_path_unsupported: true }),
    ];
    expect(exportPreview(rows)).toEqual({
        count: 2,
        skipped: [
            { id: 2, title: 'On disk', reason: 'Not downloaded' },
            { id: 3, title: 'On disk', reason: 'Missing on YouTube' },
            { id: 4, title: 'On disk', reason: 'Local MP3 missing' },
            { id: 6, title: 'On disk', reason: 'Path unsupported by rekordbox' },
        ],
    });
    expect(exportPreview(rows.slice(1, 4)).count).toBe(0);
});

test('uses the attachment filename and reports the count accepted by the server', async () => {
    const { signal } = new AbortController();
    const fetch = vi.fn().mockResolvedValue(attachment());
    const result = await requestPlaylistExport(fetch, 3, signal);
    expect(fetch).toHaveBeenCalledWith('/playlists/3/exports/rekordbox', {
        signal,
        mode: 'same-origin',
        redirect: 'error',
        cache: 'no-store',
    });
    expect(result).toMatchObject({ filename: 'Mix 東.m3u8', count: 1, blob: expect.any(Blob) });
    expect(exportReducer({ status: 'pending' }, { type: 'downloaded', count: 1, expected: 2 })).toEqual({
        status: 'success',
        message: 'Exported 1 track (preview showed 2).',
    });
});

test('returns inline errors and never returns an attachment for an aborted request', async () => {
    const request = new AbortController();
    const message = 'No tracks can be exported.';
    const get = vi.fn().mockResolvedValueOnce(new Response(message, { status: 422 }));
    expect(await requestPlaylistExport(get, 3, request.signal)).toEqual({ error: message });
    get.mockResolvedValueOnce(new Response('<html>Not an attachment</html>'));
    expect(await requestPlaylistExport(get, 3, request.signal)).toHaveProperty('error');

    get.mockResolvedValueOnce(attachment());
    const result = requestPlaylistExport(get, 3, request.signal);
    request.abort();
    expect(await result).toBeUndefined();
    expect(exportReducer({ status: 'idle' }, { type: 'downloaded', count: 1, expected: 1 })).toEqual({
        status: 'idle',
    });
});
