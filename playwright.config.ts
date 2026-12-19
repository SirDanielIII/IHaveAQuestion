import {defineConfig, devices} from '@playwright/test';

export default defineConfig({
    testDir: './tests',
    fullyParallel: true,
    forbidOnly: Boolean(process.env.CI),
    use: {
        baseURL: 'http://127.0.0.1:4173/projects/ihaveaquestion/',
        trace: 'retain-on-failure',
    },
    // Exercise the production bundle and its deployment subpath, including asset URLs.
    webServer: {
        command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
        url: 'http://127.0.0.1:4173/projects/ihaveaquestion/',
        reuseExistingServer: false,
    },
    projects: [
        {name: 'desktop-chromium', use: {...devices['Desktop Chrome']}},
        {name: 'mobile-chromium', use: {...devices['Pixel 7']}},
        {name: 'mobile-webkit', use: {...devices['iPhone 13']}},
    ],
});
