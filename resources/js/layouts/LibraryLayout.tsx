import { Link, usePage } from '@inertiajs/react';
import { useId, useRef, type ReactNode } from 'react';
import AddPlaylistTracks from '@/components/AddPlaylistTracks';
import Icon from '@/components/Icon';
import OmniSearch from '@/components/OmniSearch';
import Player from '@/components/Player';
import { PlaylistSyncActions, type PlaylistSync } from '@/components/PlaylistSyncStatus';
import type { Playlist, PlaylistMembership, Track } from '@/types/library';

export default function LibraryLayout({ children }: { children: ReactNode }) {
    const { component, props, url } = usePage<{
        playlist?: Playlist;
        local?: boolean;
        sync?: PlaylistSync;
        memberships?: PlaylistMembership[];
        libraryTracks?: Track[];
    }>();
    const { playlist, sync, memberships, libraryTracks } = props;
    const actions =
        component === 'Playlists/Index' ? (
            <CreatePlaylistAction />
        ) : component === 'Playlists/Show' && playlist ? (
            sync ? (
                <PlaylistSyncActions key={playlist.id} playlist={playlist} sync={sync} />
            ) : libraryTracks && memberships ? (
                <AddPlaylistTracks
                    key={playlist.id}
                    playlistId={playlist.id}
                    tracks={libraryTracks}
                    members={memberships}
                />
            ) : null
        ) : null;
    const actionColumns = sync
        ? '@min-[38rem]:grid-cols-[minmax(0,1fr)_auto]'
        : actions
          ? '@min-[20rem]:grid-cols-[minmax(0,1fr)_auto]'
          : '';
    const searchContext =
        {
            'Playlists/Index': 'page=playlists',
            'Playlists/Show': `playlist_id=${props.playlist?.id}`,
            'Library/Index': 'page=library',
        }[component] ?? '';
    const current = {
        'Playlists/Create': props.local ? 'Create local playlist' : 'Add YouTube playlist',
        'Playlists/Show': props.playlist?.title,
        'Library/Index': 'Local library',
    }[component];

    return (
        <Player
            topbar={({ collapsed, expanded, onToggle, onNavigate }) => (
                <header
                    className={`z-10 col-span-full row-start-2 min-w-0 items-center border-b border-line/30 bg-canvas lg:row-start-1 lg:grid lg:grid-cols-subgrid lg:bg-surface ${expanded ? 'hidden' : ''}`}
                >
                    <HomeLink
                        onNavigate={onNavigate}
                        className={`hidden py-2 lg:inline-flex ${collapsed ? 'justify-self-center' : 'ms-7'}`}
                        iconOnly={collapsed}
                    />
                    <div className="relative flex min-w-0 items-start gap-3 px-3 py-2 sm:px-6 lg:col-start-2 lg:px-3 lg:py-3">
                        <button
                            type="button"
                            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                            aria-controls="library-navigation"
                            aria-expanded={!collapsed}
                            onClick={onToggle}
                            className="toolbar-action hidden size-10 shrink-0 px-0 lg:inline-flex"
                        >
                            <Icon name="sidebar" className="size-5" />
                        </button>
                        {!expanded && (
                            <div
                                className={`grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] items-center gap-2 @min-[38rem]:gap-4 ${actionColumns}`}
                            >
                                <OmniSearch key={url} context={searchContext} />
                                {actions && <div className="min-w-0 justify-self-end">{actions}</div>}
                            </div>
                        )}
                    </div>
                </header>
            )}
            navigation={({ collapsed, onNavigate }) => (
                <div className="col-start-1 row-start-1 min-w-0 border-b border-line/30 lg:row-start-2 lg:border-b-0">
                    <div
                        className={`mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 sm:gap-x-8 sm:px-8 lg:block ${collapsed ? 'lg:p-2' : 'lg:p-4'}`}
                    >
                        <HomeLink onNavigate={onNavigate} className="inline-flex lg:hidden" />
                        <nav
                            id="library-navigation"
                            aria-label="Library navigation"
                            className="flex gap-4 lg:flex-col lg:gap-1"
                        >
                            <Link
                                href="/"
                                onStart={onNavigate}
                                title="Playlists"
                                aria-current={
                                    component === 'Playlists/Index'
                                        ? 'page'
                                        : component.startsWith('Playlists/')
                                          ? 'location'
                                          : undefined
                                }
                                className={`library-nav-link${collapsed ? ' lg:justify-center lg:px-0' : ''}`}
                            >
                                {collapsed && <Icon name="playlists" className="hidden size-5 lg:block" />}
                                <span className={collapsed ? 'lg:sr-only' : undefined}>Playlists</span>
                            </Link>
                            <Link
                                href="/library"
                                onStart={onNavigate}
                                title="Local library"
                                aria-current={component === 'Library/Index' ? 'page' : undefined}
                                className={`library-nav-link${collapsed ? ' lg:justify-center lg:px-0' : ''}`}
                            >
                                {collapsed && <Icon name="library" className="hidden size-5 lg:block" />}
                                <span className={collapsed ? 'lg:sr-only' : undefined}>Local library</span>
                            </Link>
                        </nav>
                    </div>
                </div>
            )}
        >
            <main tabIndex={-1} className="mx-auto max-w-5xl px-4 pt-4 pb-8 sm:px-8 sm:pt-8">
                {current && (
                    <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-muted">
                        <Link href="/" className="rounded text-action hover:underline">
                            Playlists
                        </Link>
                        <span aria-hidden="true">/</span>
                        <span aria-current="page" className="truncate">
                            {current}
                        </span>
                    </nav>
                )}
                {children}
            </main>
        </Player>
    );
}

function HomeLink({
    onNavigate,
    className,
    iconOnly = false,
}: {
    onNavigate: () => void;
    className: string;
    iconOnly?: boolean;
}) {
    return (
        <Link
            href="/"
            onStart={onNavigate}
            aria-label="Musigo — Playlists"
            className={`w-fit items-center gap-2 rounded-lg text-base font-bold ${className}`}
        >
            <Icon name="waveform" className="size-5 text-action" />
            {!iconOnly && <span>Musigo</span>}
        </Link>
    );
}

function CreatePlaylistAction() {
    const id = useId();
    const menu = useRef<HTMLDivElement>(null);
    return (
        <>
            <button type="button" popoverTarget={id} className="primary-action min-h-11 lg:min-h-10">
                <Icon name="plus" />
                Add playlist
            </button>
            <div ref={menu} id={id} popover="auto" className="action-popover">
                <Link
                    href="/playlists/create"
                    onStart={() => menu.current?.hidePopover()}
                    className="playlist-create-link"
                >
                    Add YouTube playlist
                </Link>
                <Link
                    href="/playlists/local/create"
                    onStart={() => menu.current?.hidePopover()}
                    className="playlist-create-link"
                >
                    Create local playlist
                </Link>
            </div>
        </>
    );
}
