import { Head, Link } from '@inertiajs/react';
import Artwork from '../../components/Artwork';
import EmptyState from '../../components/EmptyState';
import Icon from '../../components/Icon';
import PlaylistCheckStatus from '../../components/PlaylistCheckStatus';
import StatusLabel from '../../components/StatusLabel';
import type { Playlist } from '../../types/library';

export default function Index({ playlists }: { playlists: Playlist[] }) {
    const addPlaylist = (
        <Link href="/playlists/create" className="primary-action">
            <Icon name="plus" />
            Add playlist
        </Link>
    );

    return (
        <div className="grid gap-6">
            <Head title="Playlists · Musigo" />
            <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-2xl font-semibold">Playlists</h1>
                {playlists.length > 0 && addPlaylist}
            </div>
            {playlists.length === 0 ? (
                <EmptyState title="No playlists yet" action={addPlaylist}>
                    Add a YouTube playlist to start your library.
                </EmptyState>
            ) : (
                <ul
                    role="list"
                    className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] gap-x-4 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] sm:gap-x-6"
                >
                    {playlists.map((playlist) => (
                        <li key={playlist.id}>
                            <Link
                                href={`/playlists/${playlist.id}`}
                                aria-label={playlist.title}
                                aria-describedby={`playlist-${playlist.id}-status`}
                                className="group grid h-full content-start gap-2 rounded-lg pb-2 hover:bg-surface"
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
                                        {(playlist.last_checked_at || !playlist.check_error) && (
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
        </div>
    );
}
