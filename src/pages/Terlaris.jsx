import { Link } from 'react-router-dom'
import { CRITERIA } from '../lib/spk'
import { ratingOf } from '../lib/rank'
import { RANK_DAYS, useRanking } from '../lib/useRanking'
import PageHead from '../components/PageHead'
import { DOTS, Empty, ErrorBox, MoreButton, Notch, Poster, Skeleton, useReveal } from '../components/ui'

// Pengunjung hanya melihat peringkatnya, bukan skor mentah. Cara menilainya ada di lib/spk.js dan lib/useRanking.js.

// Angka besar di sobekan tiket: jumlah tiket terjual (atau rating kalau belum ada penjualan sama sekali)
function sold(row) {
  const t = row.values.tickets
  if (t > 0) return { big: t, small: 'tiket' }
  const r = ratingOf(row.movie)
  return { big: r ? r.toFixed(1) : '-', small: 'rating' }
}

// Genre, rating, dan jumlah tiket dalam satu baris keterangan
function Meta({ movie, tickets }) {
  const r = ratingOf(movie)
  const parts = [movie.genre, r ? `★ ${r.toFixed(1)}` : null, tickets == null ? null : tickets > 0 ? `${tickets} tiket` : 'belum terjual'].filter(Boolean)
  return <p className="tnum text-sm text-muted">{parts.join(' · ')}</p>
}

function Stat({ label, value }) {
  return (
    <div>
      <dt className="text-xs font-bold text-muted">{label}</dt>
      <dd className="tnum font-display text-xl font-extrabold leading-tight sm:text-2xl">{value}</dd>
    </div>
  )
}

// Juara 1: kartu tiket lebar. Skor ada di sobekan kanan.
function Leader({ row }) {
  const m = row.movie
  return (
    <Link to={`/film/${m.id}`} className="group nb-card nb-lift relative grid grid-cols-[7.5rem_1fr] overflow-hidden bg-tile-yellow sm:grid-cols-[11rem_1fr] lg:grid-cols-[16rem_1fr_13rem]">
      <div className="on-photo relative min-h-44">
        <Poster movie={m} showMeta={false} framed={false} className="h-full w-full rounded-none" />
      </div>
      <div className="flex min-w-0 flex-col justify-center gap-2 p-4 sm:p-6">
        <div className="flex items-center gap-2">
          <span className="tnum grid size-11 place-items-center rounded-xl border-2 border-edge bg-accent font-display text-2xl font-extrabold text-on-accent">1</span>
          <span className="text-sm font-extrabold">Terlaris saat ini</span>
        </div>
        <h2 className="line-clamp-3 font-display text-2xl font-extrabold leading-[1.05] tracking-tight sm:text-4xl">{m.title}</h2>
        <Meta movie={m} tickets={null} />
        <dl className="mt-1 hidden gap-6 sm:flex">
          <Stat label="Pesanan" value={row.values.orders} />
          <Stat label="Terjual 7 hari terakhir" value={row.values.recent} />
        </dl>
      </div>

      {/* ringkasan angka di HP (kolom info terlalu sempit untuk tiga angka) */}
      <dl className="tnum col-span-2 flex justify-around gap-2 border-t-2 border-edge px-3 py-2.5 text-center sm:hidden">
        <Stat label="Pesanan" value={row.values.orders} />
        <Stat label="Terjual 7 hari terakhir" value={row.values.recent} />
      </dl>

      {/* sobekan: tiket terjual */}
      <div className="relative col-span-2 flex items-center justify-between gap-4 border-t-2 border-dashed border-edge bg-raised px-4 py-3 sm:px-6 lg:col-span-1 lg:flex-col lg:justify-center lg:border-l-2 lg:border-t-0 lg:px-4">
        <Notch className="-left-2.5 -top-[11px] lg:-left-[11px] lg:-top-2.5 lg:left-auto" />
        <Notch className="-right-2.5 -top-[11px] lg:-bottom-[11px] lg:-left-[11px] lg:right-auto lg:top-auto" />
        <p className="tnum flex items-baseline gap-1.5 lg:flex-col lg:items-center lg:gap-0">
          <span className="font-display text-5xl font-extrabold leading-none lg:text-7xl">{sold(row).big}</span>
          <span className="text-xs font-bold text-muted">{sold(row).small === 'tiket' ? 'tiket terjual' : 'rating'}</span>
        </p>
        <span className="text-sm font-bold text-accent-ink group-hover:underline">
          Lihat jadwal <span aria-hidden="true">›</span>
        </span>
      </div>
    </Link>
  )
}

// Juara 2 dan 3: kartu horizontal, tiket terjual di sobekan kanan
function Runner({ row }) {
  const m = row.movie
  return (
    <li>
      <Link to={`/film/${m.id}`} className="nb-card nb-lift relative flex h-full overflow-hidden">
        <div className="on-photo relative w-24 shrink-0 sm:w-32">
          <Poster movie={m} showMeta={false} framed={false} className="h-full min-h-40 w-full rounded-none" />
          <span className="tnum absolute left-2 top-2 grid size-9 place-items-center rounded-lg border-2 border-edge bg-panel font-display text-xl font-extrabold text-ink" aria-label={`Peringkat ${row.rank}`}>
            {row.rank}
          </span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 p-3 sm:p-4">
          <h2 className="line-clamp-2 font-display text-lg font-extrabold leading-tight tracking-tight sm:text-xl">{m.title}</h2>
          <Meta movie={m} tickets={null} />
          <p className="mt-1 text-sm font-bold text-accent-ink">
            Lihat jadwal <span aria-hidden="true">›</span>
          </p>
        </div>
        <div className="relative flex w-20 shrink-0 flex-col items-center justify-center border-l-2 border-dashed border-edge bg-raised text-center sm:w-24">
          <Notch className="-left-[11px] -top-[11px]" />
          <Notch className="-bottom-[11px] -left-[11px]" />
          <span className="tnum font-display text-4xl font-extrabold leading-none">{sold(row).big}</span>
          <span className="mt-1 text-xs font-bold text-muted">{sold(row).small}</span>
        </div>
      </Link>
    </li>
  )
}

// Peringkat 4 dan seterusnya: satu baris yang bisa diketuk seluruhnya
function Row({ row }) {
  const m = row.movie
  return (
    <li>
      <Link to={`/film/${m.id}`} className="nb-flat nb-lift flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
        <span className="tnum w-8 shrink-0 text-center font-display text-2xl font-extrabold text-muted" aria-label={`Peringkat ${row.rank}`}>
          {row.rank}
        </span>
        <Poster movie={m} showMeta={false} compact className="aspect-[2/3] w-11 shrink-0 rounded-lg sm:w-12" />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-base font-extrabold leading-tight tracking-tight sm:text-lg">{m.title}</span>
          <Meta movie={m} tickets={null} />
        </span>
        <span className="tnum shrink-0 text-right">
          <span className="block font-display text-2xl font-extrabold leading-none">{sold(row).big}</span>
          <span className="block text-xs text-muted">{sold(row).small}</span>
        </span>
      </Link>
    </li>
  )
}

export default function Terlaris() {
  const reveal = useReveal(10)
  const { rows, loading, error, reload } = useRanking()

  if (error) return <ErrorBox message={`Data film terlaris gagal dimuat: ${error}`} onRetry={reload} />
  if (loading || !rows) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-40" />
        <Skeleton className="h-72" />
        <Skeleton className="h-96" />
      </div>
    )
  }

  if (rows.length === 0) {
    return (
      <div className="space-y-8">
        <PageHead id="terlaris-judul" title="Film terlaris" tone="blue" />
        <Empty title="Belum ada film untuk ditampilkan">Film muncul di sini setelah ada jadwal tayang atau penjualan tiket.</Empty>
      </div>
    )
  }

  const totalTickets = rows.reduce((s, r) => s + r.values.tickets, 0)
  const sellers = rows.filter((r) => r.values.tickets > 0).length
  const [first, ...runners] = rows.slice(0, 3)
  const rest = rows.slice(3)
  // film tanpa penjualan dipisah supaya daftar utama berisi film yang benar-benar laku
  const listed = totalTickets === 0 ? rest : rest.filter((r) => r.values.tickets > 0)
  const unsold = totalTickets === 0 ? [] : rest.filter((r) => r.values.tickets === 0)

  return (
    <div className="space-y-8 sm:space-y-10">
      <header className="nb-card bg-tile-blue p-4 sm:p-6 lg:p-8" style={DOTS}>
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 id="terlaris-judul" className="font-display text-3xl font-extrabold leading-[1.05] tracking-tight sm:text-4xl lg:text-5xl">
              Film terlaris
            </h1>
            <p className="mt-2 max-w-xl text-sm text-ink-2 sm:text-base">
              Film yang paling banyak dipilih penonton KursiKu dalam {RANK_DAYS} hari terakhir.
            </p>
          </div>
          <dl className="grid grid-cols-3 gap-2 sm:gap-3 lg:w-[26rem]">
            {[
              ['Tiket terjual', totalTickets],
              ['Film laku', sellers],
              ['Film dinilai', rows.length],
            ].map(([l, v]) => (
              <div key={l} className="nb-flat px-3 py-2">
                <dt className="text-xs font-bold text-muted">{l}</dt>
                <dd className="tnum font-display text-2xl font-extrabold leading-tight">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      {totalTickets === 0 && (
        <p role="status" className="rounded-xl border-2 border-warn-line bg-warn-bg p-4 text-sm text-ink-2">
          Belum ada tiket terjual dalam {RANK_DAYS} hari terakhir, jadi urutan sementara mengikuti rating film.
        </p>
      )}

      <section aria-label="Tiga film teratas" className="space-y-5">
        <Leader row={first} />
        {runners.length > 0 && (
          <ol start={2} className="grid gap-5 lg:grid-cols-2">
            {runners.map((r) => (
              <Runner key={r.movie.id} row={r} />
            ))}
          </ol>
        )}
      </section>

      {listed.length > 0 && (
        <section aria-labelledby="peringkat-judul">
          <h2 id="peringkat-judul" className="font-display text-2xl font-extrabold tracking-tight">
            Peringkat selanjutnya
          </h2>
          <p className="mb-4 mt-1 text-sm text-muted">Nomor mengikuti urutan peringkat. Film yang belum terjual ada di daftar paling bawah, jadi nomornya bisa melompat.</p>
          <ol start={4} className="grid gap-3 lg:grid-cols-2">
            {listed.slice(0, reveal.count).map((r) => (
              <Row key={r.movie.id} row={r} />
            ))}
          </ol>
          <MoreButton shown={Math.min(reveal.count, listed.length)} total={listed.length} onMore={reveal.more} step={10} />
        </section>
      )}

      {unsold.length > 0 && (
        <details className="nb-flat group p-4 text-sm">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-bold">
            {unsold.length} film belum ada penjualan
            <span aria-hidden="true" className="transition-transform group-open:rotate-90">›</span>
          </summary>
          <p className="mt-1 text-muted">Film ini sedang tayang tapi belum terjual dalam {RANK_DAYS} hari terakhir, jadi urutannya hanya dari rating.</p>
          <ul className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2">
            {unsold.map((r) => (
              <li key={r.movie.id}>
                <Link to={`/film/${r.movie.id}`} className="tnum flex min-h-11 items-center gap-3 hover:underline">
                  <span className="w-8 shrink-0 text-right text-muted">{r.rank}</span>
                  <span className="min-w-0 flex-1 truncate font-bold">{r.movie.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}

      <section aria-labelledby="hitung-judul" className="nb-card bg-tile-lilac p-4 sm:p-6" style={DOTS}>
        <h2 id="hitung-judul" className="font-display text-2xl font-extrabold tracking-tight">
          Bagaimana peringkat dihitung
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-ink-2">
          Metode SAW (Simple Additive Weighting): tiap kriteria diskalakan terhadap film tertinggi (0 sampai 1), dikalikan bobot, lalu dijumlahkan.
          Hasil penjumlahan tertinggi ada di peringkat 1.
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {CRITERIA.map((c) => (
            <li key={c.key} className="nb-flat p-3">
              <p className="tnum font-display text-3xl font-extrabold leading-none">{c.weight}%</p>
              <p className="mt-1.5 font-bold">{c.label}</p>
              <p className="mt-0.5 text-xs text-muted">{c.hint}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
