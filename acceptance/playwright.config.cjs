// Tests the build in dist/, so run `pnpm build` first.
const { defineConfig } = require('@playwright/test');

const app = 'http://localhost:8360';
const storage = 'http://localhost:8361';

module.exports = defineConfig({
    testDir: '.',
    testMatch: '*.spec.cjs',
    timeout: 60_000,
    expect: { timeout: 15_000 },
    workers: 1,
    forbidOnly: !!process.env.CI,
    use: { baseURL: app, locale: 'en-US', serviceWorkers: 'block', trace: 'retain-on-failure' },
    webServer: [
        { command: 'pnpm exec vite preview --host localhost --port 8360 --strictPort', cwd: '..', url: app },
        { command: 'node rs-stub/storage-server.cjs 8361', url: storage },
    ],
});
