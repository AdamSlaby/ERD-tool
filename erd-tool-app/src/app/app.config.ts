import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Everything the template shows that mxgraph callbacks change is a signal, so Angular
    // knows when to update the view without zone.js.
    provideZonelessChangeDetection(),
  ],
};
