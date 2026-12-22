import type { ReactNode } from 'react';
import Icon, { type IconName } from '@/components/Icon';

const colors = {
    muted: 'text-muted',
    success: 'text-success',
    error: 'text-error',
    playback: 'text-action',
};

export default function StatusLabel({
    children,
    icon,
    tone = 'muted',
}: {
    children: ReactNode;
    icon?: IconName;
    tone?: keyof typeof colors;
}) {
    return (
        <span className={`inline-flex min-w-0 items-start gap-1 text-xs ${colors[tone]}`}>
            {icon && <Icon name={icon} className="mt-px size-3.5" />}
            <span className="min-w-0 wrap-anywhere">{children}</span>
        </span>
    );
}
