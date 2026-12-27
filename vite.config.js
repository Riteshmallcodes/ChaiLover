import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the built site works from a GitHub Pages sub-path
// such as /ChaiLover/ without any server rewrites.
// Build output goes to docs/ so GitHub Pages can serve it from main + /docs.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { outDir: 'docs', emptyOutDir: true },
});
