import { useState } from "react";
import { Link } from "react-router-dom";
import { rupiah } from "../lib/config";
import { call, fmtDateTime, num } from "../lib/admin";
import { useMovieArt, useVenues } from "../lib/extra";
import { useAsync } from "../lib/useAsync";
import { Poster } from "../components/ui";
import SnackArt from "../components/SnackArt";
import { Columns, DailyChart, Meter, PriceSteps, RankBars } from "./charts";
import { Card, ErrorBox, FilterSelect, Icon, Page, Skeleton, Stat, StatRow, TableWrap, td, th } from "./kit";

const SEATS_PER_STUDIO = 80; // 8 baris x 10 kolom
const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

// Pekerjaan yang menunggu admin. Tidak tampil kalau tidak ada.
function Todo() {
  const { data } = useAsync(async () => {
    const [refunds, helps] = await Promise.all([call("admin_refund_requests").catch(() => []), call("admin_help_list", { p_closed: false }).catch(() => [])]);
    return { refund: (refunds || []).filter((r) => r.status === "pending").length, help: (helps || []).filter((h) => h.status === "open").length };
  }, []);
  const items = [
    ["/admin/pembatalan", "undo", data?.refund, "pembatalan menunggu keputusan"],
    ["/admin/bantuan", "inbox", data?.help, "laporan belum dibalas"],
  ].filter((x) => x[2] > 0);
  if (!items.length) return null;
  return (
    <ul aria-label="Perlu ditangani" className="flex flex-wrap gap-3">
      {items.map(([to, icon, n, text]) => (
        <li key={to} className="min-w-0 flex-1 basis-64">
          <Link to={to} className="flex min-h-14 items-center gap-3 rounded-2xl border-2 border-edge bg-tile-yellow px-4 text-sm font-bold hover:brightness-95">
            <Icon name={icon} />
            <span className="flex-1">{n} {text}</span>
            <span className="underline">Buka</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Overview() {
  const [days, setDays] = useState("30");
  const { data, loading, error, reload } = useAsync(() => call("admin_dashboard", { p_days: Number(days) }), [days]);
  // supabase-v34: per bioskop pilihan pembeli, makanan, dan hari tayang. Belum dijalankan = kartunya tidak tampil.
  const { data: extra } = useAsync(() => call("admin_sales_extra", { p_days: Number(days) }).catch(() => null), [days]);
  const artOf = useMovieArt((data?.top_movies || []).map((m) => m.movie_id));
  const venueOf = useVenues((data?.recent || []).map((r) => r.booking_code));
  const t = data?.totals;
  const week = DAYS.map((d, i) => ({ key: d, label: d.slice(0, 3), long: d, value: Number(extra?.weekdays.find((w) => w.day === i + 1)?.tickets || 0) }));

  return (
    <Page
      id="Dashboard"
      title="Ringkasan"
      sub="Penjualan dan jadwal tayang KursiKu."
      actions={
        <FilterSelect id="rentang" label="Periode" value={days} onChange={setDays}>
          <option value="7">7 hari terakhir</option>
          <option value="30">30 hari terakhir</option>
          <option value="90">90 hari terakhir</option>
        </FilterSelect>
      }
    >
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <div className="space-y-5"><Skeleton className="h-24" /><Skeleton className="h-80" /></div>}

      {data && (
        <div className="space-y-5">
          <Todo />
          <StatRow>
            <Stat label="Pendapatan" icon="money" tone="green" value={rupiah(t.revenue)} sub={`${days} hari terakhir`} />
            <Stat label="Pesanan" icon="receipt" tone="yellow" value={num(t.orders)} sub={`${num(t.tickets)} tiket terjual`} />
            <Stat label="Sudah dipindai" icon="scan" tone="blue" value={num(t.checked_in)} sub={t.orders ? `${Math.round((t.checked_in / t.orders) * 100)}% dari pesanan` : "Belum ada pesanan"} />
            <Stat label="Tayang hari ini" icon="calendar" tone="lilac" value={`${data.today.showtimes} jadwal`} sub={data.today.showtimes ? `${num(data.today.sold)} dari ${num(data.today.showtimes * SEATS_PER_STUDIO)} kursi terisi` : "Tidak ada jadwal"} />
          </StatRow>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
            <Card title="Penjualan harian"><DailyChart daily={data.daily} /></Card>
            <Card title="Dari harga normal ke kas" sub="Potongan yang diterima pembeli"><PriceSteps totals={t} /></Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card title="Film terlaris" sub="Jumlah tiket">
              <RankBars
                rows={data.top_movies.slice(0, 6)}
                value={(r) => r.tickets}
                name={(r) => r.title}
                sub={(r) => rupiah(r.revenue)}
                fmt={(v) => `${num(v)} tiket`}
                lead={(r) => <Poster movie={artOf(r.movie_id) || { title: r.title, poster_from: "#4d4780", poster_to: "#1e1b33" }} showMeta={false} compact className="aspect-[2/3] w-9 shrink-0 !rounded-md" />}
              />
            </Card>
            <Card title="Pendapatan per bioskop" sub={extra ? "Bioskop yang dipilih pembeli" : "Menurut cabang jadwal"}>
              <RankBars rows={(extra ? extra.venues : data.by_cinema).slice(0, 6)} value={(r) => Number(r.revenue)} name={(r) => r.name} sub={(r) => `${num(r.orders)} pesanan, ${num(r.tickets)} tiket`} fmt={rupiah} />
            </Card>
          </div>

          <div className={`grid gap-5 ${extra ? "lg:grid-cols-3" : ""}`}>
            {extra && (
              <Card title="Hari nonton favorit" sub="Tiket menurut hari tayang">
                <div className="pt-5"><Columns rows={week} format={(v) => `${num(v)} tiket`} whole values every={1} height="h-40" label="Tiket per hari dalam seminggu" /></div>
              </Card>
            )}
            {extra && (
              <Card title="Makanan terlaris" sub="Porsi terjual">
                <RankBars rows={extra.snacks.slice(0, 4)} value={(r) => Number(r.qty)} name={(r) => r.name} fmt={(v) => `${num(v)} porsi`} empty="Belum ada pesanan makanan." lead={(r) => <SnackArt name={r.name} className="size-9 shrink-0 rounded-md border-2 border-edge" />} />
              </Card>
            )}
            <Card title="Kursi terisi 7 hari ke depan">
              <Meter part={data.occupancy.sold} whole={data.occupancy.capacity} label="Kursi terisi" />
              <p className="mt-3 text-sm text-ink-2">{num(data.occupancy.sold)} dari {num(data.occupancy.capacity)} kursi, di {num(data.occupancy.showtimes)} jadwal.</p>
              <Link to="/admin/jadwal" className="mt-3 inline-block text-sm font-bold underline">Lihat jadwal</Link>
            </Card>
          </div>

          <section aria-labelledby="pesanan-terbaru">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <h2 id="pesanan-terbaru" className="text-lg font-extrabold tracking-tight">Pesanan terbaru</h2>
              <Link to="/admin/pesanan" className="text-sm font-bold underline">Semua pesanan</Link>
            </div>
            {data.recent.length === 0 ? (
              <p className="text-sm text-muted">Belum ada pesanan.</p>
            ) : (
              <TableWrap label="Daftar pesanan terbaru">
                <table className="w-full min-w-[46rem]">
                  <thead>
                    <tr>
                      <th className={th}>Kode</th>
                      <th className={th}>Pembeli</th>
                      <th className={th}>Film</th>
                      <th className={th}>Kursi</th>
                      <th className={th}>Dipesan</th>
                      <th className={th}>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recent.map((r) => (
                      <tr key={r.booking_code}>
                        <td className={`${td} whitespace-nowrap`}><Link to={`/admin/pesanan?q=${r.booking_code}`} className="font-bold underline">{r.booking_code}</Link></td>
                        <td className={td}>{r.customer_name}</td>
                        <td className={td}>{r.movie_title}{venueOf(r.booking_code) && <span className="block text-xs text-muted">{venueOf(r.booking_code).name}</span>}</td>
                        <td className={td}>{r.n_seats}</td>
                        <td className={`${td} whitespace-nowrap`}>{fmtDateTime(r.created_at)}</td>
                        <td className={`${td} tnum whitespace-nowrap font-bold sm:text-right`}>{rupiah(r.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            )}
          </section>

          <p className="text-xs text-muted">
            Sepanjang waktu: {num(data.all_time.orders)} pesanan, {rupiah(data.all_time.revenue)} pendapatan, {num(data.all_time.users)} akun terdaftar ({num(data.all_time.buyers)} pernah membeli), {data.all_time.movies} film.
          </p>
        </div>
      )}
    </Page>
  );
}
