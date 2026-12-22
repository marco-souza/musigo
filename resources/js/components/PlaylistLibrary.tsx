import { Form } from '@inertiajs/react';
import { useRef } from 'react';
import TrackRow from '@/components/TrackRow';
import type { Track } from '@/types/library';

export default function PlaylistLibrary({
    playlistId,
    tracks,
    members,
}: {
    playlistId: number;
    tracks: Track[];
    members: (Track | null | undefined)[];
}) {
    const addedIds = new Set(members.map((track) => track?.id));
    return (
        <section aria-labelledby="playlist-library" className="grid gap-3">
            <h2 id="playlist-library" className="text-base font-semibold">
                Add from library
            </h2>
            {tracks.length === 0 ? (
                <p className="text-muted">No downloaded tracks yet.</p>
            ) : (
                <ul role="list" className="border-t border-line/30">
                    {tracks.map((track, index) => (
                        <li key={track.id}>
                            <TrackRow
                                track={track}
                                queue={tracks}
                                index={index}
                                action={
                                    track.playable ? (
                                        <AddTrack
                                            playlistId={playlistId}
                                            track={track}
                                            added={addedIds.has(track.id)}
                                        />
                                    ) : addedIds.has(track.id) ? (
                                        <span className="text-muted">Added</span>
                                    ) : undefined
                                }
                            />
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

function AddTrack({ playlistId, track, added }: { playlistId: number; track: Track; added: boolean }) {
    const button = useRef<HTMLButtonElement>(null);
    const restoreScroll = useRef<() => void>(undefined);

    function rememberScroll() {
        const trigger = button.current;
        const region = trigger?.closest('[scroll-region]');
        if (!trigger || !region) return;
        const top = trigger.getBoundingClientRect().top;
        const scroll = region.scrollTop;
        // A new playlist row above this section shifts the button even when Inertia preserves scrollTop.
        restoreScroll.current = () => {
            if (trigger.isConnected && region.scrollTop === scroll) {
                region.scrollTop += trigger.getBoundingClientRect().top - top;
            }
        };
    }

    return (
        <Form
            action={`/library/${track.id}/playlists`}
            method="post"
            errorBag={`add-track-${track.id}`}
            options={{ preserveScroll: true }}
            onBefore={rememberScroll}
            onSuccess={() => {
                if (restoreScroll.current) requestAnimationFrame(restoreScroll.current);
            }}
        >
            {({ errors, processing }) => (
                <>
                    <input type="hidden" name="playlist_id" value={playlistId} />
                    <input type="hidden" name="return_to_playlist" value="1" />
                    <button
                        ref={button}
                        type={added || processing ? 'button' : 'submit'}
                        aria-disabled={added || processing || undefined}
                        aria-label={added ? `${track.title} already added` : `Add ${track.title} to playlist`}
                        className="toolbar-action"
                    >
                        <span aria-live="polite">{added ? 'Added' : processing ? 'Adding…' : 'Add'}</span>
                    </button>
                    {errors.playlist_id && (
                        <p role="alert" className="text-error">
                            {errors.playlist_id}
                        </p>
                    )}
                </>
            )}
        </Form>
    );
}
