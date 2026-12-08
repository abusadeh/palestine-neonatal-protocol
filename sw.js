const CACHE_NAME = 'neonatal-protocol-v1.2.1';

// The book and the PDF.js library hardly ever change, so they live in a cache of their own that a new
// release keeps. The code after "book" is the start of the PDF's SHA-256: when the book file changes,
// change it here (twice) and in app.js, so no device keeps showing the old book. A test checks this.
const BOOK_CACHE = 'neonatal-book-29471ee7';
const BOOK_ASSETS = [
  './protocol.pdf?book=29471ee7',
  './lib/pdf.min.mjs',
  './lib/pdf.worker.min.mjs'
];

const CORE_ASSETS = [
  './',
  './index.html',
  './style.css?v=1.2.1',
  './search.js?v=1.2.1',
  './emergency-data.js?v=1.2.1',
  './app.js?v=1.2.1',
  './manifest.json',
  './protocols.json',
  './pages_text.json',
  './icon-192.png',
  './icon-512.png'
];

async function precache() {
  const core = await caches.open(CACHE_NAME);
  const book = await caches.open(BOOK_CACHE);
  const missing = [];
  for (const asset of BOOK_ASSETS) {
    if (!(await book.match(asset))) missing.push(asset);
  }
  try {
    await Promise.all([core.addAll(CORE_ASSETS), book.addAll(missing)]);
  } catch (err) {
    console.warn('[SW] Pre-caching partial failure:', err);
  }
}

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(precache());
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.map(key => {
          if (key !== CACHE_NAME && key !== BOOK_CACHE) return caches.delete(key);
        })
      );
    }).then(() => self.clients.claim())
  );
});

function cacheFirst(request, cacheName) {
  return caches.match(request).then(cached => {
    if (cached) return cached;
    return fetch(request).then(res => {
      if (res && res.status === 200) {
        const clone = res.clone();
        caches.open(cacheName).then(cache => cache.put(request, clone));
      }
      return res;
    });
  });
}

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const isBookFile = url.pathname.endsWith('.pdf') || url.pathname.includes('/lib/');
  const isImage = url.pathname.endsWith('.png') || url.pathname.endsWith('.ico');

  if (isBookFile) {
    // The book and PDF.js: cache-first, each address always holds the same bytes
    event.respondWith(cacheFirst(event.request, BOOK_CACHE));
  } else if (isImage) {
    event.respondWith(cacheFirst(event.request, CACHE_NAME));
  } else {
    // Network-first for the code and data, so an update is never held back by the cache
    event.respondWith(
      fetch(event.request)
        .then(response => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => {
          return caches.match(event.request).then(cached => {
            if (cached) return cached;
            if (event.request.headers.get('accept')?.includes('text/html')) {
              return caches.match('./index.html');
            }
          });
        })
    );
  }
});
