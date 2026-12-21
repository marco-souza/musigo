import { Link, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import Icon from '../components/Icon';
import Player from '../components/Player';
import type { Playlist } from '../types/library';

export default function LibraryLayout({ children }: { children: ReactNode }) {
    const { component, props } = usePage<{ playlist?: Playlist }>();
    const current = {
        'Playlists/Create': 'Add playlist',
        'Playlists/Show': props.playlist?.title,
        'Library/Index': 'Local library',
    }[component];

    return (
        <div className="grid h-dvh grid-rows-[minmax(0,1fr)_auto]">
            <Player>
                <div scroll-region="" className="min-w-0 overflow-y-auto scroll-py-2">
                    <header className="border-b border-line/30 bg-surface">
                        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 sm:gap-x-8 sm:px-8">
                            <span className="inline-flex items-center gap-2 text-base font-bold">
                                <Icon name="waveform" className="size-5 text-action" />
                                Musigo
                            </span>
                            <nav aria-label="Library navigation" className="flex gap-4">
                                <Link
                                    href="/"
                                    aria-current={
                                        component === 'Playlists/Index'
                                            ? 'page'
                                            : component.startsWith('Playlists/')
                                              ? 'location'
                                              : undefined
                                    }
                                    className="library-nav-link"
                                >
                                    Playlists
                                </Link>
                                <Link
                                    href="/library"
                                    aria-current={component === 'Library/Index' ? 'page' : undefined}
                                    className="library-nav-link"
                                >
                                    Local library
                                </Link>
                            </nav>
                        </div>
                    </header>
                    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8">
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
                </div>
            </Player>
        </div>
    );
}
