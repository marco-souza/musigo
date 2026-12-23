type Visit = {
    only: string[];
    onCancelToken: (token: { cancel: () => void }) => void;
    onFinish: () => void;
};

type Transport = {
    poll: (interval: number, options: Visit, config: { mode: 'rest' }) => { destroy: () => void };
};

export function pollMedia(router: Transport, owner: number | 'library') {
    let cancel: (() => void) | undefined;
    const poll = router.poll(
        1000,
        {
            only:
                owner === 'library'
                    ? ['tracks', 'playlistsByTrack', 'mediaBusy', 'downloadingVideo', 'downloadFailures']
                    : ['playlist', 'memberships', 'sync'],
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
