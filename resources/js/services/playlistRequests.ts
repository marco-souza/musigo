type Visit = {
    only: string[];
    onCancelToken: (token: { cancel: () => void }) => void;
    onFinish: () => void;
};

type PlaylistTransport = {
    poll: (interval: number, options: Visit, config: { mode: 'rest' }) => { destroy: () => void };
};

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
