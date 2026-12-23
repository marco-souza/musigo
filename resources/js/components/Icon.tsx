const repeat = 'm17 2 4 4-4 4m4-4H7a4 4 0 0 0-4 4v1m4 11-4-4 4-4m-4 4h14a4 4 0 0 0 4-4v-1';

const paths = {
    waveform: 'M3 9v6m4-10v14m5-17v20m5-17v14m4-10v6',
    music: 'M9 18V5l11-2v13M9 18a3 2 0 1 1-6 0 3 2 0 1 1 6 0Zm11-2a3 2 0 1 1-6 0 3 2 0 1 1 6 0Z',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    bookmark: 'M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1Z',
    search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
    menu: 'M3 5h18M3 12h18M3 19h18',
    playlists: 'M4 6h16M4 11h10M4 16h10m3-3 5 4-5 4z',
    library: 'M3 5h4v14H3zm7 0h4v14h-4zm7 1 3-1 2 13-3 1z',
    queue: 'M4 5h16M4 10h16M4 15h8m4-1v7l5-3.5z',
    volume: 'M3 9v6h4l5 4V5L7 9zM16 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12',
    muted: 'M3 9v6h4l5 4V5L7 9zm13 0 6 6m0-6-6 6',
    fullScreen: 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5',
    exitFullScreen: 'M3 8h5V3m13 5h-5V3M8 21v-5H3m13 5v-5h5',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    close: 'm6 6 12 12M18 6 6 18',
    shuffle: 'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c5 0 7-12 12-12h3m-3-3 3 3-3 3',
    play: 'M8 5v14l11-7z',
    pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
    previous: 'M6 5h2v14H6zM18 5v14L8 12z',
    next: 'M16 5h2v14h-2zM6 5v14l10-7z',
    turntable: 'M13 3.5A9 9 0 1 0 20.5 14M13 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM21 3v5l-4.5 4.5M20 3h2',
    repeat,
    repeatOne: `${repeat}M10.5 11l2-1.5v5.25`,
    clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-10-5v5l3 2',
    check: 'm5 12 4 4L19 6',
    alert: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 7v6m0 4h.01',
    download: 'M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4',
};

export type IconName = keyof typeof paths;

export default function Icon({ name, className = 'size-4' }: { name: IconName; className?: string }) {
    const filled = name === 'play' || name === 'pause' || name === 'previous' || name === 'next';
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill={filled ? 'currentColor' : 'none'}
            stroke={filled ? 'none' : 'currentColor'}
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`${className} shrink-0`}
        >
            <path d={paths[name]} />
        </svg>
    );
}
