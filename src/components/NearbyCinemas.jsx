import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { directionsUrl, fetchNearby, fmtKm } from '../lib/nearby'
import CinemaTags from './CinemaTags'

// Bioskop SUNGGUHAN di sekitar pengguna (CGV, XXI, dll.) dari OpenStreetMap lewat Overpass.
// Hanya info lokasi + rute. Jadwal dan tiketnya tidak tersedia di KursiKu (tidak ada API publik resmi untuk itu).
const SHOW = 4
const RADII = [10, 20] // coba 10 km dulu; kalau kosong, perluas ke 20 km

function useRealCinemas(lat, lon) {
  const [state, setState] = useState({ status: 'loading', items: [], radius: RADII[0], error: '' })
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const ctrl = new AbortController()
    setState((s) => ({ ...s, status: 'loading', error: '' }))
    ;(async () => {
      try {
        for (const radius of RADII) {
          const { items } = await fetchNearby(lat, lon, radius, { signal: ctrl.signal })
          if (items.length > 0 || radius === RADII[RADII.length - 1]) {
            setState({ status: 'done', items, radius, error: '' })
            return
          }
        }
      } catch (e) {
        if (e.name === 'AbortError') return
        setState({ status: 'error', items: [], radius: RADII[0], error: e.message })
      }
    })()
    return () => ctrl.abort()
  }, [lat, lon, tick])

  return [state, () => setTick((t) => t + 1)]
}

function Waiting() {
  const [sec, setSec] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setSec((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [])
  return (
    <p className="text-muted">
      <span role="status">Mencari CGV, XXI, dan bioskop lain di sekitarmu…</span> <span aria-hidden="true">{sec} dtk.</span>{' '}
      Server peta gratis kadang butuh 10–20 detik.
    </p>
  )
}

function RealList({ lat, lon, onPickReal, pickedId, canShow }) {
  const [state, retry] = useRealCinemas(lat, lon)

  if (state.status === 'loading') return <Waiting />
  if (state.status === 'error') {
    return (
      <p className="text-muted">
        {state.error}{' '}
        <button type="button" onClick={retry} className="inline-flex min-h-11 items-center text-accent-ink underline">
          Coba lagi
        </button>
      </p>
    )
  }
  if (state.items.length === 0) {
    return (
      <p className="text-muted">
        Tidak ada bioskop tercatat dalam {state.radius} km.{' '}
        <Link to="/bioskop" className="text-accent-ink underline">Coba pilih kota lain</Link>
      </p>
    )
  }

  // canShow (opsional): sembunyikan bioskop yang tidak menayangkan film yang sedang dibuka
  const all = canShow ? state.items.filter(canShow) : state.items
  if (all.length === 0) {
    return (
      <p className="text-muted">
        Film ini belum tayang di bioskop terdekat (dalam {state.radius} km).{' '}
        <Link to="/bioskop" className="text-accent-ink underline">Cari di kota lain</Link>
      </p>
    )
  }
  const items = all.slice(0, SHOW)
  return (
    <div>
      <p className="font-bold">{onPickReal ? 'Pilih bioskop untuk melihat jadwal dan memesan' : 'Bioskop terdekat'}</p>
      <p className="text-xs text-muted">📍 Terdekat dari lokasimu, dalam {state.radius} km</p>
      <ul className="mt-3 space-y-2">
        {items.map((b) => {
          const picked = pickedId === b.id
          return (
            <li
              key={b.id}
              className={`flex items-stretch gap-3 rounded-xl border-2 p-3 transition-colors ${
                picked ? 'border-edge bg-tile-yellow' : 'border-line bg-panel hover:border-edge'
              }`}
            >
              <button
                type="button"
                onClick={() => onPickReal && onPickReal(b)}
                aria-pressed={picked}
                aria-label={`${picked ? 'Terpilih' : 'Pilih'}: ${b.name}, ${fmtKm(b.km)}`}
                disabled={!onPickReal}
                className="flex min-h-11 min-w-0 flex-1 items-start gap-3 text-left"
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2 text-[11px] font-bold ${
                    picked ? 'border-edge bg-ink text-page' : 'border-field bg-panel'
                  }`}
                >
                  {picked ? '✓' : ''}
                </span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-bold leading-tight">{b.name}</span>
                    <CinemaTags brand={b.brand} formats={b.formats} />
                  </span>
                  {b.address && <span className="mt-1 block truncate text-xs text-muted">{b.address}</span>}
                </span>
              </button>
              <div className="flex shrink-0 flex-col items-end justify-between">
                <span className="tnum font-bold text-accent-ink">{fmtKm(b.km)}</span>
                <a
                  href={directionsUrl(b)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Rute ke ${b.name} di Google Maps`}
                  className="inline-flex min-h-8 items-center text-xs text-accent-ink underline"
                >
                  Rute
                </a>
              </div>
            </li>
          )
        })}
      </ul>
      {all.length > SHOW && (
        <Link to="/bioskop" className="mt-2 inline-flex min-h-11 items-center text-sm text-accent-ink underline">
          Lihat semua {all.length} bioskop
        </Link>
      )}
    </div>
  )
}

// geo = hasil useUserLocation; nearest = { cinema, km } cabang KursiKu terdekat (untuk pesan tiket)
export default function NearbyCinemas({ geo, nearest, onPick, onPickReal, pickedId, canShow }) {
  const box = 'mb-4 rounded-2xl border-2 border-line bg-raised/60 p-3 text-sm sm:p-4' // panel datar: kartu di dalam kartu terlalu ramai
  const note = 'rounded-xl bg-raised px-3 py-2.5 text-sm leading-relaxed' // keadaan sebelum lokasi diketahui: cukup satu catatan kecil
  const link = 'inline py-1 font-bold text-accent-ink underline'

  if (geo.status === 'locating') return <p role="status" className={`${note} text-muted`}>📍 Menentukan lokasimu…</p>

  if (geo.status === 'idle') {
    return (
      <p className={note}>
        <button type="button" onClick={geo.request} className={link}>
          📍 Tampilkan bioskop terdekat dari lokasiku
        </button>
      </p>
    )
  }

  if (geo.status === 'denied' || geo.status === 'unavailable') {
    return (
      <p className={`${note} text-muted`}>
        {geo.status === 'denied'
          ? 'Izin lokasi ditolak, jadi bioskop terdekat tidak bisa ditampilkan. Izinkan lewat ikon gembok di address bar, lalu '
          : 'Lokasimu tidak bisa ditentukan. '}
        <button type="button" onClick={geo.request} className={link}>
          coba lagi
        </button>
        . Atau <Link to="/bioskop" className="text-accent-ink underline">pilih kota manual</Link>.
      </p>
    )
  }

  // koordinat dibulatkan ~100 m sebelum dikirim ke server peta (cukup untuk jarak, lebih sedikit data lokasi keluar)
  const lat = Math.round(geo.lat * 1000) / 1000
  const lon = Math.round(geo.lon * 1000) / 1000

  return (
    <div className={`${box} space-y-3`}>
      <RealList lat={lat} lon={lon} onPickReal={onPickReal} pickedId={pickedId} canShow={canShow} />

      <div className="space-y-1 border-t border-line pt-3 text-xs leading-relaxed text-muted">
        <p>
          Jadwal dan harga mengikuti cabang KursiKu terdekat
          {nearest && (
            <>
              {' '}
              (<strong className="text-ink-2">{nearest.cinema.name}</strong>, {fmtKm(nearest.km)}
              {nearest.km > 100 && ', belum ada cabang di kotamu'})
            </>
          )}
          . Tiket diterbitkan KursiKu, bukan oleh CGV atau XXI asli.
        </p>
        {nearest && (
          <button type="button" onClick={onPick} className="inline-flex min-h-11 items-center text-sm font-semibold text-accent-ink underline">
            Tampilkan hanya jadwal {nearest.cinema.name}
          </button>
        )}
        <p className="text-[11px] text-faint">
          Data bioskop © kontributor OpenStreetMap. Lokasimu (dibulatkan) dikirim ke server peta hanya untuk pencarian ini
          dan tidak disimpan KursiKu.
        </p>
      </div>
    </div>
  )
}
