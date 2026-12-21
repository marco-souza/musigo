import { Form, Head, Link } from '@inertiajs/react';
import Icon from '../../components/Icon';
import PlaylistURL from '../../components/PlaylistURL';

export default function Create() {
    return (
        <div className="grid max-w-xl gap-6">
            <Head title="Add playlist · Musigo" />
            <h1 className="text-2xl font-semibold">Add playlist</h1>
            <Form
                action="/playlists"
                method="post"
                noValidate
                className="grid gap-6 rounded-lg border border-line/30 bg-surface p-4 sm:p-6"
            >
                {({ errors, processing }) => (
                    <>
                        <PlaylistURL error={errors.url} />
                        <div className="flex flex-wrap gap-2">
                            <button type="submit" disabled={processing} className="primary-action">
                                <Icon name="plus" />
                                {processing ? 'Adding playlist…' : 'Add playlist'}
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
