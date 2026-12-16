import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';

// Workspace packages are TypeScript source, so they are bundled into the main
// process; real npm dependencies (better-sqlite3, the Anthropic SDK) stay external.
const bundled = ['@hollow/shared', '@hollow/engine', '@hollow/core'];

export default defineConfig({
  main: {
    build: { externalizeDeps: { exclude: bundled } },
    // Playtest builds carry the debug panel (D63). A release build is made with HOLLOW_RELEASE=1.
    define: { __HOLLOW_RELEASE__: JSON.stringify(process.env.HOLLOW_RELEASE === '1') },
  },
  preload: {
    // Sandboxed preload scripts must be CommonJS.
    build: {
      externalizeDeps: { exclude: bundled },
      rollupOptions: { output: { format: 'cjs', entryFileNames: '[name].cjs' } },
    },
  },
  renderer: {
    root: resolve(import.meta.dirname, 'src/renderer'),
    build: { rollupOptions: { input: resolve(import.meta.dirname, 'src/renderer/index.html') } },
    plugins: [react()],
  },
});
