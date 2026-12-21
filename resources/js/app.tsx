import '../css/app.css';
import { createInertiaApp } from '@inertiajs/react';
import LibraryLayout from './layouts/LibraryLayout';

void createInertiaApp({
    serverHead: true,
    layout: () => LibraryLayout,
    progress: {
        color: 'var(--color-action)',
    },
});
