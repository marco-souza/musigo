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
        <div className="grid h-dvh grid-rows-[auto_minmax(0,1fr)_auto] bg-surface lg:grid-cols-[18rem_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)]">
            <Player>
                <header className="border-b border-line/30 lg:border-b-0">
                    <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 sm:gap-x-8 sm:px-8 lg:flex-col lg:items-stretch lg:gap-4 lg:p-4">
                        <Link
                            href="/"
                            aria-label="Musigo — Playlists"
                            className="inline-flex w-fit items-center gap-2 rounded-lg text-base font-bold lg:px-3 lg:py-2"
                        >
                            <Icon name="waveform" className="size-5 text-action" />
                            Musigo
                        </Link>
                        <nav aria-label="Library navigation" className="flex gap-4 lg:flex-col lg:gap-1">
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
                <div
                    scroll-region=""
                    className="min-w-0 overflow-y-auto overscroll-y-contain scroll-py-2 bg-canvas lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:border-s lg:border-line/30"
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
                </div>
            </Player>
        </div>
    );
}
