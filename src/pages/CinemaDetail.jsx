import { Suspense, lazy, useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { supabase, unwrap } from '../lib/supabase'
import { useAsync } from '../lib/useAsync'
import { useCinema } from '../lib/cinema'
import { cinemaCoords, useUserLocation } from '../lib/geo'
import { BRAND_SITES, directionsUrl, fmtKm, hash100, haversineKm, loadRealCinema } from '../lib/nearby'
import { dayKey, fmtDayChip, fmtTime, rupiah } from '../lib/config'
import { dealPercent, dealPrice } from '../lib/deals'
import { ageOf } from '../lib/age'
import AgeBadge from '../components/AgeBadge'
import CinemaTags from '../components/CinemaTags'
import { Chip, Empty, ErrorBox, Poster, SectionTitle, Skeleton } from '../components/ui'

// peta (Leaflet) dimuat hanya saat halaman ini dibuka
const CinemaMap = lazy(() => import('../components/CinemaMap'))

// Sebagian film saja per bioskop sungguhan (sekitar 30%), dipilih tetap lewat hash supaya tiap bioskop punya daftar sendiri dan tidak berubah tiap dibuka.
const SHARE = 30

// Detail satu bioskop: alamat, jarak, lalu film yang tayang HANYA di bioskop ini, per tanggal.
// Cabang KursiKu dibuka di /bioskop/:id. Bioskop sungguhan (XXI, CGV, ...) dibuka di /bioskop/lokasi/:key dan memakai
// jadwal serta harga cabang KursiKu terdekat sebagai dasar pemesanan.
export default function CinemaDetail({ real = false }) {
  const { id, key } = useParams()
  const loc = useLocation()
  const { cinemas, loading: cinemaLoading, error: cinemaError, reload: reloadCinemas } = useCinema()
  const stub = useMemo(() => (real ? loc.state?.cinema || loadRealCinema(key) : null), [real, key, loc.state])
  // cabang KursiKu yang jadwalnya dipakai: dirinya sendiri, atau yang terdekat dari bioskop sungguhan
  const base = useMemo(() => {
    if (!real) return cinemas.find((c) => String(c.id) === String(id)) || null
    if (!stub) return null
    let best = null
    for (const c of cinemas) {
      const p = cinemaCoords(c)
      if (!p) continue
      const d = haversineKm(stub.lat, stub.lon, p.lat, p.lon)
      if (!best || d < best.d) best = { c, d }
    }
    return best?.c || cinemas[0] || null
  }, [real, id, stub, cinemas])
  const cinema = useMemo(
    () => (real ? (stub && base ? { ...base, id: key, name: stub.name, address: stub.address, city: '', formats: stub.formats || [] } : null) : base),
    [real, stub, base, key]
  )
  const geo = useUserLocation({ auto: true })
  const [day, setDay] = useState(null)

  // semua jadwal mendatang di cabang ini (beserta data filmnya), dikelompokkan di browser
  const baseId = base?.id ?? null
  const { data, loading, error, reload } = useAsync(
    async () =>
      baseId == null
        ? []
        : unwrap(
            await supabase
              .from('showtimes')
              .select('*, movies(*)')
              .eq('cinema_id', baseId)
              .gte('starts_at', new Date().toISOString())
              .order('starts_at')
              .limit(1000)
          ),
    [baseId]
  )

  const pos = real ? (stub ? { lat: stub.lat, lon: stub.lon } : null) : cinema ? cinemaCoords(cinema) : null
  const markers = useMemo(
    () => (cinema && pos ? [{ id: `k-${cinema.id}`, lat: pos.lat, lon: pos.lon, title: cinema.name, sub: cinema.address, kind: real ? 'real' : 'kursiku', href: directionsUrl(pos) }] : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cinema?.id, pos?.lat, pos?.lon]
  )

  const showtimes = useMemo(() => {
    const all = (data || []).filter((s) => s.movies)
    if (!real) return all
    const part = all.filter((s) => hash100(`${key}:${s.movie_id}`) < SHARE)
    return part.length ? part : all
  }, [data, real, key])
  const firstOfDay = useMemo(() => {
    const m = {}
    for (const s of showtimes) m[dayKey(s.starts_at)] ||= s.starts_at
    return m
  }, [showtimes])
  const days = Object.keys(firstOfDay)
  const activeDay = days.includes(day) ? day : days[0]

  // film pada tanggal terpilih -> jam tayang per studio
  const films = useMemo(() => {
    const byMovie = new Map()
    for (const s of showtimes) {
      if (dayKey(s.starts_at) !== activeDay) continue
      if (!byMovie.has(s.movie_id)) byMovie.set(s.movie_id, { movie: s.movies, studios: {} })
      ;(byMovie.get(s.movie_id).studios[s.studio || 'Reguler'] ||= []).push(s)
    }
    return [...byMovie.values()].sort((a, b) => a.movie.title.localeCompare(b.movie.title, 'id'))
  }, [showtimes, activeDay])

  if (cinemaError) return <ErrorBox message={cinemaError} onRetry={reloadCinemas} />
  if (real && !stub) {
    return (
      <Empty title="Bioskop tidak ditemukan">
        Buka bioskop ini dari daftar supaya datanya termuat.{' '}
        <Link to="/bioskop" className="font-semibold text-accent-ink underline">
          Kembali ke daftar bioskop
        </Link>
      </Empty>
    )
  }
  if (cinemaLoading && !cinema) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-56" />
        <Skeleton className="h-24" />
      </div>
    )
  }
  if (!cinema) {
    return (
      <Empty title="Bioskop tidak ditemukan">
        <Link to="/bioskop" className="font-semibold text-accent-ink underline">
          Kembali ke daftar bioskop
        </Link>
      </Empty>
    )
  }

  const studios = real ? ['Reguler', 'Premium'] : Array.isArray(cinema.formats) && cinema.formats.length ? cinema.formats : ['Reguler', 'Premium']
  const site = real ? stub.website || BRAND_SITES[stub.brand] : null
  const km = geo.status === 'ok' && pos ? haversineKm(geo.lat, geo.lon, pos.lat, pos.lon) : null

  return (
    <article className="space-y-8">
      <section aria-labelledby="bioskop-nama" className="nb-card overflow-hidden">
        <Suspense fallback={<Skeleton className="h-48" />}>
          <CinemaMap markers={markers} label={`Peta lokasi ${cinema.name}`} className="!h-48 !rounded-none sm:!h-64" />
        </Suspense>
        <div className="space-y-3 p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 id="bioskop-nama" className="text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">
                {cinema.name}
              </h1>
              {real ? <CinemaTags brand={stub.brand} formats={stub.formats || []} className="mt-2" /> : <p className="mt-1 text-sm font-bold text-ink-2">{cinema.city}</p>}
            </div>
            <Chip tone="pink">Bisa dipesan</Chip>
          </div>
          {cinema.address && <p className="text-muted">{cinema.address}</p>}

          {/* jarak: dari lokasi pengguna kalau diizinkan; kalau tidak, minta izin (tidak menebak dari pusat kota) */}
          <p className="text-sm font-bold" aria-live="polite">
            {km != null ? (
              <>
                <span className="tnum text-xl font-extrabold text-accent-ink">{fmtKm(km)}</span> <span className="text-ink-2">dari lokasimu sekarang</span>
              </>
            ) : geo.status === 'locating' ? (
              <span className="text-ink-2">Menentukan lokasimu…</span>
            ) : geo.status === 'denied' || geo.status === 'unavailable' ? (
              <span className="text-ink-2">
                {geo.status === 'denied' ? 'Izin lokasi ditolak, jadi jarak tidak ditampilkan. Aktifkan izin lokasi di pengaturan browser.' : 'Lokasimu tidak bisa ditentukan, jadi jarak tidak ditampilkan.'}
              </span>
            ) : (
              <button type="button" onClick={geo.request} className="inline-flex min-h-11 items-center text-accent-ink underline">
                📍 Pakai lokasiku untuk melihat jarak
              </button>
            )}
          </p>

          <p className="flex flex-wrap items-center gap-1.5">
            {studios.map((f) => (
              <Chip key={f} tone="plain">
                {f}
              </Chip>
            ))}
          </p>
          <p className="tnum text-sm text-ink-2">
            Mulai <strong>{rupiah(cinema.price_regular)}</strong>
            <span className="text-muted"> · Premium {rupiah(cinema.price_premium)}</span>
          </p>
          <p className="flex flex-wrap items-center gap-x-4">
            {pos && (
              <a href={directionsUrl(pos)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-accent-ink underline">
                Rute di Google Maps
              </a>
            )}
            {site && (
              <a href={site} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-accent-ink underline">
                Situs resmi
              </a>
            )}
          </p>
        </div>
      </section>

      <section aria-labelledby="film-di-sini">
        <SectionTitle id="film-di-sini">Film yang tayang di sini</SectionTitle>

        {error ? (
          <ErrorBox message={error} onRetry={reload} />
        ) : loading && !data ? (
          <div className="space-y-4">
            <Skeleton className="h-16" />
            <Skeleton className="h-40" />
          </div>
        ) : days.length === 0 ? (
          <Empty title={`Belum ada jadwal di ${cinema.name}`}>
            Jadwal dibuat otomatis setiap hari. Coba muat ulang halaman beberapa saat lagi, atau{' '}
            <Link to="/bioskop" className="font-semibold text-accent-ink underline">
              pilih bioskop lain
            </Link>
            .
          </Empty>
        ) : (
          <div className="space-y-5">
            <div role="group" aria-label="Pilih tanggal" className="no-bar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {days.map((d) => {
                const { top, bottom } = fmtDayChip(firstOfDay[d])
                const active = d === activeDay
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDay(d)}
                    className={`min-h-14 min-w-[4.5rem] shrink-0 rounded-xl border-2 border-edge px-3 py-1.5 text-center transition-colors ${
                      active ? 'bg-ink text-page' : 'bg-panel text-ink hover:bg-raised'
                    }`}
                  >
                    <span className="block text-xs">{top}</span>
                    <span className="block text-sm font-bold">{bottom}</span>
                  </button>
                )
              })}
            </div>

            <p className="text-sm text-ink-2" aria-live="polite">
              <strong>{films.length} film</strong> tayang pada tanggal ini di {cinema.name}.
            </p>

            <ul className="space-y-4">
              {films.map(({ movie, studios: byStudio }) => (
                <li key={movie.id} className="nb-card flex gap-4 p-4 sm:gap-5 sm:p-5">
                  <Link to={`/film/${movie.id}`} className="shrink-0" aria-label={`Detail film ${movie.title}`}>
                    <Poster movie={movie} showMeta={false} className="aspect-[2/3] w-20 rounded-xl sm:w-28" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-extrabold leading-tight tracking-tight sm:text-xl">
                      <Link to={`/film/${movie.id}`} className="hover:underline">
                        {movie.title}
                      </Link>
                    </h3>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-2">
                      <span>
                        {movie.genre} · {movie.duration_min} menit
                      </span>
                      <AgeBadge age={ageOf(movie)} />
                    </p>
                    <div className="mt-3 space-y-3">
                      {Object.entries(byStudio).map(([studio, items]) => (
                        <div key={studio}>
                          <p className="text-xs font-bold uppercase tracking-wide text-muted">{studio}</p>
                          <ul className="mt-1.5 flex flex-wrap gap-2.5">
                            {items.map((s) => {
                              const pct = dealPercent(movie.id, s.starts_at)
                              return (
                                <li key={s.id}>
                                  <Link
                                    to={`/pilih-kursi/${s.id}`}
                                    className="nb-lift block min-h-11 min-w-[5.5rem] rounded-xl border-2 border-edge bg-panel px-3 py-2 text-center shadow-nb"
                                  >
                                    <span className="tnum block text-lg font-semibold">{fmtTime(s.starts_at)}</span>
                                    {pct > 0 && <span className="block text-xs text-faint line-through">{rupiah(s.price_regular)}</span>}
                                    <span className={`tnum block text-xs ${pct > 0 ? 'font-semibold text-accent-ink' : 'text-muted'}`}>{rupiah(dealPrice(s.price_regular, pct))}</span>
                                  </Link>
                                </li>
                              )
                            })}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </article>
  )
}
