import StatusLabel from '@/components/StatusLabel';

const checkedAtFormat = new Intl.DateTimeFormat('en', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
});

const checkedOnFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });

export default function PlaylistCheckStatus({
    checkedAt,
    compact = false,
}: {
    checkedAt: string | null;
    compact?: boolean;
}) {
    if (!checkedAt) return <StatusLabel icon="clock">Not checked</StatusLabel>;

    const date = new Date(checkedAt);
    return (
        <StatusLabel icon="clock">
            {compact ? 'Checked ' : 'Last successful check: '}
            <time dateTime={checkedAt}>
                {compact ? checkedOnFormat.format(date) : `${checkedAtFormat.format(date)} UTC`}
            </time>
        </StatusLabel>
    );
}
