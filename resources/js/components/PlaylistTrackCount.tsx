import PlaylistCheckStatus from '@/components/PlaylistCheckStatus';
import type { Playlist } from '@/types/library';

export default function PlaylistTrackCount({
    playlist,
    count,
    playable = 0,
}: {
    playlist: Playlist;
    count: number;
    playable?: number;
}) {
    if (playlist.youtube_playlist_id !== null && !playlist.last_checked_at) {
        return <PlaylistCheckStatus checkedAt={null} />;
    }

    return (
        <p className="text-xs text-muted">
            {count} {count === 1 ? 'track' : 'tracks'}
            {playable > 0 && playable < count ? ` · ${playable} playable` : null}
        </p>
    );
}
