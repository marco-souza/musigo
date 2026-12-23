import { Link } from '@inertiajs/react';
import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import Artwork from '@/components/Artwork';
import Icon, { type IconName } from '@/components/Icon';
import PlayerQueue from '@/components/PlayerQueue';
import WaveformSeek, { formatTime } from '@/components/WaveformSeek';
import { PlaybackContext, TimelineContext } from '@/hooks/usePlayback';
import { usePlaybackController } from '@/hooks/usePlaybackController';
import { useSidebarWidth } from '@/hooks/useSidebarWidth';
import { fadeDuration } from '@/services/crossfade';
import type { Playlist } from '@/types/library';

export default function Player({
    navigation,
    topbar,
    children,
}: {
    navigation: (sidebar: { collapsed: boolean; onNavigate: () => void }) => ReactNode;
    topbar: (sidebar: {
        collapsed: boolean;
        expanded: boolean;
        onNavigate: () => void;
        onToggle: () => void;
    }) => ReactNode;
    children: ReactNode;
}) {
    const rootRef = useRef<HTMLDivElement>(null);
    const browseRef = useRef<HTMLDivElement>(null);
    const fullScreenButton = useRef<HTMLButtonElement>(null);
    const restoreView = useRef<{ scrollTop: number; opener: HTMLElement | null; fromQueue: boolean } | null>(null);
    const [expanded, setExpanded] = useState(false);
    const queueButton = useRef<HTMLButtonElement>(null);
    const queueId = useId();
    const [open, setOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const collapsed = sidebarCollapsed && !open;
    const { width, divider } = useSidebarWidth();
    const {
        audio,
        queue,
        repeat,
        notice,
        playFrom,
        addToQueue,
        toggle,
        playQueued,
        moveQueued,
        removeQueued,
        previous,
        next,
        cycleRepeat,
        shuffle,
        autoDJ,
        toggleAutoDJ,
        fadeSeconds,
        setFadeSeconds,
    } = usePlaybackController();
    const {
        error,
        status,
        level: { volume, muted },
    } = audio;
    const playing = status === 'playing';
    const finished = status === 'finished';
    const current = queue.entries[queue.index];
    const shuffled = queue.originalUpcoming !== undefined;
    const currentTrackId = current?.track.id;
    const currentPlaylistId = current?.playlistId;
    const upcoming = useMemo(() => queue.entries.slice(queue.index + 1), [queue]);
    const canGoNext = current && (upcoming.length > 0 || (repeat === 'All' && queue.entries.length > 1));
    const dockTrack = (current ?? upcoming[0])?.track;
    const playlists = dockTrack?.playlists ?? [];
    const sourcePlaylist = playlists[0];
    const timeline = { selected: Boolean(current), ...audio.timeline };
    const { duration } = timeline;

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

    const removeFromQueue = useCallback(
        (key: number) => {
            if (!removeQueued(key)) return;
            setOpen(false);
            exitFullScreen();
            browseRef.current?.querySelector('main')?.focus({ preventScroll: true });
        },
        [removeQueued, exitFullScreen],
    );

    const layout = (
        <div
            ref={rootRef}
            style={{ '--sidebar-width': collapsed ? '4rem' : `${width}px` } as CSSProperties}
            className="grid h-dvh grid-rows-[auto_auto_minmax(0,1fr)_auto_auto] bg-canvas @container-size lg:grid-cols-[var(--sidebar-width)_minmax(0,1fr)] lg:grid-rows-[auto_auto_minmax(0,1fr)_auto] lg:[reading-flow:grid-rows]"
            onKeyDown={(event) => {
                if (expanded && event.key === 'Escape' && !event.defaultPrevented) {
                    event.preventDefault();
                    exitFullScreen();
                }
            }}
        >
            <TimelineContext.Provider value={timeline}>
                {navigation({ collapsed, onNavigate: exitForNavigation })}
                {!collapsed && (
                    <div
                        role="separator"
                        aria-label="Resize sidebar"
                        aria-orientation="vertical"
                        aria-controls="library-navigation"
                        tabIndex={0}
                        title="Drag to resize sidebar. Double-click to reset."
                        {...divider}
                        className="z-1 col-start-1 row-start-2 row-end-4 hidden w-3 translate-x-1/2 cursor-col-resize touch-none justify-self-end select-none before:mx-auto before:block before:h-full before:w-px before:bg-line/30 hover:before:bg-action focus-visible:outline-none focus-visible:before:w-1 focus-visible:before:bg-action data-dragging:before:w-0.5 data-dragging:before:bg-action lg:block"
                    />
                )}
                {topbar({ collapsed, expanded, onNavigate: exitForNavigation, onToggle: toggleSidebar })}
                <div className="relative col-start-1 row-start-3 flex min-h-0 min-w-0 flex-col @container-size lg:col-start-2 lg:row-span-2 lg:row-start-2">
                    <div
                        ref={browseRef}
                        scroll-region=""
                        inert={expanded}
                        className={`relative min-h-0 flex-1 overflow-y-auto overscroll-y-contain scroll-py-2${expanded ? ' invisible' : ''}`}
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
                        onMove={moveQueued}
                        onRemove={removeFromQueue}
                    />
                )}
                {audio.elements.map((element, index) => (
                    <audio key={index} hidden preload="auto" {...element} />
                ))}
                <div role="status" className="sr-only">
                    <span key={notice.count}>{notice.message}</span>
                </div>
                <section
                    aria-label="Audio player"
                    className="player-dock col-span-full row-start-5 min-w-0 bg-surface lg:row-start-4"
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
                        <div className="grid grid-cols-1 items-center gap-2 px-4 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] lg:gap-x-6 lg:px-8">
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
                                        onClick={shuffle}
                                        className="playback-action relative"
                                    >
                                        <Icon name="shuffle" className="size-5" />
                                        {shuffled && <ModeDot />}
                                    </button>
                                    <Control
                                        label="Previous track"
                                        icon="previous"
                                        disabled={queue.index <= 0}
                                        onClick={previous}
                                    />
                                    <Control
                                        label={playing ? 'Pause' : 'Play'}
                                        icon={playing ? 'pause' : 'play'}
                                        disabled={!dockTrack}
                                        onClick={toggle}
                                        primary
                                    />
                                    <Control label="Next track" icon="next" disabled={!canGoNext} onClick={next} />
                                    <button
                                        type="button"
                                        aria-label={`Repeat: ${repeat}`}
                                        title={`Repeat: ${repeat}`}
                                        data-active={repeat !== 'Off' || undefined}
                                        onClick={cycleRepeat}
                                        className="playback-action relative"
                                    >
                                        <Icon name={repeat === 'One' ? 'repeatOne' : 'repeat'} />
                                        {repeat !== 'Off' && <ModeDot />}
                                    </button>
                                </div>
                                <WaveformSeek variant="dock" {...timeline} />
                            </div>
                            <div className="flex min-w-0 items-center justify-center gap-2 lg:justify-end">
                                <AutoDJControl
                                    active={autoDJ}
                                    toggle={toggleAutoDJ}
                                    seconds={fadeSeconds}
                                    save={setFadeSeconds}
                                />
                                <button
                                    type="button"
                                    aria-label="Mute"
                                    aria-pressed={muted}
                                    title={muted ? 'Unmute' : 'Mute'}
                                    onClick={audio.toggleMute}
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
                                    onChange={(event) => audio.changeVolume(event.currentTarget.valueAsNumber)}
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
            </TimelineContext.Provider>
        </div>
    );

    return <PlaybackContext.Provider value={playback}>{layout}</PlaybackContext.Provider>;
}

function AutoDJControl({
    active,
    toggle,
    seconds,
    save,
}: {
    active: boolean;
    toggle: () => void;
    seconds: number;
    save: (value: number) => void;
}) {
    const button = useRef<HTMLButtonElement>(null);
    const popover = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLInputElement>(null);

    function open() {
        if (!popover.current || !input.current) return;
        input.current.value = String(seconds);
        popover.current.showPopover();
        input.current.focus();
        input.current.select();
    }

    function close() {
        popover.current?.hidePopover();
        button.current?.focus({ preventScroll: true });
    }

    return (
        <>
            <button
                ref={button}
                type="button"
                aria-label="Auto DJ"
                aria-pressed={active}
                aria-description="Right-click or press Shift+F10 to set the transition duration."
                aria-keyshortcuts="Shift+F10"
                title={`Auto DJ: ${active ? 'On' : 'Off'} · ${seconds}s — Right-click to change duration`}
                data-active={active || undefined}
                onClick={toggle}
                onContextMenu={(event) => {
                    event.preventDefault();
                    open();
                }}
                onKeyDown={(event) => {
                    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
                        event.preventDefault();
                        open();
                    }
                }}
                className="playback-action relative [anchor-name:--auto-dj]"
            >
                <Icon name="turntable" />
                {active && <ModeDot />}
            </button>
            <div
                ref={popover}
                popover="auto"
                role="dialog"
                aria-label="Transition duration"
                className="action-popover cursor-default p-2 [position-anchor:--auto-dj] [position-area:block-start_span-inline-end]"
                onClick={(event) => event.stopPropagation()}
                onBeforeToggle={(event) => {
                    const field = input.current;
                    if (event.newState === 'closed' && field?.validity.valid && field.valueAsNumber !== seconds) {
                        save(field.valueAsNumber);
                    }
                }}
                onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                        event.preventDefault();
                        event.stopPropagation();
                        if (input.current) input.current.value = String(seconds);
                        close();
                    }
                }}
            >
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        className="playback-action"
                        aria-label="Decrease duration by one second"
                        onClick={() => input.current?.stepDown()}
                    >
                        <Icon name="minus" />
                    </button>
                    <input
                        ref={input}
                        aria-label="Transition duration in seconds"
                        title="Transition duration in seconds"
                        type="number"
                        required
                        min={fadeDuration.min}
                        max={fadeDuration.max}
                        step={1}
                        className="h-9 w-12 rounded border border-line bg-canvas text-center tabular-nums invalid:border-error [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                        onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                                event.preventDefault();
                                if (event.currentTarget.reportValidity()) close();
                            }
                        }}
                    />
                    <button
                        type="button"
                        className="playback-action"
                        aria-label="Increase duration by one second"
                        onClick={() => input.current?.stepUp()}
                    >
                        <Icon name="plus" />
                    </button>
                </div>
            </div>
        </>
    );
}

function ModeDot() {
    return <span aria-hidden="true" className="absolute bottom-0.5 size-1 rounded-full bg-current" />;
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
