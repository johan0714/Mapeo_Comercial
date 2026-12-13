import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    strictPort: false,
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 40,
            },
            {
              name: 'leaflet-vendor',
              test: /[\\/]node_modules[\\/]leaflet[\\/]/,
              priority: 35,
            },
            {
              name: 'forms-vendor',
              test: /[\\/]node_modules[\\/](react-hook-form|@hookform|zod)[\\/]/,
              priority: 30,
            },
            {
              name: 'offline-vendor',
              test: /[\\/]node_modules[\\/](dexie|zustand)[\\/]/,
              priority: 25,
            },
            {
              name: 'capacitor-vendor',
              test: /[\\/]node_modules[\\/]@capacitor/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
});
