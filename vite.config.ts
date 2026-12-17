import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Server battle berjalan di port 8787 (lihat server/index.js).
// Saat development, Vite meneruskan /ws ke server tersebut.
// VITE_BASE diisi "/Coretan/" saat build untuk GitHub Pages (lihat .github/workflows/pages.yml).
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/ws': { target: 'ws://localhost:8787', ws: true },
    },
  },
});
