import { Form, Head, Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import PlaylistURL from '@/components/PlaylistURL';

export default function Create({ local }: { local: boolean }) {
    const title = local ? 'Create local playlist' : 'Add YouTube playlist';
    return (
        <div className="grid max-w-xl gap-6">
            <Head title={`${title} · Musigo`} />
            <h1 className="text-2xl font-semibold">{title}</h1>
            <Form
                action={local ? '/playlists/local' : '/playlists'}
                method="post"
                noValidate
                className="grid gap-6 rounded-lg border border-line/30 bg-surface p-4 sm:p-6"
            >
                {({ errors, processing }) => (
                    <>
                        {local ? (
                            <div className="grid gap-2">
                                <label htmlFor="playlist-name" className="font-medium">
                                    Playlist name
                                </label>
                                <input
                                    id="playlist-name"
                                    name="title"
                                    autoComplete="off"
                                    maxLength={255}
                                    required
                                    aria-invalid={Boolean(errors.title)}
                                    aria-describedby={errors.title ? 'playlist-name-error' : undefined}
                                    className="min-h-10 w-full rounded-lg border border-line bg-canvas px-3 aria-invalid:border-error"
                                />
                                {errors.title && (
                                    <p id="playlist-name-error" role="alert" className="text-error">
                                        {errors.title}
                                    </p>
                                )}
                            </div>
                        ) : (
                            <PlaylistURL error={errors.url} />
                        )}
                        <div className="flex flex-wrap gap-2">
                            <button type="submit" disabled={processing} className="primary-action">
                                <Icon name="plus" />
                                {processing ? 'Saving playlist…' : title}
                            </button>
                            <Link href="/" className="secondary-action">
                                Cancel
                            </Link>
                        </div>
                    </>
                )}
            </Form>
        </div>
    );
}
