import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAsync } from '../lib/useAsync'
import { useAuth } from '../lib/auth'
import { fmtTime, fmtWhen } from '../lib/config'
import { useVenues } from '../lib/extra'
import { sortSeats } from '../lib/seats'

// Pengingat di beranda: tiket yang tayang dalam 24 jam ke depan dan belum dipakai.
export default function NextShow() {
  const { user } = useAuth()
  const { data } = useAsync(async () => {
    if (!user) return null
    const { data: rows, error } = await supabase
      .from('bookings')
      .select('booking_code, seat_code, checked_in_at, showtimes!inner(starts_at, studio, movies(title), cinemas(name))')
      .eq('user_id', user.id)
      .gte('showtimes.starts_at', new Date(Date.now() - 30 * 60000).toISOString())
      .lte('showtimes.starts_at', new Date(Date.now() + 24 * 3600000).toISOString())
      .limit(100)
    if (error) return null
    const open = rows.filter((r) => r.showtimes && !r.checked_in_at).sort((a, b) => Date.parse(a.showtimes.starts_at) - Date.parse(b.showtimes.starts_at))
    if (!open.length) return null
    return { code: open[0].booking_code, show: open[0].showtimes, seats: sortSeats(open.filter((r) => r.booking_code === open[0].booking_code).map((r) => r.seat_code)) }
  }, [user?.id])
  const venue = useVenues(data ? [data.code] : [])(data?.code)
  if (!data) return null
  return (
    <section aria-label="Tiketmu berikutnya" className="nb-card flex flex-wrap items-center justify-between gap-3 bg-tile-blue p-4">
      <p className="min-w-0 text-sm">
        <span className="font-bold">{fmtWhen(data.show.starts_at)}</span>
        <strong className="block font-display text-xl leading-tight">{data.show.movies?.title}</strong>
        {venue?.name || data.show.cinemas?.name} · {data.show.studio} · Kursi {data.seats.join(', ')}
      </p>
      <Link to={`/tiket/${data.code}`} aria-label={`Buka tiket ${data.show.movies?.title} pukul ${fmtTime(data.show.starts_at)}`} className="nb-lift inline-flex min-h-11 items-center rounded-xl border-2 border-edge bg-ink px-5 text-sm font-bold text-page shadow-nb">Buka tiket</Link>
    </section>
  )
}
