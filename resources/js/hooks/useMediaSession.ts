import { useEffect } from 'react';
import { bindMediaActions, type MediaActions } from '@/services/mediaSession';

export function useMediaSession(
    active: boolean,
    playing: boolean,
    { play, pause, previoustrack, nexttrack }: MediaActions,
) {
    useEffect(() => {
        if (active) return bindMediaActions(navigator.mediaSession, { play, pause, previoustrack, nexttrack });
    }, [active, play, pause, previoustrack, nexttrack]);

    useEffect(() => {
        if (active && navigator.mediaSession) navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
    }, [active, playing]);
}
