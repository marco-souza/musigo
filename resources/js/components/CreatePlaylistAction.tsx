import { Form, usePage } from '@inertiajs/react';
import { useEffect, useId, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import PlaylistURL from '@/components/PlaylistURL';

const titles = { youtube: 'Add YouTube playlist', local: 'Create local playlist' };
type PlaylistKind = keyof typeof titles;

export default function CreatePlaylistAction() {
    const initial = usePage().flash.playlist_form;
    const [kind, setKind] = useState<PlaylistKind | undefined>(
        initial === 'local' || initial === 'youtube' ? initial : undefined,
    );
    const id = useId();
    const menu = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);

    function open(form: PlaylistKind) {
        menu.current?.hidePopover();
        setKind(form);
    }

    return (
        <>
            <button
                ref={trigger}
                type="button"
                popoverTarget={id}
                className="primary-action min-h-11 lg:min-h-10 lg:rounded-full"
            >
                <Icon name="plus" />
                Add playlist
            </button>
            <div ref={menu} id={id} popover="auto" className="action-popover">
                <button
                    type="button"
                    aria-haspopup="dialog"
                    className="playlist-create-option"
                    onClick={() => open('youtube')}
                >
                    {titles.youtube}
                </button>
                <button
                    type="button"
                    aria-haspopup="dialog"
                    className="playlist-create-option"
                    onClick={() => open('local')}
                >
                    {titles.local}
                </button>
            </div>
            {kind && (
                <CreatePlaylistDialog
                    kind={kind}
                    onClose={() => {
                        setKind(undefined);
                        trigger.current?.focus({ preventScroll: true });
                    }}
                />
            )}
        </>
    );
}

function CreatePlaylistDialog({ kind, onClose }: { kind: PlaylistKind; onClose: () => void }) {
    const dialog = useRef<HTMLDialogElement>(null);
    const id = useId();
    const local = kind === 'local';
    const title = titles[kind];
    useEffect(() => dialog.current?.showModal(), []);

    return (
        <Form
            action={local ? '/playlists/local' : '/playlists'}
            method="post"
            noValidate
            cancelOnUnmount
            options={{ preserveScroll: true }}
            onSuccess={() => dialog.current?.close()}
            onError={() => dialog.current?.querySelector('input')?.focus()}
        >
            {({ errors, processing }) => (
                <dialog
                    ref={dialog}
                    className="m-auto max-h-[calc(100dvh-1rem)] w-[min(28rem,calc(100%-1rem))] max-w-none overflow-y-auto rounded-xl border border-line bg-surface p-4 text-ink backdrop:bg-black/70 sm:p-6"
                    aria-labelledby={`${id}-title`}
                    onClose={onClose}
                    onCancel={(event) => {
                        if (processing) event.preventDefault();
                    }}
                >
                    <div className="grid gap-4">
                        <h2 id={`${id}-title`} className="text-lg font-semibold">
                            {title}
                        </h2>
                        {local ? (
                            <div className="grid gap-2">
                                <label htmlFor={`${id}-name`} className="font-medium">
                                    Playlist name
                                </label>
                                <input
                                    id={`${id}-name`}
                                    name="title"
                                    autoComplete="off"
                                    maxLength={255}
                                    required
                                    aria-invalid={Boolean(errors.title)}
                                    aria-describedby={errors.title ? `${id}-error` : undefined}
                                    className="min-h-11 w-full rounded-lg border border-line bg-canvas px-3 text-base aria-invalid:border-error sm:text-sm"
                                />
                                {errors.title && (
                                    <p id={`${id}-error`} role="alert" className="text-error">
                                        {errors.title}
                                    </p>
                                )}
                            </div>
                        ) : (
                            <PlaylistURL error={errors.url} />
                        )}
                        <div className="flex flex-wrap justify-end gap-2">
                            <button
                                type="button"
                                disabled={processing}
                                className="secondary-action min-h-11"
                                onClick={() => dialog.current?.close()}
                            >
                                Cancel
                            </button>
                            <button type="submit" disabled={processing} className="primary-action min-h-11">
                                {processing ? 'Saving playlist…' : local ? 'Create playlist' : 'Add playlist'}
                            </button>
                        </div>
                    </div>
                </dialog>
            )}
        </Form>
    );
}
