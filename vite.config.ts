import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'node:path'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // Disable in dev to keep HMR fast and avoid stale caches.
      devOptions: { enabled: false },
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'FUMES Feeding Program Monitor',
        short_name: 'FUMES SBFP',
        description:
          'Francisco Ubay Memorial Elementary School — School-Based Feeding Program monitor.',
        theme_color: '#2563eb',
        background_color: '#f8fafc',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
      workbox: {
        // Pre-cache the app shell so /attendance/:id/scan loads offline.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        runtimeCaching: [
          // Supabase API: prefer network, but fall back to cache (so the
          // scan page can read stale student lookups while offline).
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/rest/v1/'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'fumes-supabase-rest',
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 },
            },
          },
          // Auth requests stay network-only — never serve a stale token.
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/auth/v1/'),
            handler: 'NetworkOnly',
          },
        ],
        // Skip very large bundles from precache to keep installs fast.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5373,
    strictPort: false,
    host: '0.0.0.0',
    allowedHosts: true,
    cors: true,
  },
})
