import '../css/app.css';
import { createInertiaApp } from '@inertiajs/react';
import LibraryLayout from './layouts/LibraryLayout';

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
        console.warn('Musigo could not enable the server recovery page.', error);
    });
}

void createInertiaApp({
    serverHead: true,
    layout: () => LibraryLayout,
    progress: {
        color: 'var(--color-action)',
    },
});
