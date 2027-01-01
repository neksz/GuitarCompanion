const CACHE_NAME = 'guitar-companion-v1'
// Filled in by vite.web.config.ts. Empty during development, which turns pruning off.
const BUILD_ASSETS = []
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
]

// The shell and the files it refers to have to come from the same build, or the app is a blank
// page offline. So every file of this build is stored first, then the shell, past the HTTP cache.
// If anything fails, the install fails: the old worker and its files stay, and it is tried again.
async function precacheBuild() {
  const cache = await caches.open(CACHE_NAME)
  const stored = new Set((await cache.keys()).map((request) => request.url))
  const missing = BUILD_ASSETS.filter(
    (name) => !stored.has(new URL(name, self.registration.scope).href)
  )
  await cache.addAll(missing)
  await cache.addAll(CORE_ASSETS.map((url) => new Request(url, { cache: 'reload' })))
}

// Install event: Pre-cache this build
self.addEventListener('install', (event) => {
  event.waitUntil(precacheBuild().then(() => self.skipWaiting()))
})

// Hashed files pile up with every release; keep only the ones this build uses
async function pruneOldAssets() {
  if (BUILD_ASSETS.length === 0) return
  const current = new Set(BUILD_ASSETS.map((name) => new URL(name, self.registration.scope).href))
  const assetsUrl = new URL('assets/', self.registration.scope).href
  const cache = await caches.open(CACHE_NAME)
  const requests = await cache.keys()
  await Promise.all(
    requests
      .filter((request) => request.url.startsWith(assetsUrl) && !current.has(request.url))
      .map((request) => cache.delete(request))
  )
}

// Activate event: Clean up previous caches and claim clients
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) {
              return caches.delete(key)
            }
          })
        )
      )
      .then(pruneOldAssets)
      .then(() => self.clients.claim())
  )
})

// Fetch event: Network-first for navigation, Cache-first for hashed static assets
self.addEventListener('fetch', (event) => {
  const { request } = event

  // Only handle http/https GET requests
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (!url.protocol.startsWith('http')) return

  // Skip caching external MEGA API and streaming endpoints
  if (url.hostname.includes('mega.co.nz') || url.hostname.includes('mega.io')) {
    return
  }

  // HTML navigation: Network-first, fallback to the shell stored at install. The response is not
  // stored: it can belong to another build than the files kept in the cache.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => (await caches.match('./index.html')) || Response.error())
    )
    return
  }

  // Static assets (CSS, JS, images, fonts): Cache-first with network fallback and caching
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse
      }

      return fetch(request)
        .then((networkResponse) => {
          if (
            !networkResponse ||
            networkResponse.status !== 200 ||
            networkResponse.type !== 'basic'
          ) {
            return networkResponse
          }

          const responseToCache = networkResponse.clone()
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseToCache)
          })

          return networkResponse
        })
        .catch(() => {
          // If offline and not in cache, let it fail gracefully
          return Promise.reject(new Error('Network offline'))
        })
    })
  )
})
