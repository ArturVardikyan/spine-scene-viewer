import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset paths: the build works from any GitHub Pages sub-path.
  base: './',
  plugins: [react()],
  server: { port: 5190, strictPort: true },
  test: { include: ['tests/**/*.test.{ts,tsx}'], environment: 'node' },
});
