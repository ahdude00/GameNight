import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 3,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  // Ekran kartı olmayan makinede 3B bütün işlemciyi ister: diğerleri bitince, teker teker koşar.
  // Playwright grep'i grubun adında da arar; bu yüzden adında 3B geçmez.
  projects: [
    { name: 'site', grepInvert: /3B/ },
    { name: 'agir', grep: /3B/, dependencies: ['site'], workers: 1 },
  ],
  use: { baseURL: 'http://127.0.0.1:4173', trace: 'off', viewport: { width: 390, height: 844 }, locale: 'tr-TR', deviceScaleFactor: process.env.SHOTS ? 2 : 1 },
  webServer: {
    command: 'npx vite build --outDir node_modules/.e2e --emptyOutDir --logLevel warn && npx vite preview --outDir node_modules/.e2e --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    env: { VITE_EMULATOR: '1', VITE_TEST_GAME: '1' },
    reuseExistingServer: !process.env.CI,
  },
});
