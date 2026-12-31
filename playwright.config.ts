import { defineConfig, devices } from '@playwright/test';

// Las cédulas y la dirección de verdad no entran en las pruebas ni en lo que
// dejan: dist-pruebas, trazas e informes.
for (const clave of Object.keys(process.env)) {
  if (/^LEGAL_(?:CEDULA|DIRECCION)/i.test(clave)) delete process.env[clave];
}

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4321',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4321',
    url: 'http://localhost:4321',
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      SITIO_URL: 'https://ejemplo.com',
      SITIO_DEMO: '',
      SITIO_PRUEBAS: '1',
    },
  },
});
