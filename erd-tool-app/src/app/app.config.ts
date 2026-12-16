import {
    ApplicationConfig,
    isDevMode,
    provideBrowserGlobalErrorListeners,
    provideCheckNoChangesConfig,
    provideZonelessChangeDetection,
} from '@angular/core';

export const appConfig: ApplicationConfig = {
    providers: [
        provideBrowserGlobalErrorListeners(),
        // Everything the template shows that mxgraph callbacks change is a signal, so Angular
        // knows when to update the view without zone.js.
        provideZonelessChangeDetection(),
        // Development builds report, as a console error, any binding that changed without
        // Angular being told; the Playwright suite fails on console errors.
        ...(isDevMode() ? [provideCheckNoChangesConfig({ exhaustive: true, interval: 500 })] : []),
    ],
};
