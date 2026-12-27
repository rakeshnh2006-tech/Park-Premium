import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    host: true,
  },
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'leaflet', test: /node_modules\/leaflet/ },
            { name: 'recharts', test: /node_modules\/recharts/ },
            { name: 'motion', test: /node_modules\/framer-motion/ },
            { name: 'supabase', test: /node_modules\/@supabase/ },
          ],
        },
      },
    },
  },
});
