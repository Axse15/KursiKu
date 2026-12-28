import { Link, useParams } from 'react-router-dom'
import { supabase, unwrap } from '../lib/supabase'
import { useAsync } from '../lib/useAsync'
import { dayKey, fmtDate, fmtTime, rupiah } from '../lib/config'
import { rpcText, ticketRows } from '../lib/extra'
import { sortSeats } from '../lib/seats'
import PageHead from '../components/PageHead'
import { Empty, ErrorBox, Skeleton } from '../components/ui'

// Pilih jadwal pengganti: film dan bioskop yang sama. Kursinya dipilih di halaman denah (?ganti=KODE).
export default function Reschedule() {
  const { code } = useParams()
  const { data, loading, error, reload } = useAsync(async () => {
    const rows = await ticketRows([code])
    if (!rows?.length) return { why: 'reschedule_not_owner' }
    const why = unwrap(await supabase.rpc('reschedule_state', { p_code: code }))
    if (why) return { why }
    const s = rows[0].showtimes
    const shows = unwrap(
      await supabase.from('showtimes').select('*').eq('movie_id', s.movie_id).eq('cinema_id', s.cinema_id).gt('starts_at', new Date().toISOString()).neq('id', s.id).order('starts_at').limit(200)
    )
    return { rows, s, shows }
  }, [code])

  if (error) return <ErrorBox message={error} onRetry={reload} />
  if (loading && !data) return <Skeleton className="h-72" />
  const back = <Link to={`/tiket/${code}`} className="font-semibold text-accent-ink underline">Kembali ke tiket</Link>
  if (data.why) return <Empty title="Jadwal tidak bisa diganti">{rpcText({ message: data.why })} {back}</Empty>

  const { rows, s, shows } = data
  const days = {}
  for (const x of shows) (days[dayKey(x.starts_at)] ||= []).push(x)
  return (
    <div className="space-y-6">
      <PageHead id="ganti-judul" title="Ganti jadwal" tone="yellow" sub={`${s.movies.title}, kursi ${sortSeats(rows.map((r) => r.seat_code)).join(', ')}. Sekarang ${fmtDate(s.starts_at)} pukul ${fmtTime(s.starts_at)}.`} />
      <p className="text-sm text-ink-2">Hanya bisa sekali, untuk film dan bioskop yang sama. Harga kursi baru tidak boleh lebih mahal, dan selisih yang lebih murah tidak dikembalikan.</p>
      {shows.length === 0 ? (
        <Empty title="Belum ada jadwal lain">{back}</Empty>
      ) : (
        Object.entries(days).map(([d, items]) => (
          <section key={d}>
            <h2 className="font-display text-lg font-extrabold capitalize">{fmtDate(items[0].starts_at)}</h2>
            <ul className="mt-2 flex flex-wrap gap-2.5">
              {items.map((x) => (
                <li key={x.id}>
                  <Link to={`/pilih-kursi/${x.id}?ganti=${code}&n=${rows.length}`} className="nb-lift block min-h-11 min-w-[5.5rem] rounded-xl border-2 border-edge bg-panel px-3 py-2 text-center shadow-nb">
                    <span className="tnum block text-lg font-semibold">{fmtTime(x.starts_at)}</span>
                    <span className="block text-xs text-muted">{x.studio}</span>
                    <span className="tnum block text-xs text-muted">{rupiah(x.price_regular)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  )
}
