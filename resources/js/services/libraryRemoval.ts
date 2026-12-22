export type RemovalPreview = {
    title: string;
    local_playlists: string[];
    confirmation: string;
    problem: string;
};

export type RemovalReview =
    | { status: 'loading'; notice: string }
    | { status: 'ready'; notice: string; preview?: RemovalPreview };

type ReviewAction = { type: 'review'; notice: string } | { type: 'resolved'; preview?: RemovalPreview };

export function removalReview(state: RemovalReview, action: ReviewAction): RemovalReview {
    return action.type === 'review'
        ? { status: 'loading', notice: action.notice }
        : { status: 'ready', notice: state.notice, preview: action.preview };
}

export async function requestRemovalPreview(
    get: typeof fetch,
    url: string,
    signal: AbortSignal,
    onResult: (preview?: RemovalPreview) => void,
) {
    if (signal.aborted) return;
    let preview: RemovalPreview | undefined;
    try {
        const response = await get(url, { signal, headers: { Accept: 'application/json' } });
        if (response.ok) preview = (await response.json()) as RemovalPreview;
    } catch {
        // A failed preview never enables removal.
    }
    if (!signal.aborted) onResult(preview);
}
