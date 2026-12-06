import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useCinema } from '../lib/cinema'
import { rupiah } from '../lib/config'
import { supabase, unwrap } from '../lib/supabase'
import { useAsync } from '../lib/useAsync'
import { cinemaCoords, useUserLocation } from '../lib/geo'
import { BRAND_SITES, CITIES, directionsUrl, fmtKm, haversineKm } from '../lib/nearby'
import { useRealCinemas } from '../lib/useRealCinemas'
import PageHead from '../components/PageHead'
import CinemaTags from '../components/CinemaTags'
import { Chip, Empty, ErrorBox, MoreButton, Skeleton, Sticker, btnPrimary, useReveal } from '../components/ui'

// peta (Leaflet) dimuat hanya saat halaman ini dibuka
const CinemaMap = lazy(() => import('../components/CinemaMap'))

const STUDIO_FALLBACK = ['Reguler', 'Premium']
const PAGE = 12
// warna tetap per jaringan, sama dengan penanda di peta dan label
const BRAND_BAND = { XXI: 'bg-tile-yellow', CGV: 'bg-tile-pink', 'Cinépolis': 'bg-tile-blue', Flix: 'bg-tile-green', Movimax: 'bg-tile-lilac', Platinum: 'bg-tile-orange', Cinemaxx: 'bg-tile-blue' }
const KURSIKU_BAND = ['bg-tile-yellow', 'bg-tile-blue', 'bg-tile-lilac', 'bg-tile-orange']

// Jumlah film berbeda yang masih tayang hari ini (WIB) per cabang. Kalau gagal dimuat, kartu tetap tampil tanpa angka ini.
function useFilmsToday() {
  const { data } = useAsync(async () => {
    const now = new Date()
    const wib = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(now)
    const end = new Date(new Date(`${wib}T00:00:00+07:00`).getTime() + 864e5)
    try {
      const rows = unwrap(
        await supabase.from('showtimes').select('cinema_id, movie_id, starts_at').gt('starts_at', now.toISOString()).lt('starts_at', end.toISOString())
      )
      const sets = {}
      for (const r of rows || []) (sets[r.cinema_id] ||= new Set()).add(r.movie_id)
      return Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, v.size]))
    } catch {
      return null
    }
  }, [])
  return data
}

// Penanda proses: server peta publik bisa lambat, jadi pengguna diberi tahu bahwa ini normal dan sudah berapa lama.
function SearchNote() {
  const [sec, setSec] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setSec((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [])
  return (
    <p className="text-sm text-muted">
      <span role="status">Mencari XXI, CGV, dan bioskop lain…</span> <span aria-hidden="true">{sec} dtk.</span> Server peta gratis kadang butuh 10–20 detik
      {sec >= 8 ? ', mohon tunggu sebentar.' : '.'}
    </p>
  )
}

// Halaman "Bioskop": satu daftar untuk cabang KursiKu (bisa dipesan) dan bioskop sungguhan (XXI, CGV, ...) di sekitar kota yang dipilih.
export default function Cinemas() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { cinemas, selected, select, loading, error, reload } = useCinema()
  const geo = useUserLocation({ auto: false })
  const filmsToday = useFilmsToday()
  const mapRef = useRef(null)

  const [useGeo, setUseGeo] = useState(false)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('dekat')
  const [tab, setTab] = useState('Semua')
  const [focusId, setFocusId] = useState(null)
  const reveal = useReveal(PAGE)

  // kota aktif: pilihan pengguna (?kota=), lalu kota bioskop pilihannya, lalu Jakarta
  const wanted = params.get('kota') || selected?.city || 'Jakarta'
  const city = CITIES.find((c) => c.name.toLowerCase() === wanted.toLowerCase()) || CITIES[0]
  const geoOn = useGeo && geo.status === 'ok'
  const origin = useMemo(
    () => (geoOn ? { lat: geo.lat, lon: geo.lon, label: 'lokasimu sekarang', city: null } : { lat: city.lat, lon: city.lon, label: `pusat kota ${city.name}`, city: city.name }),
    [geoOn, geo.lat, geo.lon, city.lat, city.lon, city.name]
  )

  // seluruh kota (20 km dari pusat kota) kalau pilih kota; 10 km kalau pakai lokasi
  const radius = geoOn ? 10 : 20

  // Bioskop sungguhan dimuat otomatis; cabang KursiKu langsung tampil tanpa menunggu server peta.
  const [real, retry] = useRealCinemas(origin, radius)

  function pickCity(name) {
    setUseGeo(false)
    const next = new URLSearchParams(params)
    next.set('kota', name)
    setParams(next, { replace: true })
  }
  function useMyLocation() {
    setUseGeo(true)
    if (geo.status !== 'ok') geo.request()
  }
  useEffect(() => {
    if (useGeo && (geo.status === 'denied' || geo.status === 'unavailable')) setUseGeo(false)
  }, [useGeo, geo.status])

  // cabang KursiKu yang relevan: sekota dengan pilihan, atau (kalau pakai lokasi) dalam radius
  const kursiku = useMemo(() => {
    const out = []
    cinemas.forEach((c, i) => {
      const p = cinemaCoords(c)
      const km = p ? haversineKm(origin.lat, origin.lon, p.lat, p.lon) : null
      const inScope = origin.city ? String(c.city).toLowerCase() === origin.city.toLowerCase() : km != null && km <= Math.max(radius, 10)
      if (!inScope) return
      out.push({ key: `k-${c.id}`, kind: 'kursiku', cinema: c, name: c.name, km, lat: p?.lat, lon: p?.lon, band: KURSIKU_BAND[i % 4], brand: 'KursiKu' })
    })
    return out.sort((a, b) => (a.km ?? 1e9) - (b.km ?? 1e9))
  }, [cinemas, origin, radius])
  const otherCities = useMemo(() => [...new Set(cinemas.map((c) => c.city))].filter((c) => !origin.city || c.toLowerCase() !== origin.city.toLowerCase()).sort(), [cinemas, origin.city])

  const realItems = useMemo(
    () => real.items.map((b) => ({ key: `r-${b.id}`, kind: 'real', ...b, brand: b.brand || 'Lainnya', realBrand: b.brand, band: BRAND_BAND[b.brand] || 'bg-raised' })),
    [real.items]
  )
  const all = useMemo(() => {
    const byName = [...realItems].sort((a, b) => a.name.localeCompare(b.name, 'id'))
    const needle = q.trim().toLowerCase()
    const list = [...kursiku, ...(sort === 'az' ? byName : realItems)]
    return needle ? list.filter((it) => [it.name, it.address, it.cinema?.address, it.cinema?.city, it.brand].filter(Boolean).join(' ').toLowerCase().includes(needle)) : list
  }, [kursiku, realItems, q, sort])

  // tombol saring: Semua, KursiKu, lalu tiap jaringan yang ada
  const tabs = useMemo(() => {
    const count = {}
    for (const it of all) count[it.brand] = (count[it.brand] || 0) + 1
    const rest = Object.entries(count)
      .filter(([k]) => k !== 'KursiKu')
      .sort((a, b) => (a[0] === 'Lainnya') - (b[0] === 'Lainnya') || b[1] - a[1])
    return [['Semua', all.length], ...(count.KursiKu ? [['KursiKu', count.KursiKu]] : []), ...rest]
  }, [all])
  const activeTab = tabs.some(([k]) => k === tab) ? tab : 'Semua'
  const shown = useMemo(() => all.filter((it) => activeTab === 'Semua' || it.brand === activeTab), [all, activeTab])

  // saringan berganti: daftar kembali ke awal
  const { reset } = reveal
  useEffect(() => {
    reset()
    setFocusId(null)
  }, [activeTab, origin.lat, origin.lon, q, sort, reset])

  const markers = useMemo(
    () =>
      shown.flatMap((it) =>
        Number.isFinite(it.lat) && Number.isFinite(it.lon)
          ? [{ id: it.key, lat: it.lat, lon: it.lon, title: it.name, sub: it.kind === 'kursiku' ? it.cinema.address : [it.realBrand, it.address].filter(Boolean).join(' · '), kind: it.kind, href: directionsUrl(it) }]
          : []
      ),
    [shown]
  )

  function showOnMap(key) {
    setFocusId(key)
    // di layar lebar peta menempel di samping daftar; di HP peta ada di atas, jadi geser ke sana
    if (!window.matchMedia('(min-width: 1024px)').matches) mapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
  function choose(c) {
    select(c.id)
    navigate('/sedang-tayang')
  }

  const pill = (label, active, onClick, extra = null) => (
    <button
      key={label}
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-10 shrink-0 rounded-xl border-2 border-edge px-3.5 text-sm font-bold ${active ? 'bg-ink text-page' : 'bg-panel text-ink hover:bg-raised'}`}
    >
      {label}
      {extra}
    </button>
  )

  const visible = shown.slice(0, reveal.count)
  const listLoading = (loading && cinemas.length === 0) || real.status === 'loading'

  return (
    <div className="space-y-6">
      <PageHead
        id="bioskop-judul"
        title="Bioskop"
        tone="green"
        sub="Pilih kota atau pakai lokasimu, lalu cari nama bioskop atau mal. Cabang KursiKu yang bisa dipesan dan bioskop sungguhan (XXI, CGV, dan lainnya) tampil dalam satu daftar."
      >
        <div className="mt-5 grid gap-3 sm:grid-cols-[auto_minmax(0,16rem)_minmax(0,1fr)] sm:items-end">
          <button type="button" onClick={useMyLocation} aria-pressed={geoOn} disabled={geo.status === 'locating'} className={btnPrimary}>
            {geo.status === 'locating' ? 'Mencari lokasi…' : geoOn ? '📍 Memakai lokasimu' : '📍 Pakai lokasiku'}
          </button>
          <label className="block text-xs font-bold text-ink-2">
            Kota
            <select value={geoOn ? '' : origin.city} onChange={(e) => pickCity(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border-2 border-edge bg-panel px-3 text-sm font-bold text-ink">
              {geoOn && (
                <option value="" disabled>
                  Lokasimu sekarang
                </option>
              )}
              {[...CITIES].sort((a, b) => a.name.localeCompare(b.name, 'id')).map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-bold text-ink-2">
            Cari bioskop
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Nama bioskop, mal, atau jalan…"
              className="mt-1 min-h-11 w-full rounded-xl border-2 border-edge bg-panel px-3 text-sm font-bold text-ink placeholder:font-normal placeholder:text-faint"
            />
          </label>
        </div>
        {(geo.status === 'denied' || geo.status === 'unavailable') && (
          <p role="alert" className="mt-3 rounded-xl border-2 border-warn-line bg-warn-bg p-3 text-sm">
            {geo.status === 'denied' ? 'Izin lokasi ditolak. Pilih kota di atas, atau izinkan lokasi di pengaturan browser.' : 'Lokasi tidak bisa ditentukan. Pilih kota di atas.'}
          </p>
        )}
      </PageHead>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div role="group" aria-label="Saring menurut jaringan bioskop" className="-mx-1 flex min-w-0 flex-1 gap-2 overflow-x-auto px-1 pb-1">
          {tabs.map(([k, n]) => pill(k, activeTab === k, () => setTab(k), <span className="tnum ml-1.5 text-xs opacity-80">{n}</span>))}
        </div>
        <label className="flex items-center gap-2 text-xs font-bold text-muted">
          Urutkan
          <select value={sort} onChange={(e) => setSort(e.target.value)} className="min-h-10 rounded-xl border-2 border-edge bg-panel px-2 text-sm font-bold text-ink">
            <option value="dekat">Terdekat</option>
            <option value="az">A–Z</option>
          </select>
        </label>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
        {/* peta: di HP di atas daftar, di layar lebar menempel di samping */}
        <section ref={mapRef} aria-labelledby="peta-judul" className="order-first lg:order-last lg:sticky lg:top-24">
          <h2 id="peta-judul" className="sr-only">
            Peta bioskop
          </h2>
          <Suspense fallback={<Skeleton className="h-72 lg:h-[34rem]" />}>
            <CinemaMap markers={markers} focusId={focusId} label="Peta cabang KursiKu dan bioskop sungguhan" className="max-sm:!h-52 lg:!h-[34rem]" />
          </Suspense>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-2">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="inline-block h-3.5 w-3.5 rounded-full border-2 border-edge bg-accent" />
              Cabang KursiKu (bisa dipesan)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="inline-block h-3.5 w-3.5 rounded-full border-2 border-edge bg-tile-yellow" />
              Bioskop sungguhan (info saja)
            </span>
          </p>
        </section>

        <section aria-labelledby="daftar-judul" aria-busy={listLoading}>
          <h2 id="daftar-judul" className="mb-3 text-sm text-ink-2" aria-live="polite">
            <span className="font-display text-xl font-extrabold text-ink">{shown.length} bioskop</span>{' '}
            {real.status === 'loading' ? 'sejauh ini' : q.trim() ? `cocok dengan “${q.trim()}”` : geoOn ? `dalam ${radius} km dari lokasimu` : `di sekitar ${origin.city}`}
          </h2>

          {selected && (
            <p className="mb-3 text-sm text-ink-2">
              Bioskop pilihanmu: <strong>{selected.name}</strong>.{' '}
              <button type="button" onClick={() => select(null)} className="inline-flex min-h-11 items-center font-bold text-accent-ink underline">
                Pakai semua bioskop
              </button>
            </p>
          )}
          {error && <ErrorBox message={error} onRetry={reload} />}

          {kursiku.length === 0 && !loading && !error && (activeTab === 'Semua' || activeTab === 'KursiKu') && (
            <p className="mb-4 rounded-xl border-2 border-dashed border-line-strong p-3 text-sm text-ink-2">
              Belum ada cabang KursiKu di {origin.city || 'sekitarmu'}.{' '}
              {otherCities.length > 0 && (
                <>
                  Cabang kami ada di{' '}
                  {otherCities.map((c, i) => (
                    <span key={c}>
                      {i > 0 && ', '}
                      <button type="button" onClick={() => pickCity(c)} className="font-bold text-accent-ink underline">
                        {c}
                      </button>
                    </span>
                  ))}
                  .
                </>
              )}
            </p>
          )}

          <ul className="space-y-4">
            {visible.map((it) =>
              it.kind === 'kursiku' ? (
                <KursikuCard key={it.key} it={it} n={filmsToday ? filmsToday[it.cinema.id] || 0 : null} selected={selected?.id === it.cinema.id} focus={focusId === it.key} nearest={it.key === kursiku[0]?.key && it.km != null && !!geoOn} onChoose={choose} onMap={showOnMap} />
              ) : (
                <RealCard key={it.key} it={it} focus={focusId === it.key} onMap={showOnMap} />
              )
            )}
          </ul>

          {real.status === 'loading' && (
            <div aria-hidden={false} className="mt-4 space-y-3">
              <SearchNote />
              {shown.length === 0 && <Skeleton className="h-28" />}
              <Skeleton className="h-28" />
            </div>
          )}
          {real.status === 'error' && (
            <div className="mt-4">
              <ErrorBox message={real.error} onRetry={retry} />
            </div>
          )}
          {real.status === 'done' && shown.length === 0 && (
            <Empty title="Tidak ada bioskop yang tercatat">Data peta di daerah ini mungkin belum lengkap. Coba kata kunci lain atau pilih kota lain.</Empty>
          )}
          <MoreButton shown={visible.length} total={shown.length} onMore={reveal.more} step={PAGE} noun="bioskop" />
        </section>
      </div>

      {/* tiket XXI dan CGV hanya bisa dibeli di situs resmi mereka */}
      <section aria-labelledby="resmi-judul" className="space-y-3">
        <h2 id="resmi-judul" className="font-display text-xl font-extrabold">
          Mau jadwal dan tiket XXI atau CGV sungguhan?
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            ['XXI', 'bg-tile-yellow', 'Jadwal dan tiket XXI, The Premiere, dan IMAX.'],
            ['CGV', 'bg-tile-pink', 'Jadwal dan tiket CGV, termasuk 4DX, ScreenX, dan Sweetbox.'],
          ].map(([name, tone, text]) => (
            <a key={name} href={BRAND_SITES[name]} target="_blank" rel="noopener noreferrer" className={`nb-card nb-lift flex items-center justify-between gap-4 p-4 ${tone}`}>
              <span>
                <span className="block font-display text-lg font-extrabold leading-tight">Beli tiket {name} di situs resminya</span>
                <span className="mt-1 block text-sm text-ink-2">{text}</span>
              </span>
              <span aria-hidden="true" className="text-2xl font-bold">
                ↗
              </span>
            </a>
          ))}
        </div>
        <p className="text-xs text-muted">
          KursiKu bukan mitra XXI atau CGV dan tidak menjual tiket mereka; jadwal, kursi, dan pembayaran di KursiKu hanya simulasi. Data lokasi: ©{' '}
          <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
            kontributor OpenStreetMap
          </a>
          , lewat Overpass API. Bisa kurang lengkap atau tidak terbaru. Jaringan (XXI, CGV, ...) dan format (IMAX, 4DX, ...) hanya muncul kalau tertulis di data peta.
        </p>
      </section>

      <p className="text-xs text-muted">
        Mau tahu film apa yang tayang di KursiKu? Lihat <Link to="/sedang-tayang" className="font-bold underline">Sedang tayang</Link> atau{' '}
        <Link to="/segera-hadir" className="font-bold underline">Segera hadir</Link>.
      </p>
    </div>
  )
}

function Band({ band, children }) {
  return (
    <div aria-hidden="true" className={`flex w-14 shrink-0 items-center justify-center border-r-2 border-edge px-1 text-center font-display text-lg font-extrabold leading-none ${band}`}>
      {children}
    </div>
  )
}

function KursikuCard({ it, n, selected, focus, nearest, onChoose, onMap }) {
  const c = it.cinema
  const studios = Array.isArray(c.formats) && c.formats.length ? c.formats : STUDIO_FALLBACK
  const pos = it.lat != null ? { lat: it.lat, lon: it.lon } : null
  return (
    <li className={`nb-card flex overflow-hidden ${focus ? 'ring-4 ring-accent' : ''}`}>
      <Band band={it.band}>
        <span className="text-2xl">{c.name.replace(/^KursiKu\s*/i, '').charAt(0) || 'K'}</span>
      </Band>
      <div className="min-w-0 flex-1 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-xl font-extrabold leading-tight tracking-tight">{c.name}</h3>
            <p className="text-sm font-bold text-ink-2">{c.city}</p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <Chip tone="pink">Bisa dipesan</Chip>
            {nearest && <Sticker>Terdekat</Sticker>}
            {selected && <Chip tone="green">Dipilih</Chip>}
            {it.km != null && <span className="tnum text-xs font-bold text-ink-2">{fmtKm(it.km)}</span>}
          </div>
        </div>
        <p className="mt-1.5 text-sm text-muted">{c.address}</p>
        <p className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {n != null && <Chip tone={n > 0 ? 'green' : 'plain'}>{n > 0 ? `${n} film tayang hari ini` : 'Tidak ada tayangan hari ini'}</Chip>}
          {studios.map((f) => (
            <Chip key={f} tone="plain">
              {f}
            </Chip>
          ))}
        </p>
        <p className="tnum mt-2 text-sm text-ink-2">
          Mulai <strong>{rupiah(c.price_regular)}</strong>
          <span className="text-muted"> · Premium {rupiah(c.price_premium)}</span>
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
          <button type="button" onClick={() => onChoose(c)} className={btnPrimary}>
            {selected ? 'Lihat film di sini' : 'Pilih & lihat film'}
          </button>
          {pos && (
            <>
              <button type="button" onClick={() => onMap(it.key)} className="inline-flex min-h-11 items-center text-sm font-bold text-accent-ink underline">
                Lihat di peta
              </button>
              <a href={directionsUrl(pos)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-accent-ink underline">
                Rute
              </a>
            </>
          )}
        </div>
      </div>
    </li>
  )
}

function RealCard({ it, focus, onMap }) {
  const site = it.website || BRAND_SITES[it.realBrand]
  return (
    <li className={`nb-card flex overflow-hidden ${focus ? 'ring-4 ring-accent' : ''}`}>
      <Band band={it.band}>{it.realBrand ? <span className="text-sm [overflow-wrap:anywhere]">{it.realBrand}</span> : <span className="text-2xl">?</span>}</Band>
      <div className="min-w-0 flex-1 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-extrabold leading-tight tracking-tight">{it.name}</h3>
            <CinemaTags brand={it.realBrand} formats={it.formats} className="mt-2" />
            {!it.realBrand && it.formats.length === 0 && (
              <Chip tone="plain" className="mt-2">
                Bioskop independen
              </Chip>
            )}
          </div>
          <p className="tnum shrink-0 font-display text-2xl font-extrabold leading-none text-accent-ink">{fmtKm(it.km)}</p>
        </div>
        {it.address && <p className="mt-2 text-sm text-muted">{it.address}</p>}
        {it.hours && <p className="mt-1 text-xs text-muted">Jam buka (data peta): {it.hours}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-0 text-sm font-bold">
          <button type="button" onClick={() => onMap(it.key)} className="inline-flex min-h-11 items-center text-accent-ink underline">
            Lihat di peta
          </button>
          <a href={directionsUrl(it)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-accent-ink underline">
            Rute
          </a>
          {site && (
            <a href={site} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-accent-ink underline">
              Situs resmi
            </a>
          )}
        </div>
      </div>
    </li>
  )
}
