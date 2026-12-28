import { Fragment } from 'react'
import { Poster } from './ui'

// Kolom film yang dipakai kartu pesanan (kursi, bayar, tiket, riwayat)
export const MOVIE_ART = 'title, genre, poster_url, poster_from, poster_to'

// Langkah pemesanan. Ini memang urutan, jadi diberi nomor.
export function FlowSteps({ at }) {
  const steps = ['Pilih kursi', 'Bayar', 'E-tiket']
  return (
    <ol aria-label="Langkah pemesanan" className="flex items-center gap-2 text-sm font-bold">
      {steps.map((s, i) => (
        <Fragment key={s}>
          {i > 0 && <li aria-hidden="true" className="h-0.5 w-4 bg-line-strong sm:w-8" />}
          <li aria-current={i === at ? 'step' : undefined} className={`flex items-center gap-2 ${i === at ? 'text-ink' : 'text-muted'}`}>
            <span className={`grid size-7 place-items-center rounded-lg border-2 text-xs ${i === at ? 'border-edge bg-tile-yellow' : i < at ? 'border-edge bg-tile-green text-ink' : 'border-line-strong'}`}>
              {i < at ? '✓' : i + 1}
            </span>
            <span className={i === at ? '' : 'hidden sm:inline'}>{s}</span>
          </li>
        </Fragment>
      ))}
    </ol>
  )
}

// Kepala kartu pesanan: poster kecil, judul, bioskop, waktu.
export default function OrderHead({ movie, place, note = null, when, children = null }) {
  return (
    <div className="flex gap-3.5 border-b-2 border-edge bg-tile-yellow p-4">
      <Poster movie={movie} showMeta={false} compact className="aspect-[2/3] w-16 shrink-0 self-start" />
      <div className="min-w-0">
        <p className="font-display text-lg font-extrabold leading-tight tracking-tight">{movie.title}</p>
        {place && <p className="mt-1 text-sm font-bold">{place}</p>}
        {note && <p className="text-xs text-ink-2">{note}</p>}
        <p className="mt-1 text-xs capitalize leading-relaxed text-ink-2">{when}</p>
        {children}
      </div>
    </div>
  )
}
