import Icon from '@/components/Icon';

const sizes = { thumbnail: 'size-12', cover: 'w-full', compact: 'size-8' };

export default function Artwork({ url, size = 'thumbnail' }: { url: string | null; size?: keyof typeof sizes }) {
    return (
        <span
            aria-hidden="true"
            className={`relative grid aspect-square shrink-0 place-items-center overflow-hidden rounded-lg bg-linear-to-br from-raised to-surface text-muted ${sizes[size]}`}
        >
            {url && /^\/[a-z0-9]/i.test(url) ? (
                <img
                    key={url}
                    alt=""
                    src={url}
                    loading="lazy"
                    onError={({ currentTarget }) => (currentTarget.hidden = true)}
                    className="peer absolute inset-0 size-full object-cover"
                />
            ) : null}
            <span className="grid size-1/2 max-h-24 max-w-24 place-items-center rounded-full border border-line/50 peer-[:not([hidden])]:hidden">
                <Icon name="music" className="size-1/2" />
            </span>
        </span>
    );
}
