import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZoneChangeDetection,
} from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Zone-based change detection: AppComponent changes its fields from inside mxgraph
    // event callbacks (addSideFormListener), and only zone.js notices those changes.
    provideZoneChangeDetection(),
  ],
};
