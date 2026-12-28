import { Link } from 'react-router-dom'
import { usePromos } from '../lib/usePromos'

// Petak promo di beranda. Hanya memberi tahu BAHWA ada kode promo hari ini; kodenya sendiri (dan besar potongannya)
// sengaja tidak ditampilkan di sini, hanya di halaman Promo.
// Kalau tidak ada kode (hari ini tidak ada, semua sudah dipakai akun ini, atau supabase-v8.sql belum dijalankan),
// petaknya tetap tampil sebagai pintu ke halaman Promo (diskon film harian).
export default function PromoStrip({ maxPct = 0, className = '' }) {
  const { data } = usePromos()
  const n = data?.length || 0
  return (
    <Link to={n > 0 ? '/promo#promo-judul' : '/promo'} className={`nb-card nb-lift flex flex-col justify-between gap-2 bg-tile-pink p-3 sm:p-4 lg:p-5 ${className}`}>
      <span className="block">
        <span className="block font-display text-lg font-extrabold leading-tight tracking-tight lg:text-2xl">Promo hari ini</span>
        <span className="mt-0.5 block text-xs text-ink-2 lg:mt-1 lg:text-sm">{n === 0 ? 'Diskon film berganti tiap hari' : `${n} kode bisa dipakai`}</span>
      </span>
      <span className="flex items-end justify-between gap-2">
        {maxPct > 0 ? (
          <span className="block leading-none">
            <span className="block text-xs text-ink-2">Diskon sampai</span>
            <span className="tnum font-display text-3xl font-extrabold leading-none lg:text-5xl">{maxPct}%</span>
          </span>
        ) : <span />}
        <span aria-hidden="true" className="text-xl font-bold leading-none lg:text-3xl">›</span>
      </span>
    </Link>
  )
}
