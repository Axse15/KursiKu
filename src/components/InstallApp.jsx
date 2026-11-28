import { useEffect, useRef, useState } from 'react'

// Tombol "Pasang aplikasi" di header.
// - Chrome, Edge, Android: memakai kejadian beforeinstallprompt, jadi satu ketukan membuka kotak pemasangan bawaan browser.
// - iPhone/iPad (Safari): tidak ada kotak pemasangan, jadi tombol membuka petunjuk "Tambah ke Layar Utama".
// - Sudah terpasang (dibuka dari ikon aplikasi) atau browser tidak mendukung: tombol tidak tampil.
const isStandalone = () =>
  (typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches) ||
  (typeof navigator !== 'undefined' && navigator.standalone === true)

const isIos = () =>
  typeof navigator !== 'undefined' &&
  (/iphone|ipad|ipod/i.test(navigator.userAgent) ||
    // iPadOS baru mengaku sebagai Mac, bedanya layar sentuh
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))

export default function InstallApp() {
  const [deferred, setDeferred] = useState(null)
  const [installed, setInstalled] = useState(isStandalone)
  const [help, setHelp] = useState(false)
  const box = useRef(null)
  const ios = isIos()

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault() // tahan kotak bawaan, kita tampilkan lewat tombol sendiri
      setDeferred(e)
    }
    const onInstalled = () => {
      setInstalled(true)
      setDeferred(null)
      setHelp(false)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  // petunjuk iOS: tutup saat klik di luar atau tekan Escape
  useEffect(() => {
    if (!help) return
    const onDown = (e) => {
      if (box.current && !box.current.contains(e.target)) setHelp(false)
    }
    const onKey = (e) => e.key === 'Escape' && setHelp(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('touchstart', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('touchstart', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [help])

  if (installed || (!deferred && !ios)) return null

  async function onClick() {
    if (deferred) {
      deferred.prompt()
      try {
        await deferred.userChoice
      } catch {
        /* ditutup tanpa memilih */
      }
      setDeferred(null) // kejadian ini hanya boleh dipakai sekali
    } else {
      setHelp((v) => !v)
    }
  }

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={onClick}
        aria-label="Pasang KursiKu sebagai aplikasi"
        aria-expanded={deferred ? undefined : help}
        title="Pasang aplikasi"
        className="flex h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold text-ink-2 transition-colors hover:bg-raised"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3v12" />
          <path d="m7 10 5 5 5-5" />
          <path d="M5 21h14" />
        </svg>
        <span className="hidden xl:inline">Pasang aplikasi</span>
      </button>

      {help && (
        <div
          role="dialog"
          aria-label="Cara memasang KursiKu di iPhone atau iPad"
          className="absolute right-0 top-full z-50 mt-2 w-72 rounded-xl border-2 border-edge bg-panel p-4 text-sm text-ink shadow-nb"
        >
          <p className="font-display text-base font-extrabold">Pasang di iPhone atau iPad</p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-ink-2">
            <li>Buka KursiKu lewat Safari.</li>
            <li>
              Ketuk tombol <strong>Bagikan</strong> (kotak dengan panah ke atas).
            </li>
            <li>
              Pilih <strong>Tambah ke Layar Utama</strong>, lalu ketuk <strong>Tambah</strong>.
            </li>
          </ol>
        </div>
      )}
    </div>
  )
}
