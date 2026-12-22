import { Link } from '@inertiajs/react';
import Artwork from '@/components/Artwork';
import Icon from '@/components/Icon';
import PlaylistTrackCount from '@/components/PlaylistTrackCount';
import WaveformSeek from '@/components/WaveformSeek';
import { usePlayback, usePlaylistTimeline } from '@/hooks/usePlayback';
import type { Playlist, Track } from '@/types/library';

export default function PlaylistHero({
    playlist,
    queue,
    emptyMessage,
}: {
    playlist: Playlist;
    queue: (Track | null | undefined)[];
    emptyMessage: string;
}) {
    const { currentTrackId, currentPlaylistId, playing, toggle, playFrom } = usePlayback();
    const active = currentTrackId !== undefined ? queue.find((track) => track?.id === currentTrackId) : undefined;
    const first = queue.findIndex((track) => track?.playable);
    const playable = queue.filter((track) => track?.playable).length;
    const canToggle = Boolean(active) && currentPlaylistId === playlist.id;
    const pausing = canToggle && playing;
    const source =
        playlist.youtube_playlist_id && `https://www.youtube.com/playlist?list=${playlist.youtube_playlist_id}`;

    return (
        <section
            aria-labelledby="playlist-title"
            className="grid items-center gap-6 rounded-lg border border-line/30 bg-surface p-6 sm:grid-cols-[minmax(0,1fr)_clamp(12rem,27vw,18rem)] sm:gap-8 sm:p-8"
        >
            <div className="w-full max-w-[min(36vw,10rem)] sm:col-start-2 sm:row-start-1 sm:max-w-none">
                <Artwork url={playlist.artwork_url} size="cover" />
            </div>
            <div className="grid min-w-0 gap-4 sm:col-start-1 sm:row-start-1 sm:gap-6">
                <div className="flex items-center gap-4">
                    {(first >= 0 || canToggle) && (
                        <button
                            type="button"
                            aria-label={pausing ? 'Pause playlist' : 'Play playlist'}
                            data-prominent="true"
                            onClick={() => (canToggle ? toggle() : playFrom(queue, first, playlist.id))}
                            className="playback-action size-12 shrink-0 sm:size-16"
                        >
                            <Icon name={pausing ? 'pause' : 'play'} className="size-6 sm:size-8" />
                        </button>
                    )}
                    <div className="grid min-w-0 gap-1">
                        <p className="text-xs font-medium text-muted">
                            {source ? 'YouTube playlist' : 'Local playlist'}
                        </p>
                        <h1 id="playlist-title" className="text-2xl font-semibold wrap-anywhere">
                            {playlist.title}
                        </h1>
                        {source && (
                            <a
                                href={source}
                                target="_blank"
                                rel="noreferrer"
                                className="w-fit rounded text-xs wrap-anywhere text-action hover:underline"
                            >
                                {source}
                            </a>
                        )}
                        <PlaylistTrackCount playlist={playlist} count={queue.length} playable={playable} />
                    </div>
                </div>
                {active ? (
                    <div className="grid min-w-0 gap-1">
                        <p className="truncate text-sm font-medium text-action">Current track: {active.title}</p>
                        <PlaylistTimeline />
                    </div>
                ) : (
                    <p className="text-muted">
                        {first >= 0 ? (
                            'Ready to play locally.'
                        ) : (
                            <>
                                {emptyMessage}{' '}
                                <Link href="/library" className="rounded text-action hover:underline">
                                    Browse local library
                                </Link>
                            </>
                        )}
                    </p>
                )}
            </div>
        </section>
    );
}

function PlaylistTimeline() {
    const timeline = usePlaylistTimeline();
    return <WaveformSeek variant="playlist" {...timeline} />;
}
