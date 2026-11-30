import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  workers: 1,
  use: {
    baseURL: 'http://localhost:4200',
    // Si no se ha descargado el navegador de Playwright: CHROME_PATH=/bin/google-chrome
    launchOptions: { executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] }
  },
  webServer: [
    { command: 'npm run dev:api', cwd: '../..', url: 'http://localhost:3000/health', reuseExistingServer: true },
    { command: 'npm run dev:admin', cwd: '../..', url: 'http://localhost:4200', reuseExistingServer: true }
  ],
  projects: [
    { name: 'a11y', testIgnore: '**/*.video.spec.ts' },
    {
      name: 'video',
      testMatch: '**/*.video.spec.ts',
      use: { viewport: { width: 1280, height: 720 }, video: { mode: 'on', size: { width: 1280, height: 720 } } }
    }
  ]
})
