import { useRef, useState, type RefObject } from 'react';
import PlaylistPicker from '@/components/PlaylistPicker';
import type { Track } from '@/types/library';

type Selection = Pick<Track, 'id' | 'title'>;

export function usePlaylistPicker(fallback?: RefObject<HTMLElement | null>) {
    const [track, setTrack] = useState<Selection>();
    const opener = useRef<HTMLElement>(null);

    function open(track: Selection) {
        opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        setTrack(track);
    }

    function close() {
        setTrack(undefined);
        const target = opener.current;
        const origin =
            target?.isConnected && target !== document.body
                ? target
                : (fallback?.current ?? document.querySelector('main'));
        origin?.focus({ preventScroll: true });
    }

    return { open, picker: track && <PlaylistPicker key={track.id} track={track} onClose={close} /> };
}
