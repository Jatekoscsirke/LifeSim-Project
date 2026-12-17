import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/test/**/*.test.ts', 'apps/desktop/test/**/*.test.ts'],
    environment: 'node',
    // The Windows CI runner is sometimes 2-3x slower than usual; tests that play whole
    // scenes through the service took 6-7 s there and hit the default 5 s limit.
    testTimeout: 20000,
  },
});
