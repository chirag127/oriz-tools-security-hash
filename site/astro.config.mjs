// @ts-check
import { defineConfig } from 'astro/config'
import react from '@astrojs/react'
import sitemap from '@astrojs/sitemap'
import { AstroPWAIntegration as AstroPWA } from '@vite-pwa/astro'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  site: 'https://oriz.in',
  base: '/apps/hash/',
  output: 'static',
  integrations: [
    react(),
    sitemap(),
    AstroPWA({
      base: '/apps/hash/',
      scope: '/apps/hash/',
      registerType: 'autoUpdate',
      injectRegister: null,
      manifest: {
        name: 'oriz Hash',
        short_name: 'Hash',
        id: '/apps/hash/',
        start_url: '/apps/hash/',
        scope: '/apps/hash/',
        display: 'standalone',
        orientation: 'any',
        lang: 'en',
        dir: 'ltr',
        description: 'Browser-based crypto and hash tools. Optional AI can send a generic hash question or password-pattern metadata to third-party providers.',
        categories: ['tools'],
        background_color: '#f7f5f0',
        theme_color: '#f7f5f0',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-256.png', sizes: '256x256', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-384.png', sizes: '384x384', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
        screenshots: [
          { src: 'screenshots/desktop.png', sizes: '1280x800', type: 'image/png', form_factor: 'wide', label: 'Vault — desktop' },
          { src: 'screenshots/mobile.png', sizes: '390x844', type: 'image/png', label: 'Vault — mobile' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{html,js,css,svg,png,ico,woff,woff2}', 'THIRD_PARTY_NOTICES.txt'],
        navigateFallback: '/apps/hash/',
        // This single-page app has no path-based routes; never serve its shell for assets or legal URLs.
        navigateFallbackAllowlist: [/^\/apps\/hash\/(?:\?.*)?$/],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/([^/]*\.)?(g4f\.dev|pollinations\.ai)\//,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'oriz-hash-ai-calls',
              expiration: { maxEntries: 32, maxAgeSeconds: 60 * 60 * 24 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
})
