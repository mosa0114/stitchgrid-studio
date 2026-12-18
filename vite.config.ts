import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        id: './',
        name: 'E∞M',
        short_name: 'E∞M',
        description:
          'E∞M — استوديو شامل لباترونات الشبكة والبكسل والفرشاة الناعمة ومربعات الجراني ورموز الكروشيه',
        theme_color: '#991B1B',
        background_color: '#1A060A',
        display: 'standalone',
        start_url: './',
        scope: './',
        dir: 'rtl',
        lang: 'ar',
        icons: [
          {
            src: 'icon-eim-red-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icon-eim-red-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icon-eim-red-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icon-eim-red-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('craft-color-codes')) return 'craft-colors-db';
          if (id.includes('jspdf') || id.includes('html2canvas') || id.includes('dompurify')) {
            return 'pdf-export-vendor';
          }
          if (id.includes('culori') || id.includes('image-q') || id.includes('perfect-freehand')) {
            return 'graphics-color-engines';
          }
          if (id.includes('node_modules')) return 'react-core-vendor';
        },
      },
    },
  },
  server: {
    port: 5179,
    host: true,
  },
});
