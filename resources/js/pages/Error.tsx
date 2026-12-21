interface Props {
    error: {
        status: number;
        message: string;
    };
}

export default function Error({ error }: Props) {
    return (
        <div className="flex items-center gap-4">
            <h1 className="border-r border-line pr-4 text-2xl font-semibold">{error.status}</h1>
            <p>{error.message}</p>
        </div>
    );
}
