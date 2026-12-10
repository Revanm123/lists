import { defineConfig } from 'vite';

// JSX is handled by Vite itself from tsconfig, so no React plugin is needed.
export default defineConfig({
  server: { port: 5173, strictPort: false },
});
