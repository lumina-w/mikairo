/// <reference types="vitest/config" />
import { getViteConfig } from 'astro/config';

export default getViteConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      // DOM wiring in src/scripts is covered by the Playwright suite.
      include: ['src/utils/**', 'src/scripts/consent-store.ts'],
      thresholds: { statements: 80, lines: 80, functions: 80, branches: 70 },
    },
  },
});
