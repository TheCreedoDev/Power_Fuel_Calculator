import { defineConfig } from 'vite';

// For local development: run the backend with DATA_DIR=. node server/server.ts
export default defineConfig({ server: { proxy: { '/api': 'http://localhost:3000' } } });
