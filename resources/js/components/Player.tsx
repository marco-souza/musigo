import { Link } from '@inertiajs/react';
import {
    createContext,
    Fragment,
    useCallback,
    useContext,
    useEffect,
    useId,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import type { ReactNode } from 'react';
import type { Playlist, Track } from '../types/library';
import Artwork from './Artwork';
import Icon, { type IconName } from './Icon';
import {
    advancePlayback,
    enqueue,
    queueFrom,
    removeUpcoming,
    selectEntry,
    toggleShuffle,
    type Queue,
    type RepeatMode,
} from './playbackQueue';
import PlayerQueue from './PlayerQueue';
import WaveformSeek, { canDecodeWaveform, formatTime, useWaveform } from './WaveformSeek';

const nextRepeat = { Off: 'All', All: 'One', One: 'Off' } as const;

const Playback = createContext<{
    currentTrackId: number | undefined;
    currentPlaylistId: number | undefined;
    playFrom: (tracks: (Track | null | undefined)[], index: number, playlistId?: number) => void;
    addToQueue: (track: Track, position: 'next' | 'end') => void;
    playing: boolean;
    toggle: () => void;
} | null>(null);

// Only the timelines subscribe to the audio clock; track rows use Playback.
const Timeline = createContext<{
    selected: boolean;
    elapsed: number;
    duration: number;
    waveform: string | null | undefined;
    onSeek: (seconds: number) => void;
} | null>(null);

export function PlaybackTimeline({ variant }: { variant: 'playlist' | 'dock' }) {
    const timeline = useContext(Timeline);
    if (!timeline) throw new Error('Timeline requires the library layout.');
    return <WaveformSeek variant={variant} {...timeline} />;
}

export function usePlayback() {
    const playback = useContext(Playback);
    if (!playback) throw new Error('Playback requires the library layout.');
    return playback;
}

export default function Player({
    navigation,
    children,
}: {
    navigation: (sidebar: { collapsed: boolean; onToggle: () => void; onNavigate: () => void }) => ReactNode;
    children: ReactNode;
}) {
    const rootRef = useRef<HTMLDivElement>(null);
    const browseRef = useRef<HTMLDivElement>(null);
    const fullScreenButton = useRef<HTMLButtonElement>(null);
    const restoreView = useRef<{ scrollTop: number; opener: HTMLElement | null; fromQueue: boolean } | null>(null);
    const [expanded, setExpanded] = useState(false);
    const audioRef = useRef<HTMLAudioElement>(null);
    const queueButton = useRef<HTMLButtonElement>(null);
    const queueId = useId();
    const sequence = useRef(0);
    const attempt = useRef(0);
    // Keep failures until a track completes or the user explicitly starts playback again.
    const failed = useRef(new Set<number>());
    const [repeat, setRepeat] = useState<RepeatMode>('Off');
    const [queue, setQueue] = useState<Queue>({ entries: [], index: -1 });
    // Media events and click handlers act on the latest queue, before React paints it.
    const queueRef = useRef(queue);
    const [open, setOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const collapsed = sidebarCollapsed && !open;
    const [notice, setNotice] = useState({ count: 0, message: '' });
    const [playing, setPlaying] = useState(false);
    const [finished, setFinished] = useState(false);
    const [elapsed, setElapsed] = useState(0);
    const [duration, setDuration] = useState(0);
    const [waveformSource, setWaveformSource] = useState<{ url: string } | null>(null);
    const [error, setError] = useState('');
    const [volume, setVolume] = useState(100);
    const [muted, setMuted] = useState(false);
    const current = queue.index < 0 ? undefined : queue.entries[queue.index];
    const shuffled = queue.originalUpcoming !== undefined;
    const currentTrackId = current?.track.id;
    const currentPlaylistId = current?.playlistId;
    const upcoming = useMemo(() => queue.entries.slice(queue.index + 1), [queue]);
    const canGoNext = current && (upcoming.length > 0 || (repeat === 'All' && queue.entries.length > 1));
    const dockTrack = (current ?? upcoming[0])?.track;
    const playlists = dockTrack?.playlists ?? [];
    const sourcePlaylist = playlists[0];
    const waveform = useWaveform(waveformSource);

    const commit = useCallback((next: Queue) => {
        queueRef.current = next;
        setQueue(next);
    }, []);

    const announce = useCallback((message: string) => {
        setNotice(({ count }) => ({ count: count + 1, message }));
    }, []);

    const start = useCallback((audio: HTMLAudioElement) => {
        const request = ++attempt.current;
        setError('');
        void audio.play().catch((err: unknown) => {
            if (request !== attempt.current || audio.error) return;
            setError(
                err instanceof DOMException && err.name === 'NotAllowedError'
                    ? 'Playback was blocked. Press Play to resume.'
                    : 'Could not play this track. Press Play to retry.',
            );
        });
    }, []);

    const playSelection = useCallback(
        (next: Queue) => {
            const audio = audioRef.current;
            const entry = next.entries[next.index];
            if (!audio || !entry) return;
            commit(next);
            setWaveformSource(null);
            setElapsed(0);
            setDuration(0);
            setPlaying(false);
            setFinished(false);
            audio.src = `/tracks/${entry.track.id}/audio`;
            audio.load();
            start(audio);
        },
        [commit, start],
    );

    const select = useCallback(
        (next: Queue, index: number) => {
            if (!next.entries[index]) return;
            failed.current.clear();
            playSelection(selectEntry(next, index));
        },
        [playSelection],
    );

    const playFrom = useCallback(
        (ordered: (Track | null | undefined)[], index: number, playlistId?: number) => {
            const source = queueFrom(ordered, index, (track) => ({ key: ++sequence.current, track, playlistId }));
            if (source) select(queueRef.current.originalUpcoming ? toggleShuffle(source) : source, source.index);
        },
        [select],
    );

    const addToQueue = useCallback(
        (track: Track, position: 'next' | 'end') => {
            if (!track.playable) return;
            commit(enqueue(queueRef.current, { key: ++sequence.current, track }, position));
            announce(position === 'next' ? `${track.title} will play next.` : `Added ${track.title} to the queue.`);
        },
        [announce, commit],
    );

    const toggle = useCallback(() => {
        const audio = audioRef.current;
        const latest = queueRef.current;
        if (!audio) return;
        if (latest.index < 0) {
            select(latest, 0);
            return;
        }
        if (!audio.paused && !audio.ended) {
            attempt.current++;
            audio.pause();
            return;
        }
        failed.current.clear();
        if (audio.error) {
            setElapsed(0);
            setDuration(0);
            audio.load();
        }
        start(audio);
    }, [select, start]);

    const playback = useMemo(
        () => ({ currentTrackId, currentPlaylistId, playing, playFrom, addToQueue, toggle }),
        [currentTrackId, currentPlaylistId, playing, playFrom, addToQueue, toggle],
    );

    const closeQueue = useCallback(() => {
        setOpen(false);
        queueButton.current?.focus();
    }, []);

    const exitFullScreen = useCallback(() => {
        if (document.fullscreenElement && document.fullscreenElement === rootRef.current) {
            void document.exitFullscreen().catch(() => {});
        } else {
            setExpanded(false);
        }
    }, []);

    useEffect(() => {
        const root = rootRef.current;
        if (!root) return;
        function onFullscreenChange() {
            if (document.fullscreenElement !== root) setExpanded(false);
            // The in-window view can be dismissed before a pending native request completes.
            else if (!restoreView.current) exitFullScreen();
        }
        root.addEventListener('fullscreenchange', onFullscreenChange);
        return () => root.removeEventListener('fullscreenchange', onFullscreenChange);
    }, [exitFullScreen]);

    useLayoutEffect(() => {
        const view = restoreView.current;
        if (expanded || !view) return;
        restoreView.current = null;
        // Viewport or Queue height changes can clamp the mounted scroll region.
        const browse = browseRef.current;
        if (browse) browse.scrollTop = view.scrollTop;
        const opener = view.opener?.getClientRects().length && !view.opener.matches(':disabled') ? view.opener : null;
        const target = opener ?? (view.fromQueue ? queueButton.current : fullScreenButton.current);
        (target && !target.matches(':disabled') ? target : browse?.querySelector('main'))?.focus({
            preventScroll: !(view.fromQueue && opener),
        });
    }, [expanded]);

    function toggleSidebar() {
        setSidebarCollapsed(!collapsed);
        if (!collapsed) setOpen(false);
    }

    const exitForNavigation = useCallback(() => {
        if (!expanded) return;
        restoreView.current = null;
        exitFullScreen();
    }, [expanded, exitFullScreen]);

    function enterFullScreen() {
        const root = rootRef.current;
        if (!root) return;
        const active = document.activeElement;
        const opener = active instanceof HTMLElement && root.contains(active) ? active : fullScreenButton.current;
        const fromQueue = Boolean(document.getElementById(queueId)?.contains(opener));
        restoreView.current = { scrollTop: browseRef.current?.scrollTop ?? 0, opener, fromQueue };
        if (!fromQueue) fullScreenButton.current?.focus({ preventScroll: true });
        setExpanded(true);
        // The layout is already expanded even if native full screen is unavailable or denied.
        void root.requestFullscreen?.()?.catch(() => {});
    }

    const playQueued = useCallback(
        (key: number) => {
            const latest = queueRef.current;
            const index = latest.entries.findIndex((entry) => entry.key === key);
            if (index > latest.index) select(latest, index);
        },
        [select],
    );

    const removeQueued = useCallback(
        (key: number) => {
            const latest = queueRef.current;
            const next = removeUpcoming(latest, key);
            if (latest === next) return;
            if (next.entries.length === 0) {
                setOpen(false);
                exitFullScreen();
                browseRef.current?.querySelector('main')?.focus({ preventScroll: true });
            }
            commit(next);
        },
        [commit, exitFullScreen],
    );

    function advance(reason: 'ended' | 'next' | 'error') {
        const audio = audioRef.current;
        const latest = queueRef.current;
        if (reason !== 'error') failed.current.clear();
        const next = advancePlayback(latest, repeat, reason, failed.current);
        if (!audio || !next) return false;
        // Playing an ended element restarts it without reloading its waveform or source.
        if (next === latest) start(audio);
        else playSelection(next);
        return true;
    }

    function seek(seconds: number) {
        const audio = audioRef.current;
        if (!audio || duration <= 0 || audio.error) return;
        audio.currentTime = seconds;
        setElapsed(audio.currentTime);
        if (audio.currentTime < duration) setFinished(false);
    }

    const layout = (
        <div
            ref={rootRef}
            className={`grid h-dvh grid-rows-[auto_minmax(0,1fr)_auto_auto] bg-surface lg:grid-rows-[auto_minmax(0,1fr)_auto] ${collapsed ? 'lg:grid-cols-[4rem_minmax(0,1fr)]' : 'lg:grid-cols-[18rem_minmax(0,1fr)]'}`}
            onKeyDown={(event) => {
                if (expanded && event.key === 'Escape' && !event.defaultPrevented) {
                    event.preventDefault();
                    exitFullScreen();
                }
            }}
        >
            <Timeline.Provider value={{ selected: Boolean(current), elapsed, duration, waveform, onSeek: seek }}>
                {navigation({ collapsed, onToggle: toggleSidebar, onNavigate: exitForNavigation })}
                <div className="relative col-start-1 row-start-2 min-w-0 bg-canvas @container-size lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:border-s lg:border-line/30">
                    <div
                        ref={browseRef}
                        scroll-region=""
                        inert={expanded}
                        className={`absolute inset-0 overflow-y-auto overscroll-y-contain scroll-py-2${expanded ? ' invisible' : ''}`}
                    >
                        {children}
                    </div>
                    {expanded && dockTrack && (
                        <>
                            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                                <div
                                    className="now-playing-gradient absolute -inset-1/5"
                                    style={{ color: `hsl(${(dockTrack.id * 137) % 360} 55% 27%)` }}
                                />
                            </div>
                            <section
                                aria-label="Now playing"
                                className="absolute inset-0 flex overflow-y-auto px-4 py-2 sm:p-8"
                            >
                                <div className="m-auto flex min-w-0 max-w-2xl flex-col items-center gap-2 text-center sm:gap-5">
                                    <div className="w-[min(36rem,78cqw,62cqh)]">
                                        <Artwork url={dockTrack.artwork_url} size="cover" />
                                    </div>
                                    <div className="grid min-w-0 gap-1 wrap-anywhere">
                                        <h1 className="line-clamp-2 text-xl font-semibold sm:line-clamp-none sm:text-3xl">
                                            {dockTrack.title}
                                        </h1>
                                        <p className="text-muted sm:text-base">
                                            {sourcePlaylist
                                                ? playlists.map((playlist, index) => (
                                                      <Fragment key={playlist.id}>
                                                          {index > 0 && ' · '}
                                                          <PlaylistLink
                                                              playlist={playlist}
                                                              onStart={exitForNavigation}
                                                          />
                                                      </Fragment>
                                                  ))
                                                : 'Local library'}
                                            {duration > 0 && ` · ${formatTime(duration)}`}
                                        </p>
                                    </div>
                                </div>
                            </section>
                        </>
                    )}
                </div>
                {queue.entries.length > 0 && (
                    <PlayerQueue
                        id={queueId}
                        open={open}
                        current={current?.track}
                        playlist={sourcePlaylist}
                        status={playing ? 'Playing' : error ? 'Playback unavailable' : finished ? 'Finished' : 'Paused'}
                        upcoming={upcoming}
                        onClose={closeQueue}
                        onNavigate={exitForNavigation}
                        onPlay={playQueued}
                        onRemove={removeQueued}
                    />
                )}
                <audio
                    ref={audioRef}
                    hidden
                    preload="metadata"
                    onVolumeChange={({ currentTarget: audio }) => {
                        setVolume(Math.round(audio.volume * 100));
                        setMuted(audio.muted);
                    }}
                    onDurationChange={({ currentTarget: audio }) => {
                        const length = Number.isFinite(audio.duration) ? audio.duration : 0;
                        const url = audio.currentSrc;
                        setDuration(length);
                        // Queue edits and retries don't re-decode the current waveform.
                        if (url && canDecodeWaveform(length)) setWaveformSource((source) => source ?? { url });
                    }}
                    onTimeUpdate={({ currentTarget: audio }) => setElapsed(audio.currentTime)}
                    onPlay={({ currentTarget: audio }) => {
                        setPlaying(!audio.paused);
                        if (!audio.paused) setFinished(false);
                    }}
                    onPause={({ currentTarget: audio }) => setPlaying(!audio.paused)}
                    onEnded={({ currentTarget: audio }) => {
                        if (!audio.ended || audio.error) return;
                        setPlaying(false);
                        if (!advance('ended')) setFinished(true);
                    }}
                    onError={({ currentTarget: audio }) => {
                        if (!audio.error) return;
                        const latest = queueRef.current;
                        const entry = latest.entries[latest.index];
                        if (!entry) return;
                        failed.current.add(entry.key);
                        if (advance('error')) {
                            announce(`Skipped ${entry.track.title}: could not play this track.`);
                        } else {
                            setDuration(0);
                            setPlaying(false);
                            setFinished(false);
                            setError('Could not play this track. Press Play to retry.');
                        }
                    }}
                />
                <div role="status" className="sr-only">
                    <span key={notice.count}>{notice.message}</span>
                </div>
                <section
                    aria-label="Audio player"
                    className="player-dock col-span-full row-start-4 min-w-0 bg-surface lg:row-start-3"
                    onKeyDown={(event) => {
                        if (!expanded && open && event.key === 'Escape') {
                            event.preventDefault();
                            closeQueue();
                        }
                    }}
                >
                    <div
                        className={`shrink-0 border-t border-line/50${dockTrack ? ' cursor-pointer' : ''}`}
                        onClick={(event) => {
                            if (
                                !dockTrack ||
                                !(event.target instanceof Element) ||
                                event.target.closest('a, button, input')
                            )
                                return;
                            if (open) closeQueue();
                            else setOpen(true);
                        }}
                    >
                        <div className="grid grid-cols-1 items-center gap-2 px-4 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] lg:gap-x-6 lg:px-8">
                            <div className="flex min-w-0 items-center gap-3">
                                <button
                                    ref={queueButton}
                                    type="button"
                                    aria-label="Queue"
                                    aria-description={`${upcoming.length} up next`}
                                    aria-expanded={open}
                                    aria-controls={dockTrack ? queueId : undefined}
                                    disabled={!dockTrack}
                                    title="Queue"
                                    data-active={open || undefined}
                                    onClick={() => (open ? closeQueue() : setOpen(true))}
                                    className="playback-action relative"
                                >
                                    <Icon name="queue" />
                                    {upcoming.length > 0 && (
                                        <span className="absolute -end-1 -top-1 rounded-full border border-line bg-surface px-1 text-[0.625rem] leading-4 tabular-nums">
                                            {upcoming.length > 99 ? '99+' : upcoming.length}
                                        </span>
                                    )}
                                </button>
                                <Artwork url={dockTrack?.artwork_url ?? null} />
                                <div className="min-w-0" aria-live="polite">
                                    {dockTrack && (!current || (finished && !error)) && (
                                        <p className="text-xs text-muted">{current ? 'Finished' : 'Queued'}</p>
                                    )}
                                    <p
                                        title={dockTrack?.title}
                                        className={dockTrack ? 'truncate font-medium' : 'text-muted'}
                                    >
                                        {dockTrack?.title ?? 'Nothing playing'}
                                    </p>
                                    {dockTrack && (
                                        <p className="flex min-w-0 items-baseline gap-1 text-xs text-muted">
                                            {sourcePlaylist ? (
                                                <PlaylistLink
                                                    playlist={sourcePlaylist}
                                                    onStart={exitForNavigation}
                                                    compact
                                                />
                                            ) : (
                                                'Local library'
                                            )}
                                            {playlists.length > 1 && (
                                                <span title="More playlists">+{playlists.length - 1}</span>
                                            )}
                                        </p>
                                    )}
                                </div>
                            </div>
                            <div className="grid min-w-0 gap-2">
                                <div
                                    className="flex items-center justify-center gap-1"
                                    role="group"
                                    aria-label="Playback controls"
                                >
                                    <button
                                        type="button"
                                        aria-label="Shuffle"
                                        aria-pressed={shuffled}
                                        title={shuffled ? 'Shuffle on' : 'Shuffle off'}
                                        data-active={shuffled || undefined}
                                        onClick={() => commit(toggleShuffle(queueRef.current))}
                                        className="playback-action relative"
                                    >
                                        <Icon name="shuffle" className="size-5" />
                                        {shuffled && (
                                            <span
                                                aria-hidden="true"
                                                className="absolute bottom-0.5 size-1 rounded-full bg-current"
                                            />
                                        )}
                                    </button>
                                    <Control
                                        label="Previous track"
                                        icon="previous"
                                        disabled={queue.index <= 0}
                                        onClick={() => {
                                            const latest = queueRef.current;
                                            select(latest, latest.index - 1);
                                        }}
                                    />
                                    <Control
                                        label={playing ? 'Pause' : 'Play'}
                                        icon={playing ? 'pause' : 'play'}
                                        disabled={!dockTrack}
                                        onClick={toggle}
                                        primary
                                    />
                                    <Control
                                        label="Next track"
                                        icon="next"
                                        disabled={!canGoNext}
                                        onClick={() => advance('next')}
                                    />
                                    <button
                                        type="button"
                                        aria-label={`Repeat: ${repeat}`}
                                        title={`Repeat: ${repeat}`}
                                        data-active={repeat !== 'Off' || undefined}
                                        onClick={() => setRepeat((mode) => nextRepeat[mode])}
                                        className="playback-action flex-col gap-0 text-[0.625rem] leading-none"
                                    >
                                        <Icon name="repeat" className="size-4" />
                                        {repeat}
                                    </button>
                                </div>
                                <PlaybackTimeline variant="dock" />
                            </div>
                            <div className="flex min-w-0 items-center justify-center gap-2 lg:justify-end">
                                <button
                                    type="button"
                                    aria-label="Mute"
                                    aria-pressed={muted}
                                    title={muted ? 'Unmute' : 'Mute'}
                                    onClick={() => {
                                        const audio = audioRef.current;
                                        if (audio) audio.muted = !audio.muted;
                                    }}
                                    className="playback-action"
                                >
                                    <Icon name={muted ? 'muted' : 'volume'} className="size-5" />
                                </button>
                                <input
                                    type="range"
                                    aria-label="Volume"
                                    aria-valuetext={`${volume}%`}
                                    min={0}
                                    max={100}
                                    value={volume}
                                    onChange={(event) => {
                                        const audio = audioRef.current;
                                        if (audio) {
                                            audio.volume = event.currentTarget.valueAsNumber / 100;
                                            audio.muted = false;
                                            setVolume(event.currentTarget.valueAsNumber);
                                        }
                                    }}
                                    className={`h-9 w-24 min-w-0 cursor-pointer sm:h-8 ${muted ? 'accent-line' : 'accent-action'}`}
                                />
                                <button
                                    ref={fullScreenButton}
                                    type="button"
                                    aria-label={expanded ? 'Exit full screen' : 'Full screen'}
                                    title={expanded ? 'Exit full screen' : 'Full screen'}
                                    disabled={!dockTrack}
                                    onClick={expanded ? exitFullScreen : enterFullScreen}
                                    className="playback-action shrink-0"
                                >
                                    <Icon name={expanded ? 'exitFullScreen' : 'fullScreen'} className="size-5" />
                                </button>
                            </div>
                            <p role="status" className={error ? 'col-span-full text-xs text-error' : 'sr-only'}>
                                {error}
                            </p>
                        </div>
                    </div>
                </section>
            </Timeline.Provider>
        </div>
    );

    return <Playback.Provider value={playback}>{layout}</Playback.Provider>;
}

function PlaylistLink({
    playlist,
    onStart,
    compact = false,
}: {
    playlist: Pick<Playlist, 'id' | 'title'>;
    onStart: () => void;
    compact?: boolean;
}) {
    return (
        <Link
            href={`/playlists/${playlist.id}`}
            onStart={onStart}
            title={playlist.title}
            className={`rounded underline decoration-line underline-offset-2 hover:text-action${compact ? ' truncate' : ''}`}
        >
            {playlist.title}
        </Link>
    );
}

function Control({
    label,
    icon,
    disabled = false,
    onClick,
    primary = false,
}: {
    label: string;
    icon: IconName;
    disabled?: boolean;
    onClick: () => void;
    primary?: boolean;
}) {
    return (
        <button
            type="button"
            aria-label={label}
            aria-disabled={disabled || undefined}
            data-prominent={(primary && !disabled) || undefined}
            tabIndex={disabled ? -1 : undefined}
            onClick={disabled ? undefined : onClick}
            className="playback-action aria-disabled:opacity-40"
        >
            <Icon name={icon} className="size-5" />
        </button>
    );
}
