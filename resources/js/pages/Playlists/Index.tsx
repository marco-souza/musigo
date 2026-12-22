import { Head, Link } from '@inertiajs/react';
import Artwork from '@/components/Artwork';
import Icon from '@/components/Icon';
import PlaylistCheckStatus from '@/components/PlaylistCheckStatus';
import PlaylistTrackCount from '@/components/PlaylistTrackCount';
import StatusLabel from '@/components/StatusLabel';
import type { Playlist } from '@/types/library';

type PlaylistCard = Playlist & { track_count: number };

export default function Index({ playlists }: { playlists: PlaylistCard[] }) {
    return (
        <div className="grid min-w-0 gap-6">
            <Head title="Playlists · Musigo" />
            <h1 className="text-2xl font-semibold">Playlists</h1>
            <PlaylistRow
                title="Local playlists"
                playlists={playlists.filter((p) => p.youtube_playlist_id === null)}
                local
            />
            <PlaylistRow
                title="YouTube playlists"
                playlists={playlists.filter((p) => p.youtube_playlist_id !== null)}
            />
        </div>
    );
}

function PlaylistRow({
    title,
    playlists,
    local = false,
}: {
    title: string;
    playlists: PlaylistCard[];
    local?: boolean;
}) {
    const heading = local ? 'local-playlists' : 'youtube-playlists';
    return (
        <section className="grid min-w-0 gap-2" aria-labelledby={heading}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id={heading} className="text-base font-semibold">
                    {title}
                </h2>
                <Link href={local ? '/playlists/local/create' : '/playlists/create'} className="primary-action">
                    <Icon name="plus" />
                    {local ? 'Create local playlist' : 'Add YouTube playlist'}
                </Link>
            </div>
            {playlists.length === 0 ? (
                <p className="text-muted">
                    {local
                        ? 'Group downloaded tracks into your own playlists.'
                        : 'Add a YouTube playlist to start downloading tracks.'}
                </p>
            ) : (
                <ul role="list" className="flex min-w-0 gap-4 overflow-x-auto overscroll-x-contain p-1 sm:gap-6">
                    {playlists.map((playlist) => (
                        <li key={playlist.id} className="w-32 shrink-0 sm:w-40">
                            <Link
                                href={`/playlists/${playlist.id}`}
                                aria-label={playlist.title}
                                aria-describedby={`playlist-${playlist.id}-status`}
                                onFocus={(event) =>
                                    event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
                                }
                                className="group grid h-full content-start gap-2 rounded-lg pb-2 hover:bg-surface focus-visible:-outline-offset-2"
                            >
                                <Artwork url={playlist.artwork_url} size="cover" />
                                <div className="grid min-w-0 justify-items-start gap-1 px-1">
                                    <p className="text-base font-semibold wrap-anywhere group-hover:underline">
                                        {playlist.title}
                                    </p>
                                    <div
                                        id={`playlist-${playlist.id}-status`}
                                        className="grid justify-items-start gap-1"
                                    >
                                        <PlaylistTrackCount playlist={playlist} count={playlist.track_count} />
                                        {playlist.last_checked_at && (
                                            <PlaylistCheckStatus checkedAt={playlist.last_checked_at} compact />
                                        )}
                                        {playlist.check_error && (
                                            <StatusLabel tone="error" icon="alert">
                                                Check failed
                                            </StatusLabel>
                                        )}
                                    </div>
                                </div>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
