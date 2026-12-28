import { Link } from 'react-router-dom'
import { useFilms } from '../lib/films'
import { rememberReturn } from '../lib/auth'
import { useWatch } from '../lib/extra'
import { fmtWhen, rupiah } from '../lib/config'
import { fmtReleaseShort, untilLabel } from '../lib/release'
import MovieCard from '../components/MovieCard'
import PageHead from '../components/PageHead'
import { Empty, ErrorBox, Skeleton, btnPrimary } from '../components/ui'
import { GRID } from './NowShowing'

export default function Favorites() {
  const { user, rows, available } = useWatch()
  const { data, loading, error, reload, info, next, fromPrice } = useFilms(null)
  let body
  if (!user)
    body = (
      <Empty title="Masuk untuk melihat favoritmu">
        <Link to="/masuk" onClick={rememberReturn} className={`${btnPrimary} mt-3`}>Masuk</Link>
      </Empty>
    )
  else if (error || !available) body = <ErrorBox message={error || 'Daftar favorit belum bisa dimuat.'} onRetry={reload} />
  else if ((loading && !data) || !rows) body = <Skeleton className="h-72" />
  else {
    const list = rows.map((r) => data.movies.find((m) => String(m.id) === r.movie_id)).filter(Boolean)
    body =
      list.length === 0 ? (
        <Empty title="Belum ada film favorit">
          Tekan Favorit atau Ingatkan saya di halaman film.{' '}
          <Link to="/sedang-tayang" className="font-semibold text-accent-ink underline">Lihat film</Link>
        </Empty>
      ) : (
        <ul className={GRID}>
          {list.map((m) => {
            const soon = info[m.id].status === 'soon'
            return (
              <li key={m.id}>
                <MovieCard
                  movie={m}
                  tag={soon ? 'soon' : null}
                  left={soon ? `Rilis ${fmtReleaseShort(info[m.id].date)}` : next[m.id] ? fmtWhen(next[m.id]) : 'Belum ada jadwal'}
                  right={soon ? untilLabel(info[m.id].days) : next[m.id] ? rupiah(fromPrice[m.id]) : ''}
                />
              </li>
            )
          })}
        </ul>
      )
  }
  return (
    <div className="space-y-8">
      <PageHead id="favorit-judul" title="Film favorit" tone="yellow" sub="Film yang kamu simpan. Kalau yang belum rilis sudah tayang, kamu diberi tahu di beranda." />
      {body}
    </div>
  )
}
