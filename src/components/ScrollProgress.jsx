import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

// Garis tipis di tepi atas layar yang memanjang mengikuti seberapa jauh halaman digulir.
// Memakai transform lewat ref (bukan state), jadi menggulir tidak membuat halaman digambar ulang.
export default function ScrollProgress() {
  const bar = useRef(null)
  const { pathname } = useLocation()

  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      const el = document.documentElement
      const max = el.scrollHeight - el.clientHeight
      const p = max > 0 ? Math.min(1, Math.max(0, el.scrollTop / max)) : 0
      if (!bar.current) return
      bar.current.style.transform = `scaleX(${p})`
      bar.current.style.opacity = max > 120 && p > 0.003 ? '1' : '0' // halaman pendek atau masih di paling atas: disembunyikan
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    // tinggi halaman berubah saat data selesai dimuat
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onScroll) : null
    ro?.observe(document.body)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      ro?.disconnect()
      if (raf) cancelAnimationFrame(raf)
    }
  }, [pathname])

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-1 print:hidden">
      <div ref={bar} className="scroll-progress h-full origin-left" style={{ transform: 'scaleX(0)', opacity: 0 }} />
    </div>
  )
}
