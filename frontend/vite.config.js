import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Forward /api to the Node server so we don't need CORS in development.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:4000' } },
});
