export default function YouTubeURL({
    source,
    error,
    video = false,
}: {
    source?: string;
    error?: string;
    video?: boolean;
}) {
    const id = video ? 'video-url' : 'playlist-url';
    return (
        <div className="grid gap-2">
            <label htmlFor={id} className="font-medium">
                YouTube {video ? 'video' : 'playlist'} URL
            </label>
            <input
                id={id}
                name="url"
                type="url"
                autoComplete="off"
                spellCheck={false}
                placeholder={video ? 'https://www.youtube.com/watch?v=…' : 'https://www.youtube.com/playlist?list=…'}
                defaultValue={source ? `https://www.youtube.com/playlist?list=${source}` : ''}
                required
                aria-invalid={Boolean(error)}
                aria-describedby={error ? `${id}-error ${id}-help` : `${id}-help`}
                className="min-h-11 w-full min-w-0 rounded-lg border border-line bg-canvas px-3 text-base placeholder:text-muted aria-invalid:border-error sm:text-sm"
            />
            {error && (
                <p id={`${id}-error`} role="alert" className="text-error">
                    {error}
                </p>
            )}
            <p id={`${id}-help`} className="text-muted">
                {video
                    ? 'Use a YouTube watch or youtu.be link. Only this video’s audio will be downloaded.'
                    : source
                      ? 'Changing the source resets the track list and check status. Local downloads stay in your library. YouTube is not contacted.'
                      : 'Saving a link does not check YouTube or download tracks.'}
            </p>
        </div>
    );
}
