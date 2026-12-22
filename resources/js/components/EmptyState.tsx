import type { ReactNode } from 'react';
import Artwork from '@/components/Artwork';

export default function EmptyState({
    title,
    children,
    action,
}: {
    title: string;
    children: ReactNode;
    action?: ReactNode;
}) {
    return (
        <div className="grid justify-items-center gap-4 rounded-lg border border-line/30 bg-surface px-4 py-8 text-center sm:px-8">
            <Artwork url={null} />
            <div className="grid gap-1">
                <h2 className="text-base font-semibold">{title}</h2>
                <p className="max-w-sm text-muted">{children}</p>
            </div>
            {action}
        </div>
    );
}
