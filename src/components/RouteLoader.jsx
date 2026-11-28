import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'

// Animasi singkat saat pindah halaman: kotak ikon kursi dirakit lalu tulisan KursiKu muncul, sama seperti animasi pembuka
// tetapi lebih kecil dan cepat (sekitar 0,9 detik). Tidak menghalangi klik. Tidak tampil di halaman admin dan tiket.
// Pemuatan pertama tidak ikut karena sudah ditangani Splash.
const LIFE_MS = 950

export default function RouteLoader() {
  const { pathname } = useLocation()
  const prev = useRef(pathname)
  const [run, setRun] = useState(0)

  useEffect(() => {
    if (prev.current === pathname) return
    prev.current = pathname
    if (pathname.startsWith('/tiket') || pathname.startsWith('/admin')) return
    setRun((k) => k + 1)
    const t = setTimeout(() => setRun(0), LIFE_MS)
    return () => clearTimeout(t)
  }, [pathname])

  if (!run) return null
  const word = 'KursiKu'
  return (
    <div key={run} className="rl" aria-hidden="true">
      <div className="rl-stage">
        <div className="rl-tile">
          <svg viewBox="0 0 24 24" className="rl-seat" fill="currentColor">
            <rect className="rl-part rl-p1" x="5" y="2" width="14" height="11" rx="3" />
            <rect className="rl-part rl-p2" x="1.5" y="9" width="5" height="10" rx="2" />
            <rect className="rl-part rl-p3" x="17.5" y="9" width="5" height="10" rx="2" />
            <rect className="rl-part rl-p4" x="5" y="14" width="14" height="6" rx="2" />
          </svg>
        </div>
        <p className="rl-word font-display">
          {word.split('').map((ch, i) => (
            <span key={i} style={{ animationDelay: `${0.4 + i * 0.035}s` }}>
              {ch}
            </span>
          ))}
        </p>
      </div>
    </div>
  )
}
