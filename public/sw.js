// Service worker Nihongo Journey (ditulis tangan, tanpa dependensi).
// Strategi selaras header deploy: HTML tidak immutable sehingga navigasi
// network-first, sedangkan aset ter-hash di /assets/ immutable (cache-first).
// CACHE_NAME di-inject saat build dari hash aset (vite.config.ts plugin
// 'sw-cache-version') — jangan hardcode versi di sini. Worker baru TIDAK
// langsung skipWaiting: aplikasi menampilkan prompt muat-ulang dan
// mengirim pesan SKIP_WAITING setelah pengguna menyetujuinya, agar tab
// lama tidak tertukar ke chunk lazy yang sudah tidak ada di server.

const CACHE_NAME = '__CACHE_VERSION__';
const PRECACHE_URLS = ['/', '/index.html', '/manifest.webmanifest'];

function offlineResponse() {
  return new Response('Offline', {
    status: 503,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

async function putIfOk(key, response) {
  try {
    if (!response || !response.ok) return;
    const cache = await caches.open(CACHE_NAME);
    await cache.put(key, response.clone());
  } catch {
    // Cache penuh / respons opaque: abaikan, jangan gagalkan halaman.
  }
}

async function cacheFirst(request) {
  try {
    const cached = await caches.match(request);
    if (cached) return cached;
  } catch {
    // Lanjut ke network.
  }
  try {
    const response = await fetch(request);
    await putIfOk(request, response);
    return response || offlineResponse();
  } catch {
    try {
      const cached = await caches.match(request);
      if (cached) return cached;
    } catch {
      // Jatuh ke respons offline di bawah.
    }
    return offlineResponse();
  }
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    await putIfOk(request, response);
    return response || offlineResponse();
  } catch {
    try {
      const cached = await caches.match(request);
      if (cached) return cached;
    } catch {
      // Jatuh ke respons offline di bawah.
    }
    return offlineResponse();
  }
}

async function navigationNetworkFirst(request) {
  try {
    const response = await fetch(request);
    // Shell terbaru selalu disimpan di /index.html agar fallback offline
    // untuk semua route SPA memakai HTML yang sama dengan yang terakhir dimuat online.
    await putIfOk('/index.html', response);
    return response || offlineResponse();
  } catch {
    try {
      const cached = (await caches.match('/index.html')) || (await caches.match('/'));
      if (cached) return cached;
    } catch {
      // Jatuh ke respons offline di bawah.
    }
    return offlineResponse();
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(CACHE_NAME);
        await cache.addAll(PRECACHE_URLS);
      } catch {
        // Precache gagal sebagian tidak boleh menghalangi aktivasi.
      }
    })(),
  );
});

// Aktivasi worker baru hanya atas persetujuan pengguna (prompt di aplikasi).
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting().catch(() => {});
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const names = await caches.keys();
        await Promise.all(
          names
            .filter((name) => name !== CACHE_NAME)
            .map((name) => caches.delete(name).catch(() => false)),
        );
      } catch {
        // Diabaikan.
      }
      try {
        await self.clients.claim();
      } catch {
        // Diabaikan.
      }
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  try {
    const { request } = event;
    if (request.method !== 'GET') return;

    let url;
    try {
      url = new URL(request.url);
    } catch {
      return;
    }

    if (request.mode === 'navigate') {
      event.respondWith(navigationNetworkFirst(request).catch(() => offlineResponse()));
      return;
    }

    if (url.origin === self.location.origin && url.pathname.startsWith('/assets/')) {
      event.respondWith(cacheFirst(request).catch(() => offlineResponse()));
      return;
    }

    if (url.origin === self.location.origin && url.pathname.startsWith('/audio/')) {
      // Generated listening MP3s: cache-first so repeat plays and offline
      // listening work after the first streaming play.
      event.respondWith(cacheFirst(request).catch(() => offlineResponse()));
      return;
    }

    if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
      // stale-while-revalidate: mulai refresh network segera, sajikan cache bila ada.
      const networkPromise = fetch(request)
        .then(async (response) => {
          await putIfOk(request, response);
          return response;
        })
        .catch(() => undefined);
      try {
        event.waitUntil(networkPromise.then(() => undefined).catch(() => undefined));
      } catch {
        // Diabaikan.
      }
      event.respondWith(
        (async () => {
          try {
            const cached = await caches.match(request);
            if (cached) return cached;
            const response = await networkPromise;
            return response || offlineResponse();
          } catch {
            return offlineResponse();
          }
        })().catch(() => offlineResponse()),
      );
      return;
    }

    event.respondWith(networkFirst(request).catch(() => offlineResponse()));
  } catch {
    try {
      event.respondWith(Promise.resolve(offlineResponse()));
    } catch {
      // Tidak ada yang bisa dilakukan; jangan lempar ke halaman.
    }
  }
});
