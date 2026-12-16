import * as path from 'path';

import { defineConfig, devices } from '@playwright/test';

// Folder with the built app (Angular 22 writes to dist/erd-tool-app/browser).
// Override with E2E_APP_DIR.
const appDir = path.resolve(__dirname, process.env.E2E_APP_DIR ?? '../dist/erd-tool-app/browser');

// Port 4200 is reserved for another project on this machine. Never reuse a server
// already listening on the port: it might not be ours.
const port = Number(process.env.E2E_PORT ?? 4300);
const baseURL = `http://127.0.0.1:${port}`;

// The static server from this project's own dependencies (not npx, which may fetch it).
const httpServer = path.resolve(__dirname, '../node_modules/.bin/http-server');

export default defineConfig({
    testDir: './tests',
    // Keep results under e2e/ (ignored there), also when the suite is started from the project root.
    outputDir: path.resolve(__dirname, 'test-results'),
    // Text snapshots (generated SQL) are platform independent: no browser/OS suffix.
    snapshotPathTemplate: '{testDir}/__snapshots__/{testFileName}/{arg}{ext}',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: 0,
    reporter: [['list']],
    use: {
        baseURL,
        trace: 'retain-on-failure',
        viewport: { width: 1600, height: 1000 },
    },
    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'], viewport: { width: 1600, height: 1000 } },
        },
    ],
    webServer: {
        command: `"${httpServer}" "${appDir}" -p ${port} -a 127.0.0.1 -c-1 --silent`,
        url: baseURL,
        reuseExistingServer: false,
        timeout: 30_000,
    },
});
