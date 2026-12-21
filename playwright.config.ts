import { defineConfig } from '@playwright/test';

const PUERTO = '3210';
// NAVEGADOR=chrome usa el Chrome instalado en vez del Chromium de Playwright.
const canal = process.env.NAVEGADOR;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PUERTO}`,
    locale: 'es-ES',
    actionTimeout: 5000,
    trace: 'retain-on-failure',
    ...(canal ? { channel: canal } : {}),
  },
  webServer: {
    command: 'npm run build && npm run start:servidor',
    url: `http://localhost:${PUERTO}/api/perfiles`,
    // Base en memoria: las pruebas nunca tocan los datos reales.
    env: { PUERTO, DATOS: ':memory:' },
    reuseExistingServer: false,
  },
});
