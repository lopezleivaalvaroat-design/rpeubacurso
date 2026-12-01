import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 180_000,
  workers: 1,
  use: {
    baseURL: 'http://localhost:4202',
    viewport: { width: 1280, height: 720 },
    video: { mode: 'on', size: { width: 1280, height: 720 } },
    // Si no se ha descargado el navegador de Playwright: CHROME_PATH=/bin/google-chrome
    launchOptions: { executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] }
  },
  webServer: [
    { command: 'npm run dev:api', cwd: '../..', url: 'http://localhost:3000/health', reuseExistingServer: true },
    { command: 'npm run dev:clientes', cwd: '../..', url: 'http://localhost:4202', reuseExistingServer: true }
  ]
})
