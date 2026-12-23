export default function PlaylistURL({ source, error }: { source?: string; error?: string }) {
    return (
        <div className="grid gap-2">
            <label htmlFor="playlist-url" className="font-medium">
                YouTube playlist URL
            </label>
            <input
                id="playlist-url"
                name="url"
                type="url"
                autoComplete="off"
                spellCheck={false}
                placeholder="https://www.youtube.com/playlist?list=…"
                defaultValue={source ? `https://www.youtube.com/playlist?list=${source}` : ''}
                required
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'playlist-url-error playlist-help' : 'playlist-help'}
                className="min-h-11 w-full min-w-0 rounded-lg border border-line bg-canvas px-3 text-base placeholder:text-muted aria-invalid:border-error sm:text-sm"
            />
            {error && (
                <p id="playlist-url-error" role="alert" className="text-error">
                    {error}
                </p>
            )}
            <p id="playlist-help" className="text-muted">
                {source
                    ? 'Changing the source resets the track list and check status. Local downloads stay in your library. YouTube is not contacted.'
                    : 'Saving a link does not check YouTube or download tracks.'}
            </p>
        </div>
    );
}
