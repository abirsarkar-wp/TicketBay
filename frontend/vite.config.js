import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // In development the API runs separately; proxying /api avoids CORS.
  server: { proxy: { '/api': 'http://localhost:4000' } },
});
