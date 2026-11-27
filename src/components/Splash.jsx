import { useEffect, useState } from 'react'

// Animasi pembuka: tampil sekali saat KursiKu pertama kali dibuka di perangkat ini.
// - Tandai sudah dilihat di localStorage (cadangan sessionStorage). Kalau keduanya tidak bisa dipakai, tidak tampil, supaya tidak berulang tiap muat.
// - Buka alamat dengan ?intro=1 untuk memutar ulang (berguna saat demo).
// - Pengguna yang meminta gerak dikurangi (setelan sistem, termasuk "Animation effects" Windows yang dimatikan) tetap melihat
//   pembukanya, tetapi diam dan lebih singkat. Tidak tampil di halaman tiket atau admin.
// - Bisa dilewati dengan klik di mana saja, Enter, Spasi, atau Escape.
const KEY = 'kursiku_intro_seen'
const SHOW_MS = 2700 // lama tampil sebelum mulai memudar
const SHOW_MS_STILL = 1400 // versi diam (gerak dikurangi)
const FADE_MS = 500

function decide() {
  if (typeof window === 'undefined') return false
  const { pathname, search } = window.location
  if (pathname.startsWith('/tiket') || pathname.startsWith('/admin')) return false
  if (new URLSearchParams(search).get('intro') === '1') return true
  // hanya membaca di sini; penanda ditulis di efek di bawah (fungsi ini bisa dipanggil dua kali oleh React StrictMode)
  for (const store of ['localStorage', 'sessionStorage']) {
    try {
      return !window[store].getItem(KEY)
    } catch {
      /* coba penyimpanan berikutnya */
    }
  }
  return false
}

const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function markSeen() {
  for (const store of ['localStorage', 'sessionStorage']) {
    try {
      window[store].setItem(KEY, '1')
      return
    } catch {
      /* coba penyimpanan berikutnya */
    }
  }
}

export default function Splash() {
  const [phase, setPhase] = useState(() => (decide() ? 'in' : 'off'))

  useEffect(() => {
    if (phase !== 'in') return
    markSeen()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const t1 = setTimeout(() => setPhase('out'), reducedMotion() ? SHOW_MS_STILL : SHOW_MS)
    return () => {
      clearTimeout(t1)
      document.body.style.overflow = prev
    }
  }, [phase])

  useEffect(() => {
    if (phase !== 'out') return
    const t = setTimeout(() => setPhase('off'), FADE_MS)
    return () => clearTimeout(t)
  }, [phase])

  useEffect(() => {
    if (phase === 'off') return
    const onKey = (e) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') setPhase('out')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase])

  if (phase === 'off') return null

  const word = 'KursiKu'
  return (
    <div
      className={`intro ${phase === 'out' ? 'intro-out' : ''}`}
      onClick={() => setPhase('out')}
      role="status"
      aria-label="KursiKu sedang dibuka"
    >
      <div className="intro-stage">
        <div className="intro-ring" aria-hidden="true" />
        <div className="intro-ring intro-ring-2" aria-hidden="true" />
        <div className="intro-tile" aria-hidden="true">
          {/* kursi bioskop dirakit dari empat bagian: sandaran, dua sandaran tangan, dudukan */}
          <svg viewBox="0 0 24 24" className="intro-seat" fill="currentColor">
            <rect className="intro-part intro-p1" x="5" y="2" width="14" height="11" rx="3" />
            <rect className="intro-part intro-p2" x="1.5" y="9" width="5" height="10" rx="2" />
            <rect className="intro-part intro-p3" x="17.5" y="9" width="5" height="10" rx="2" />
            <rect className="intro-part intro-p4" x="5" y="14" width="14" height="6" rx="2" />
          </svg>
        </div>
        <p className="intro-word font-display" aria-hidden="true">
          {word.split('').map((ch, i) => (
            <span key={i} style={{ animationDelay: `${0.95 + i * 0.06}s` }}>
              {ch}
            </span>
          ))}
        </p>
        <p className="intro-tag">Nonton tanpa ribet, kursi terbaik kami carikan</p>
      </div>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          setPhase('out')
        }}
        className="intro-skip"
      >
        Lewati
      </button>
    </div>
  )
}
