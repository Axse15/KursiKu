import { useCallback, useState } from 'react'
import { scoreLabel } from '../lib/config'

// Tombol utama: warna aksen, bingkai tebal, bayangan keras kecil. "Naik" saat disentuh dan "menekan" saat diklik.
export const btnPrimary =
  'nb-lift inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 border-edge bg-accent px-5 text-sm font-bold text-on-accent shadow-nb hover:bg-accent-hover disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none'

export const btnGhost =
  'nb-lift inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 border-edge bg-panel px-5 text-sm font-bold text-ink shadow-nb hover:bg-raised disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none'

// Kotak isian: bingkai 2px seperti kartu
export const fieldCls =
  'min-h-11 w-full rounded-xl border-2 border-edge bg-panel px-3 text-sm text-ink placeholder:text-faint focus-visible:shadow-nb'

// Judul halaman (h1) untuk halaman tanpa kepala berwarna: Riwayat, Profil, Pembayaran. Ukurannya sama dengan PageHead.
export const pageTitleCls = 'font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl'

// Saringan berbentuk pil: label kecil di kiri, pilihan di kanan, semuanya satu kotak. Hemat tempat di HP.
// Labelnya tetap terhubung ke <select> (htmlFor), jadi pembaca layar membacanya sebagai "Kategori, kotak pilihan".
export function FilterSelect({ id, label, value, onChange, children }) {
  return (
    <div className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl border-2 border-edge bg-panel pl-3 pr-1 focus-within:shadow-nb">
      <label htmlFor={id} className="text-xs font-bold text-muted">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-10 max-w-[11rem] cursor-pointer rounded-lg bg-transparent py-1 pl-1 pr-2 text-sm font-bold text-ink"
      >
        {children}
      </select>
    </div>
  )
}

// Daftar panjang ditampilkan bertahap: awalnya `step` item, tombol "Tampilkan lebih banyak" menambah `step` lagi.
// Panggil reset() saat saringan berubah supaya daftar kembali ke awal.
export function useReveal(step = 20) {
  const [count, setCount] = useState(step)
  const more = useCallback(() => setCount((c) => c + step), [step])
  const reset = useCallback(() => setCount(step), [step])
  return { count, more, reset }
}

// Tombol di bawah daftar yang dipotong. Tidak tampil kalau semua item sudah terlihat.
export function MoreButton({ shown, total, onMore, step = 20, noun = 'film' }) {
  if (shown >= total) return null
  const rest = total - shown
  return (
    <div className="mt-8 flex flex-col items-center gap-2 text-center">
      <p role="status" className="tnum text-sm text-muted">
        Menampilkan {shown} dari {total} {noun}
      </p>
      <button type="button" onClick={onMore} className={btnGhost}>
        Tampilkan {Math.min(step, rest)} {noun} lagi
      </button>
    </div>
  )
}

// Warna petak bento (nilai sebenarnya ada di index.css, berganti otomatis di tema gelap)
export const TONES = {
  yellow: 'bg-tile-yellow',
  pink: 'bg-tile-pink',
  blue: 'bg-tile-blue',
  green: 'bg-tile-green',
  lilac: 'bg-tile-lilac',
  orange: 'bg-tile-orange',
  plain: 'bg-panel',
}

// Lencana kecil bermakna khusus (diskon, label rilis): selalu warna aksen
export function Sticker({ children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center rounded-lg border-2 border-edge bg-accent px-2 py-0.5 text-xs font-bold leading-tight text-on-accent ${className}`}
    >
      {children}
    </span>
  )
}

// Penanda kecil berwarna pastel (merek bioskop, format studio, genre)
export function Chip({ tone = 'plain', children, className = '', title }) {
  return (
    <span
      title={title}
      className={`inline-flex items-center rounded-lg border-2 border-edge px-2 py-0.5 text-xs font-bold leading-tight text-ink ${TONES[tone] || TONES.plain} ${className}`}
    >
      {children}
    </span>
  )
}

// Judul bagian. Level h2 kecuali ditentukan lain.
export function SectionTitle({ id, level = 2, children, sub = null, aside = null, className = '' }) {
  const H = `h${level}`
  return (
    <div className={`mb-4 sm:mb-5 ${className}`}>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <H id={id} className="text-xl font-extrabold tracking-tight sm:text-2xl lg:text-3xl">
          {children}
        </H>
        {aside}
      </div>
      {sub && <p className="mt-1.5 text-sm text-muted">{sub}</p>}
    </div>
  )
}

export function Skeleton({ className = '' }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-2xl border-2 border-line bg-raised ${className}`} />
}

export function ErrorBox({ message, onRetry }) {
  return (
    <div role="alert" className="rounded-2xl border-2 border-danger-line bg-danger-bg p-4 text-sm">
      <p className="font-semibold text-danger">Terjadi kesalahan</p>
      <p className="mt-1 text-ink-2">{message}</p>
      {/* kesalahan khas kalau kode baru sudah dipasang tapi file SQL-nya belum dijalankan di Supabase */}
      {/points_used|my_points|movie_sales|point_events/.test(String(message)) && (
        <p className="mt-1 text-ink-2">Sepertinya file <code>supabase-v10.sql</code> belum dijalankan di Supabase SQL Editor.</p>
      )}
      {onRetry && (
        <button onClick={onRetry} className="nb-lift mt-3 min-h-10 rounded-xl border-2 border-edge bg-ink px-4 text-sm font-bold text-page">
          Coba lagi
        </button>
      )}
    </div>
  )
}

export function Empty({ title, children }) {
  return (
    <div className="nb-card p-8 text-center sm:p-10">
      <p className="font-display text-xl font-extrabold tracking-tight">{title}</p>
      <div className="mt-2 text-sm text-muted">{children}</div>
    </div>
  )
}

// Cahaya lembut di poster pengganti dan hero, supaya gradasinya tidak terlihat datar.
export function Texture() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0"
      style={{ background: 'radial-gradient(circle at 25% 15%, rgba(255,255,255,0.22), transparent 55%)' }}
    />
  )
}

// Gambar latar yang menghilang sendiri kalau gagal dimuat (mis. diblokir jaringan).
// Di bawahnya tetap ada gradasi, jadi tampilan tidak pernah rusak.
export function Backdrop({ src }) {
  const [broken, setBroken] = useState(false)
  if (!src || broken) return null
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      loading="lazy"
      onError={() => setBroken(true)}
      className="absolute inset-0 h-full w-full object-cover"
    />
  )
}

// Poster: pakai gambar dari TMDB kalau ada, kalau tidak (atau gagal dimuat) pakai poster gradasi buatan sendiri.
export function Poster({ movie, className = '', showMeta = true, compact = false, framed = true }) {
  const [broken, setBroken] = useState(false)
  const photo = movie.poster_url && !broken

  return (
    <div
      role="img"
      aria-label={`Poster ${movie.title}`}
      className={`relative overflow-hidden rounded-xl ${framed ? 'border-2 border-edge' : ''} ${className}`}
      style={{ background: `linear-gradient(160deg, ${movie.poster_from}, ${movie.poster_to})` }}
    >
      {photo ? (
        <img
          src={movie.poster_url}
          alt=""
          aria-hidden="true"
          loading="lazy"
          onError={() => setBroken(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <>
          <Texture />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute select-none font-display font-black leading-none text-white/10 ${compact ? '-right-1 -top-1 text-5xl' : '-right-3 -top-6 text-[11rem]'}`}
          >
            {movie.title[0]}
          </span>
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/80 to-transparent" />
          {!compact && (
            <div className="absolute inset-x-0 bottom-0 p-3 pb-9">
              <span className="font-display text-xl font-extrabold leading-tight tracking-tight text-white">{movie.title}</span>
            </div>
          )}
        </>
      )}

      {showMeta && (
        <>
          <span className="absolute left-3 top-3 rounded-md bg-black/60 px-2 py-1 text-xs font-medium text-white backdrop-blur">
            {movie.genre}
          </span>
          <span className="absolute right-3 top-3 rounded-md bg-black/60 px-2 py-1 text-xs font-semibold text-white backdrop-blur">
            {scoreLabel(movie)}
          </span>
        </>
      )}
    </div>
  )
}
