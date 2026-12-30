import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

type WorkboxOptions = { globPatterns: string[]; navigateFallbackAllowlist: RegExp[]; navigateFallbackDenylist?: RegExp[] }
type PwaOptions = { workbox: WorkboxOptions }
const pwa = vi.hoisted(() => ({ options: undefined as PwaOptions | undefined }))
vi.mock('astro/config', () => ({ defineConfig: (config: unknown) => config }))
vi.mock('@astrojs/react', () => ({ default: () => ({}) }))
vi.mock('@astrojs/sitemap', () => ({ default: () => ({}) }))
vi.mock('@tailwindcss/vite', () => ({ default: () => ({}) }))
vi.mock('@vite-pwa/astro', () => ({ AstroPWAIntegration: (options: PwaOptions) => { pwa.options = options; return {} } }))

import '../astro.config.mjs'

let matchesNavigation: (path: string, mode?: string) => boolean
beforeAll(async () => {
  vi.stubGlobal('self', { __WB_DISABLE_DEV_LOGS: true })
  // Load Workbox after installing its service-worker globals; resolve it from the PWA integration.
  const require = createRequire(import.meta.resolve('@vite-pwa/astro/package.json'))
  // The transitive dependency is resolved at runtime, so its module shape is not statically available.
  const { NavigationRoute } = await import(pathToFileURL(require.resolve('@vite-pwa/workbox-swkit/routing')).href) as {
    NavigationRoute: new (handler: () => Promise<Response>, options: { allowlist: RegExp[]; denylist?: RegExp[] }) => {
      match: (input: { url: URL; request: { mode: string } }) => unknown
    }
  }
  if (!pwa.options) throw new Error('PWA integration options unavailable')
  const { navigateFallbackAllowlist, navigateFallbackDenylist } = pwa.options.workbox
  const route = new NavigationRoute(() => Promise.resolve(new Response('shell')), {
    allowlist: navigateFallbackAllowlist,
    denylist: navigateFallbackDenylist,
  })
  matchesNavigation = (path, mode = 'navigate') => Boolean(route.match({
    url: new URL(path, 'https://oriz.in'),
    request: { mode },
  }))
})
afterAll(() => vi.unstubAllGlobals())

describe('offline navigation fallback', () => {
  it.each(['/apps/hash/', '/apps/hash/?from=home', '/apps/hash/?asset=.txt'])('serves the app shell for its mounted route %s', path => {
    expect(matchesNavigation(path)).toBe(true)
  })

  it.each([
    '/apps/hash/THIRD_PARTY_NOTICES.txt',
    '/apps/hash/THIRD_PARTY_NOTICES.txt?offline=1',
    '/apps/hash/.well-known/security.txt',
    '/apps/hash/llms.txt',
    '/apps/hash/manifest.webmanifest',
    '/apps/hash/icons/icon-192.png',
    '/apps/hash/_astro/app.js',
    '/apps/hash/legal/privacy/',
    '/apps/hash/unknown',
    '/apps/hash-other/',
  ])('does not substitute the shell for %s', path => {
    expect(matchesNavigation(path)).toBe(false)
  })

  it('does not route non-navigation requests for the mounted root', () => {
    expect(matchesNavigation('/apps/hash/', 'cors')).toBe(false)
  })

  it('includes the third-party notice in the precache manifest', async () => {
    if (!pwa.options) throw new Error('PWA integration options unavailable')
    const require = createRequire(import.meta.resolve('@vite-pwa/astro/package.json'))
    // The installed transitive Workbox builder is resolved from its parent integration.
    const { getManifest } = await import(pathToFileURL(require.resolve('@vite-pwa/workbox-build')).href) as {
      getManifest: (options: { globDirectory: string; globPatterns: string[] }) => Promise<{ manifestEntries: { url: string }[] }>
    }
    const result = await getManifest({
      globDirectory: fileURLToPath(new URL('../public/', import.meta.url)),
      globPatterns: pwa.options.workbox.globPatterns,
    })
    expect(result.manifestEntries.some(entry => entry.url === 'THIRD_PARTY_NOTICES.txt')).toBe(true)
  })
})
