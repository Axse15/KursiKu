import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase, unwrap } from '../lib/supabase'
import { useAsync } from '../lib/useAsync'
import { useCinema } from '../lib/cinema'
import { dayKey, fmtDayChip, fmtTime, rupiah, scoreLabel } from '../lib/config'
import { studioLabel } from '../lib/kursi'
import { dealPercent, dealPrice } from '../lib/deals'
import { cinemaCoords, rankCinemas, useUserLocation } from '../lib/geo'
import { SHARE_REAL, fmtKm, hash100, haversineKm, realKey, saveRealCinema } from '../lib/nearby'
import { fmtReleaseLong, isEnded, releaseInfo, untilLabel } from '../lib/release'
import { ageOf } from '../lib/age'
import { useAuth } from '../lib/auth'
import { useProfile } from '../lib/profile'
import { useFormats } from '../lib/extra'
import CinemaPicker from '../components/CinemaPicker'
import NearbyCinemas from '../components/NearbyCinemas'
import ReleaseTag from '../components/ReleaseTag'
import TrailerModal, { isValidYoutubeKey } from '../components/TrailerModal'
import AgeBadge from '../components/AgeBadge'
import Reviews from '../components/Reviews'
import ShareButton from '../components/ShareButton'
import WatchButton from '../components/WatchButton'
import { Backdrop, Chip, Empty, ErrorBox, Poster, SectionTitle, Skeleton, Sticker } from '../components/ui'
import { SITE } from '../lib/site'

const HERO_BTN = 'inline-flex min-h-11 items-center rounded-xl border-2 border-white bg-black/50 px-4 text-sm font-bold text-white hover:bg-black/80 disabled:opacity-60'

export default function Movie() {
  const { id } = useParams()
  const { cinemas, selected, select, loading: cinemaLoading } = useCinema()
  const { loading: authLoading } = useAuth()
  const { loading: profileLoading } = useProfile()
  const formatOf = useFormats()
  const [day, setDay] = useState(null)
  const [trailerOpen, setTrailerOpen] = useState(false)
  // bioskop sungguhan (hasil peta) yang diklik di daftar "terdekat"; jadwalnya diambil dari cabang KursiKu terdekat
  const [realPick, setRealPick] = useState(null)
  useEffect(() => {
    if (selected) setRealPick(null) // memilih cabang KursiKu lewat menu membatalkan pilihan bioskop sungguhan
  }, [selected])
  // Pengguna belum memilih bioskop -> cari yang terdekat otomatis (minta izin lokasi sekali per sesi tab).
  // Menunggu data login/profil dulu, karena bioskop favorit di profil bisa menentukan pilihan.
  const geo = useUserLocation({ auto: !selected && !cinemaLoading && !authLoading && !profileLoading })

  const { data, loading, error, reload } = useAsync(async () => {
    const movie = unwrap(await supabase.from('movies').select('*').eq('id', id).maybeSingle())
    if (!movie) return { movie: null, showtimes: [] }
    // semua jadwal film ini (7 hari, di beberapa belas cabang), disaring per bioskop di sisi browser
    const showtimes = unwrap(
      await supabase
        .from('showtimes')
        .select('*, cinemas(name, city)')
        .eq('movie_id', id)
        .gte('starts_at', new Date().toISOString())
        .order('starts_at')
        .limit(1000)
    )
    return { movie, showtimes }
  }, [id])

  useEffect(() => {
    if (data?.movie) document.title = `${data.movie.title} | KursiKu`
  }, [data?.movie])

  if (error) return <ErrorBox message={error} onRetry={reload} />
  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40" />
        <Skeleton className="h-24" />
      </div>
    )
  }
  if (!data.movie || isEnded(data.movie, data.showtimes.length > 0)) {
    return (
      <Empty title="Film tidak ditemukan">
        <Link to="/" className="font-semibold text-accent-ink underline">Kembali ke beranda</Link>
      </Empty>
    )
  }

  const { movie, showtimes } = data
  const rel = releaseInfo(movie)
  const soon = rel.status === 'soon'
  const year = movie.release_date ? movie.release_date.slice(0, 4) : null
  const age = ageOf(movie)

  // Bioskop sungguhan yang dipilih: pakai jadwal film ini di cabang KursiKu terdekat. Sebagian film saja yang "tayang" di tiap
  // bioskop (aturan yang sama dengan halaman detail bioskop, supaya keduanya selalu cocok).
  // cabang KursiKu terdekat dari satu titik: jadwalnya dipakai untuk bioskop sungguhan di titik itu
  const branchFor = (pt) => {
    let best = null
    for (const c of cinemas) {
      const p = cinemaCoords(c)
      if (!p) continue
      const d = haversineKm(pt.lat, pt.lon, p.lat, p.lon)
      if (!best || d < best.d) best = { c, d }
    }
    return best?.c || cinemas[0] || null
  }
  // Bioskop sungguhan hanya ditampilkan kalau film ini memang tayang di sana (aturan sama dengan halaman detail bioskop)
  // dan cabang KursiKu penggantinya punya jadwal film ini. Kalau tidak, bioskopnya disembunyikan dari daftar.
  const airsAt = (b) => {
    const base = branchFor(b)
    return hash100(`${realKey(b.id)}:${movie.id}`) < SHARE_REAL && !!base && showtimes.some((s) => s.cinema_id === base.id)
  }
  let realInfo = null
  if (realPick && !selected) {
    let best = null
    for (const c of cinemas) {
      const p = cinemaCoords(c)
      if (!p) continue
      const d = haversineKm(realPick.lat, realPick.lon, p.lat, p.lon)
      if (!best || d < best.d) best = { c, d }
    }
    const key = realKey(realPick.id)
    realInfo = { base: best?.c || cinemas[0] || null, key, shown: hash100(`${key}:${movie.id}`) < SHARE_REAL }
  }

  // Cabang KursiKu disembunyikan: jadwal baru tampil setelah pengguna memilih bioskop sungguhan (XXI, CGV, ...)
  const needPick = !SITE.showBranches && !realInfo

  // jadwal di bioskop pilihan -> daftar hari -> kelompok per bioskop pada hari terpilih
  const list = realInfo
    ? realInfo.shown && realInfo.base
      ? showtimes.filter((s) => s.cinema_id === realInfo.base.id)
      : []
    : selected
      ? showtimes.filter((s) => s.cinema_id === selected.id)
      : needPick
        ? []
        : showtimes
  const firstOfDay = {}
  for (const s of list) firstOfDay[dayKey(s.starts_at)] ||= s.starts_at
  const days = Object.keys(firstOfDay)
  const activeDay = days.includes(day) ? day : days[0]

  const byCinema = {}
  for (const s of list) {
    if (dayKey(s.starts_at) !== activeDay) continue
    const cinema = realInfo
      ? { name: realPick.name, brand: realPick.brand, city: SITE.showBranches ? `Jadwal dan harga cabang ${s.cinemas?.name || 'KursiKu'}` : '' }
      : s.cinemas
    ;(byCinema[s.cinema_id] ||= { cinema, items: [] }).items.push(s)
  }

  // urutkan bioskop dari yang terdekat (kalau lokasi diketahui); yang tak punya koordinat di belakang
  const kmOf = {}
  if (geo.status === 'ok') for (const r of rankCinemas(cinemas, geo.lat, geo.lon)) kmOf[String(r.cinema.id)] = r.km
  const groups = Object.entries(byCinema).sort(([a], [b]) => (kmOf[a] ?? 1e9) - (kmOf[b] ?? 1e9))
  // pada bioskop sungguhan pilihan, "terdekat" tidak berlaku (hanya satu kelompok, berisi jadwal cabang pengganti)
  const nearestId = !realInfo && groups.length > 0 && kmOf[groups[0][0]] != null ? groups[0][0] : null
  const nearest = nearestId ? { cinema: groups[0][1].cinema, km: kmOf[nearestId] } : null

  return (
    <article className="space-y-8">
      <div className="on-photo nb-card relative overflow-hidden bg-[#13111f] p-4 text-white sm:p-8">
        <div aria-hidden="true" className="absolute inset-0" style={{ background: `linear-gradient(120deg, ${movie.poster_from}, ${movie.poster_to})` }} />
        <Backdrop src={movie.backdrop_url} />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/75 to-black/40" />
        <div className="relative flex gap-4 sm:gap-8">
          <Poster
            movie={movie}
            showMeta={false}
            className="aspect-[2/3] w-28 shrink-0 self-start rounded-xl !border-white shadow-2xl sm:w-48"
          />
          <div className="min-w-0">
            <h1 className="text-3xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl">{movie.title}</h1>
            {rel.status !== 'now' && <ReleaseTag info={rel} onDark className="mt-3" />}
            <p className="mt-3 text-sm text-white/90">
              {movie.genre} · {movie.duration_min} menit{year && ` · ${year}`}
            </p>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-xs font-bold">
              <AgeBadge age={age} onPhoto />
              {movie.vote_average ? (
                <span className="rounded-lg border-2 border-white/70 px-2 py-0.5">★ {Number(movie.vote_average).toFixed(1)} TMDB</span>
              ) : (
                <span className="rounded-lg border-2 border-white/70 px-2 py-0.5">{scoreLabel(movie)}</span>
              )}
              {movie.imdb_rating && (
                <span className="rounded-lg border-2 border-white/70 px-2 py-0.5">IMDb {Number(movie.imdb_rating).toFixed(1)}</span>
              )}
            </p>
            <p className="mt-4 hidden max-w-2xl leading-relaxed text-white/90 sm:line-clamp-4 sm:block">{movie.synopsis}</p>
          </div>
        </div>
        <p className="relative mt-4 text-sm leading-relaxed text-white/90 sm:hidden">{movie.synopsis}</p>
        <div className="relative mt-5 flex flex-wrap gap-2.5">
          {isValidYoutubeKey(movie.trailer_key) && (
            <button type="button" onClick={() => setTrailerOpen(true)} className="nb-lift inline-flex min-h-11 items-center gap-2 rounded-xl border-2 border-white bg-white px-5 text-sm font-bold text-black">
              ▶ Tonton trailer
            </button>
          )}
          <WatchButton movieId={movie.id} soon={soon} className={HERO_BTN} />
          <ShareButton
            title={movie.title}
            text={soon ? `${movie.title} segera tayang. Lihat di KursiKu:` : `Nonton ${movie.title}, yuk! Jadwal dan tiketnya di KursiKu:`}
            url={`/film/${movie.id}`}
            className={HERO_BTN}
          />
        </div>
      </div>

      {trailerOpen && (
        <TrailerModal videoKey={movie.trailer_key} title={movie.title} onClose={() => setTrailerOpen(false)} />
      )}

      {/* Jadwal di kolom utama (kiri), keterangan film di kolom samping (kanan, ikut menempel saat menggulir).
          Di HP urutannya: jadwal dulu, baru keterangan, karena tujuan utama halaman ini adalah memesan. */}
      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 space-y-8 lg:col-span-8">
          {soon ? (
            <section className="nb-card bg-tile-lilac p-5" aria-labelledby="segera-info">
              <h2 id="segera-info" className="text-2xl font-extrabold tracking-tight">Segera hadir</h2>
              <p className="mt-2 text-ink">
                Rilis {fmtReleaseLong(rel.date)} ({untilLabel(rel.days).toLowerCase()}).
              </p>
              <p className="mt-1 text-sm text-ink-2">Jadwal dan tiket dibuka saat film rilis. Sementara itu, kamu bisa menonton trailernya.</p>
            </section>
          ) : (
            <section aria-labelledby="jadwal-judul">
              <SectionTitle id="jadwal-judul">Jadwal tayang</SectionTitle>

              {/* satu panel pengaturan: bioskop, lokasi terdekat, lalu tanggal */}
              <div className="nb-card space-y-4 p-4 sm:p-5">
                <div>
                  <p className="mb-2 text-xs font-bold text-muted">Bioskop</p>
                  <CinemaPicker />
                </div>
                {!selected && showtimes.length > 0 && (
                  <NearbyCinemas
                    geo={geo}
                    nearest={nearest}
                    onPick={() => select(nearestId)}
                    onPickReal={(b) => {
                      saveRealCinema(b) // disimpan supaya halaman pilih kursi bisa mengenali nama dan mereknya
                      setRealPick(b)
                      setDay(null)
                    }}
                    pickedId={realPick?.id}
                    canShow={airsAt}
                  />
                )}
                {realInfo && (
                  <p className="rounded-xl bg-raised px-3 py-2.5 text-sm leading-relaxed">
                    Kamu memilih <strong>{realPick.name}</strong>.{' '}
                    {SITE.showBranches
                      ? `Jadwal dan harga mengikuti cabang KursiKu terdekat${realInfo.base ? ` (${realInfo.base.name})` : ''}, dan tiketnya diterbitkan KursiKu.`
                      : 'Tiketnya diterbitkan KursiKu.'}{' '}
                    <button type="button" onClick={() => setRealPick(null)} className="inline-flex min-h-11 items-center font-semibold text-accent-ink underline">
                      {SITE.showBranches ? 'Lihat semua bioskop' : 'Ganti bioskop'}
                    </button>
                  </p>
                )}

                {list.length > 0 && (
                  <div>
                    <p className="mb-2 text-xs font-bold text-muted">Tanggal</p>
                    <div role="group" aria-label="Pilih tanggal" className="no-bar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                      {days.map((d) => {
                        const { top, bottom } = fmtDayChip(firstOfDay[d])
                        const active = d === activeDay
                        const pct = dealPercent(movie.id, firstOfDay[d])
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
                            {pct > 0 && <span className={`block text-[11px] font-semibold ${active ? '' : 'text-accent-ink'}`}>−{pct}%</span>}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-5">
                {showtimes.length === 0 ? (
                  <Empty title="Belum ada jadwal">
                    Jadwal dibuat otomatis setiap hari. Coba muat ulang halaman beberapa saat lagi.
                  </Empty>
                ) : needPick ? (
                  <Empty title="Pilih bioskop dulu">
                    Pilih bioskop dari daftar terdekat di atas, atau{' '}
                    <Link to="/bioskop" className="font-semibold text-accent-ink underline">
                      cari bioskop di kotamu
                    </Link>
                    , lalu jadwal film ini akan tampil.
                  </Empty>
                ) : list.length === 0 ? (
                  <Empty title={`Film ini belum tayang di ${realInfo ? realPick.name : selected.name}`}>
                    <button
                      type="button"
                      onClick={() => (realInfo ? setRealPick(null) : select(null))}
                      className="font-semibold text-accent-ink underline"
                    >
                      Lihat semua bioskop
                    </button>
                  </Empty>
                ) : (
                  <div className="space-y-4">
                    {groups.map(([cinemaId, { cinema, items }]) => (
                      <section
                        key={cinemaId}
                        className={`nb-card relative overflow-hidden sm:grid sm:grid-cols-[minmax(0,15rem)_1fr] ${cinemaId === nearestId ? 'bg-tile-green' : ''}`}
                      >
                        <h3 className="p-4 text-lg font-extrabold leading-tight tracking-tight sm:p-5">
                          {cinema?.name}
                          <span className="mt-0.5 block text-sm font-normal text-ink-2">
                            {cinema?.city}
                            {SITE.showBranches && kmOf[cinemaId] != null && ` · ${fmtKm(kmOf[cinemaId])}`}
                          </span>
                          {cinemaId === nearestId && <Sticker className="mt-2">Terdekat</Sticker>}
                        </h3>
                        {/* sobekan tiket: garis putus dengan dua lekukan, jam tayang ada di sisi sobekan */}
                        <div className="relative border-t-2 border-dashed border-edge bg-raised p-4 sm:border-l-2 sm:border-t-0 sm:p-5">
                          <span aria-hidden="true" className="absolute -left-2.5 -top-[11px] size-5 rounded-full border-2 border-edge bg-page sm:-left-[11px] sm:-top-2.5" />
                          <span aria-hidden="true" className="absolute -right-2.5 -top-[11px] size-5 rounded-full border-2 border-edge bg-page sm:left-[-11px] sm:right-auto sm:top-auto sm:-bottom-2.5" />
                          <ul className="flex flex-wrap gap-2.5">
                            {items.map((s) => {
                              const pct = dealPercent(movie.id, s.starts_at)
                              return (
                                <li key={s.id}>
                                  <Link
                                    to={`/pilih-kursi/${s.id}${realInfo ? `?bioskop=${realInfo.key}` : ''}`}
                                    className="nb-lift block min-h-11 min-w-[5.5rem] rounded-xl border-2 border-edge bg-panel px-3 py-2 text-center shadow-nb"
                                  >
                                    <span className="tnum block text-lg font-semibold">{fmtTime(s.starts_at)}</span>
                                    <span className="block text-xs text-muted">{studioLabel(cinema, s.studio)}</span>
                                    {formatOf(s) && <span className="block text-xs text-ink-2">{formatOf(s)}</span>}
                                    {pct > 0 && <span className="block text-xs text-faint line-through">{rupiah(s.price_regular)}</span>}
                                    <span className={`tnum block text-xs ${pct > 0 ? 'font-semibold text-accent-ink' : 'text-muted'}`}>
                                      {rupiah(dealPrice(s.price_regular, pct))}
                                    </span>
                                  </Link>
                                </li>
                              )
                            })}
                          </ul>
                        </div>
                      </section>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          <Cast movie={movie} />
          {!soon && <Reviews movieId={movie.id} />}
        </div>

        <aside aria-label="Keterangan film" className="min-w-0 space-y-5 lg:sticky lg:top-24 lg:col-span-4">
          <FilmFacts movie={movie} age={age} />
        </aside>
      </div>
    </article>
  )
}

// Satu baris keterangan film (label + isi). Tidak tampil kalau datanya kosong.
function Fact({ label, children }) {
  if (!children) return null
  return (
    <div className="grid gap-0.5 border-b-2 border-line py-2.5 last:border-b-0 sm:grid-cols-[7rem_1fr] sm:gap-4 lg:grid-cols-1 lg:gap-0.5">
      <dt className="text-sm font-bold text-muted">{label}</dt>
      <dd className="text-sm font-semibold sm:text-base">{children}</dd>
    </div>
  )
}

// Keterangan lengkap film: jenis, produser, sutradara, penulis, produksi, dan batas usia.
// Datanya dari TMDB (supabase-v9.sql + impor ulang). Bagian yang kosong disembunyikan.
function FilmFacts({ movie, age }) {
  const cast = Array.isArray(movie.cast_members) ? movie.cast_members.filter((c) => c?.name) : []
  const genres = movie.genres || movie.genre
  const hasCrew = movie.producers || movie.director || movie.writers || movie.production || cast.length > 0

  return (
    <>
      <section aria-labelledby="info-film" className="nb-card p-5">
        <h2 id="info-film" className="text-xl font-extrabold tracking-tight sm:text-2xl">
          Info film
        </h2>
        <dl className="mt-2">
          <Fact label="Jenis Film">
            <span className="flex flex-wrap gap-1.5">
              {String(genres)
                .split(',')
                .map((g) => g.trim())
                .filter(Boolean)
                .map((g) => (
                  <Chip key={g} tone="plain">
                    {g}
                  </Chip>
                ))}
            </span>
          </Fact>
          <Fact label="Produser">{movie.producers}</Fact>
          <Fact label="Sutradara">{movie.director}</Fact>
          <Fact label="Penulis">{movie.writers}</Fact>
          <Fact label="Produksi">{movie.production}</Fact>
          <Fact label="Durasi">{movie.duration_min ? `${movie.duration_min} menit` : null}</Fact>
        </dl>
        {!hasCrew && (
          <p className="mt-3 text-sm text-muted">
            Data sutradara, produser, penulis, produksi, dan pemeran belum tersedia untuk film ini.
          </p>
        )}
      </section>

      <section aria-labelledby="usia-film" className="nb-card bg-tile-yellow p-5">
        <h2 id="usia-film" className="text-xl font-extrabold tracking-tight sm:text-2xl">Batas usia</h2>
        {age ? (
          <>
            <p className="mt-3 flex items-center gap-4">
              <span
                aria-hidden="true"
                className="grid size-16 shrink-0 place-items-center rounded-2xl border-2 border-edge bg-panel font-display text-3xl font-extrabold shadow-nb"
              >
                {age.label}
              </span>
              <span>
                <span className="block text-lg font-extrabold leading-tight">{age.long}</span>
                <span className="block text-sm text-ink-2">Penonton di bawah batas ini sebaiknya tidak menonton.</span>
              </span>
            </p>
          </>
        ) : (
          <p className="mt-3 text-sm text-ink-2">Klasifikasi usia film ini belum tersedia.</p>
        )}
      </section>
    </>
  )
}

// Pemeran: daftar nama kecil di bawah jadwal (di kolom utama), tidak tampil kalau datanya kosong.
function Cast({ movie }) {
  const cast = Array.isArray(movie.cast_members) ? movie.cast_members.filter((c) => c?.name) : []
  if (cast.length === 0) return null
  return (
    <section aria-labelledby="cast-film">
      <SectionTitle id="cast-film">Pemeran</SectionTitle>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {cast.map((c) => (
          <li key={c.name} className="nb-flat bg-tile-lilac p-3">
            <p className="text-sm font-bold leading-snug">{c.name}</p>
            {c.character && <p className="mt-0.5 text-xs text-ink-2">sebagai {c.character}</p>}
          </li>
        ))}
      </ul>
    </section>
  )
}
