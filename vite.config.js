import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['Gemini_Generated_Image_7gg9ig7gg9ig7gg9.png', 'assets/rationai-logo.png', 'shield-icon.svg'],
      manifest: {
        name: 'IronRation • Tactical Hostel Nutrition & Training',
        short_name: 'IronRation',
        description: 'Tactical hostel nutrition planning, mess hall analytics, and progressive training engine for cadets.',
        theme_color: '#0f172a',
        background_color: '#faf8ff',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          {
            src: '/Gemini_Generated_Image_7gg9ig7gg9ig7gg9.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          }
        ]
      }
    })
  ],
  server: {
    port: 5173,
    host: true,
  },
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-router-dom'],
  },
});

