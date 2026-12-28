import { Link } from 'react-router-dom'
import { useAsync } from '../lib/useAsync'
import { boughtMovies, pickForYou, useWatch } from '../lib/extra'
import { SectionTitle, btnGhost } from './ui'

// Pemberitahuan di beranda: film yang diminta "Ingatkan saya" sekarang sudah punya jadwal.
export function ReleasedNotice({ movies, next, info }) {
  const { rows, dismiss } = useWatch()
  if (!rows) return null
  // hanya film yang ditandai SEBELUM rilis; film yang memang sudah tayang saat difavoritkan tidak perlu diberitahukan
  const ready = rows
    .filter((r) => !r.dismissed && r.created_at)
    .map((r) => ({ r, m: movies.find((x) => String(x.id) === r.movie_id) }))
    .filter(({ r, m }) => m && next[m.id] && info[m.id].status !== 'soon' && m.release_date && r.created_at.slice(0, 10) < m.release_date)
    .map(({ m }) => m)
  if (ready.length === 0) return null
  return (
    <section aria-label="Pengingat film" className="nb-card flex flex-wrap items-center justify-between gap-3 bg-tile-green p-4">
      <p className="min-w-0 text-sm">
        <strong className="block text-base">Yang kamu tunggu sudah tayang</strong>
        {ready.map((m, i) => (
          <span key={m.id}>
            {i > 0 && ', '}
            <Link to={`/film/${m.id}`} className="font-bold underline">{m.title}</Link>
          </span>
        ))}
      </p>
      <button type="button" onClick={() => dismiss(ready.map((m) => m.id))} className={btnGhost}>Tutup</button>
    </section>
  )
}

// Rekomendasi dari genre yang sering dipesan dan difavoritkan. Tidak tampil untuk tamu atau akun tanpa riwayat.
export default function ForYou({ movies, nowShowing, card }) {
  const { user, rows } = useWatch()
  const { data: bought } = useAsync(() => (user ? boughtMovies(user.id) : Promise.resolve([])), [user?.id])
  if (!user || !bought) return null
  const watched = movies.filter((m) => rows?.some((r) => r.movie_id === String(m.id)))
  const { items, top } = pickForYou({ bought, watched, nowShowing })
  if (items.length === 0) return null
  return (
    <section aria-labelledby="untukmu-judul">
      <SectionTitle id="untukmu-judul" sub={`Karena kamu suka ${top.join(' dan ')}`}>Untukmu</SectionTitle>
      <ul className="rail relative -mx-4 flex gap-4 overflow-x-auto px-4 pb-4 pt-1 sm:mx-0 sm:px-1">{items.map((m) => card(m))}</ul>
    </section>
  )
}
