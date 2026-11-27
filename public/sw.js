// Service worker KursiKu. Sengaja dibuat kecil dan hati-hati:
// - Hanya menyentuh permintaan GET ke alamat KursiKu sendiri. Supabase, TMDB, dan pembayaran tidak pernah dicegat,
//   jadi data kursi, pesanan, dan login selalu diambil langsung dari server (tidak ada data basi).
// - Berkas statis (js, css, ikon) disimpan setelah pertama kali diunduh, supaya aplikasi terbuka lebih cepat.
// - Halaman: ambil dari jaringan dulu; kalau offline, tampilkan kerangka aplikasi yang tersimpan.
const VERSION = 'kursiku-v1'
const SHELL = ['/', '/manifest.webmanifest', '/favicon.svg', '/icons/icon-192.png', '/icons/icon-512.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  // buka halaman: jaringan dulu, kerangka tersimpan kalau offline
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(VERSION).then((c) => c.put('/', copy))
          return res
        })
        .catch(() => caches.match('/'))
    )
    return
  }

  // berkas statis hasil build (nama berkas sudah memuat hash, jadi aman disimpan) dan ikon
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone()
              caches.open(VERSION).then((c) => c.put(req, copy))
            }
            return res
          })
      )
    )
  }
})
