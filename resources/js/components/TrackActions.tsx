import { useId, useRef } from 'react';
import Icon, { type IconName } from '@/components/Icon';

export type TrackAction = { label: string; icon: IconName; onSelect: () => void; opensDialog?: boolean };

export default function TrackActions({
    title,
    actions,
    className,
}: {
    title: string;
    actions: TrackAction[];
    className: string;
}) {
    const id = useId();
    const trigger = useRef<HTMLButtonElement>(null);
    const popover = useRef<HTMLDivElement>(null);
    return (
        <>
            <button
                ref={trigger}
                type="button"
                aria-label={`Track actions for ${title}`}
                title="Track actions"
                popoverTarget={id}
                className={`playback-action ${className}`}
            >
                <Icon name="more" className="size-5" />
            </button>
            <div
                ref={popover}
                id={id}
                popover="auto"
                className="action-popover max-lg:[position-area:block-start_span-inline-start]"
            >
                {actions.map(({ label, icon, onSelect, opensDialog }) => (
                    <button
                        key={label}
                        type="button"
                        aria-haspopup={opensDialog ? 'dialog' : undefined}
                        className="flex min-h-11 w-full items-center gap-2 rounded px-3 text-left font-medium hover:bg-raised"
                        onClick={() => {
                            popover.current?.hidePopover();
                            trigger.current?.focus();
                            onSelect();
                        }}
                    >
                        <Icon name={icon} /> {label}
                    </button>
                ))}
            </div>
        </>
    );
}
