import { Link, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import Icon from '@/components/Icon';
import OmniSearch from '@/components/OmniSearch';
import Player from '@/components/Player';
import type { Playlist } from '@/types/library';

export default function LibraryLayout({ children }: { children: ReactNode }) {
    const { component, props, url } = usePage<{ playlist?: Playlist; local?: boolean }>();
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
            search={<OmniSearch key={url} context={searchContext} />}
            navigation={({ collapsed, onToggle, onNavigate }) => (
                <header className="col-start-1 row-start-1 border-b border-line/30 lg:border-b-0">
                    <div
                        className={`mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 sm:gap-x-8 sm:px-8 lg:flex-col lg:items-stretch lg:gap-4 ${collapsed ? 'lg:p-2' : 'lg:p-4'}`}
                    >
                        <div
                            className={`flex items-center ${collapsed ? 'lg:flex-col lg:gap-2' : 'lg:justify-between'}`}
                        >
                            <Link
                                href="/"
                                onStart={onNavigate}
                                aria-label="Musigo — Playlists"
                                className="inline-flex w-fit items-center gap-2 rounded-lg text-base font-bold lg:px-3 lg:py-2"
                            >
                                <Icon name="waveform" className="size-5 text-action" />
                                <span className={collapsed ? 'lg:sr-only' : undefined}>Musigo</span>
                            </Link>
                            <button
                                type="button"
                                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                                aria-controls="library-navigation"
                                aria-expanded={!collapsed}
                                onClick={onToggle}
                                className="playback-action hidden size-8 min-h-8 lg:inline-flex"
                            >
                                <Icon name="sidebar" />
                            </button>
                        </div>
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
                </header>
            )}
        >
            <main tabIndex={-1} className="mx-auto max-w-5xl px-4 py-8 sm:px-8">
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
