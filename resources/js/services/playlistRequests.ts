export type DeletionPreview = {
    title: string;
    files: { title: string; name: string }[];
    confirmation: string;
    problem: string;
};

type Visit = {
    only: string[];
    onCancelToken: (token: { cancel: () => void }) => void;
    onFinish: () => void;
};

type PlaylistTransport = {
    reload: (options: Visit & { onSuccess: (page: { props: Record<string, unknown> }) => void }) => void;
    poll: (interval: number, options: Visit, config: { mode: 'rest' }) => { destroy: () => void };
};

export function requestDeletePreview(
    router: Pick<PlaylistTransport, 'reload'>,
    playlistId: number,
    signal: AbortSignal,
    onResult: (preview?: DeletionPreview) => void,
) {
    if (signal.aborted) return;
    let preview: DeletionPreview | undefined;
    let cancel: (() => void) | undefined;
    router.reload({
        only: ['deletion', 'errors', 'sync'],
        onCancelToken: (token) => {
            cancel = () => token.cancel();
            if (signal.aborted) cancel();
            else signal.addEventListener('abort', cancel, { once: true });
        },
        onSuccess: ({ props }) => {
            if (!signal.aborted && (props.playlist as { id?: number } | undefined)?.id === playlistId) {
                preview = props.deletion as DeletionPreview | undefined;
            }
        },
        onFinish: () => {
            if (cancel) signal.removeEventListener('abort', cancel);
            if (!signal.aborted) onResult(preview);
        },
    });
}

export function pollPlaylist(router: Pick<PlaylistTransport, 'poll'>) {
    let cancel: (() => void) | undefined;
    const poll = router.poll(
        1000,
        {
            only: ['playlist', 'memberships', 'sync'],
            onCancelToken: (token) => {
                cancel = () => token.cancel();
            },
            onFinish: () => {
                cancel = undefined;
            },
        },
        { mode: 'rest' },
    );
    return () => {
        poll.destroy();
        cancel?.();
    };
}
