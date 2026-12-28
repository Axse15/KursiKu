import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase, unwrap } from "../lib/supabase";
import { useAsync } from "../lib/useAsync";
import { rememberReturn, useAuth } from "../lib/auth";
import { getCodes } from "../lib/booking";
import { cinemaLabel, fmtDate, fmtTime, fmtWhen } from "../lib/config";
import { sortSeats } from "../lib/seats";
import { kelompokKelas, studioLabel } from "../lib/kursi";
import { classCinema } from "../lib/venue";
import { ticketRows, useMovieArt, useVenues } from "../lib/extra";
import {
  Chip,
  Empty,
  ErrorBox,
  Poster,
  SectionTitle,
  Skeleton,
  Sticker,
  pageTitleCls,
} from "../components/ui";
import { SCAN_EVENT } from "../components/ScanNotifier";
import { BOOKING_SELECT } from "./Ticket";

const CODE_OK = /^KSK-[A-Z0-9]{6}$/; // kode dari localStorage disaring dulu sebelum masuk ke filter query

// Satu pesanan: poster, film dan jadwal, lalu sobekan berisi nomor kursi.
function OrderCard({ o, art, venue, scanned, big }) {
  const cinema = classCinema(venue, o.showtime.cinemas);
  const seats = sortSeats(o.seats);
  return (
    <Link to={`/tiket/${o.code}`} className={`flex h-full overflow-hidden nb-card nb-lift ${big ? "" : "shadow-none"}`}>
      <span className={`shrink-0 border-r-2 border-edge ${big ? "w-28 sm:w-32" : "w-20"}`}>
        {art ? <Poster movie={art} showMeta={false} framed={false} compact className={`h-full !rounded-none ${big ? "min-h-44" : "min-h-28"}`} /> : <span className="block h-full bg-raised" />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col p-4">
        <span className={`block font-display font-extrabold leading-tight tracking-tight ${big ? "text-xl" : "text-base"}`}>{o.showtime.movies.title}</span>
        {(venue || o.showtime.cinemas) && <span className="mt-1 block text-sm font-bold text-accent-ink">{venue ? venue.name : cinemaLabel(o.showtime)}</span>}
        <span className="mt-1 block text-sm capitalize text-ink-2">
          {fmtDate(o.showtime.starts_at)}, {fmtTime(o.showtime.starts_at)}
        </span>
        <span className="block text-xs text-muted">{studioLabel(cinema, o.showtime.studio)}, {kelompokKelas(cinema, o.seats, o.showtime.studio).map((g) => g.name).join(", ")}</span>
        {(scanned || o.promo || o.points > 0) && (
          <span className="mt-2 flex flex-wrap gap-1.5">
            {scanned && <Chip tone="green" title="Sudah dipindai di pintu masuk">Sudah dipindai</Chip>}
            {o.promo && <Sticker>Promo {o.promo}</Sticker>}
            {o.points > 0 && <Sticker>Poin −{o.points}</Sticker>}
          </span>
        )}
        <span className="mt-auto flex items-end justify-between gap-3 border-t-2 border-dashed border-edge/40 pt-2.5">
          <span><span className="block text-xs text-muted">Kursi</span><span className="font-display text-lg font-extrabold leading-tight">{seats.join(", ")}</span></span>
          <span className="text-right text-xs text-muted">{o.boughtAt && <span className="block">Dibeli {fmtWhen(o.boughtAt)}</span>}<span className="tnum block">{o.code}</span></span>
        </span>
      </span>
    </Link>
  );
}

export default function History() {
  const { enabled, user, loading: authLoading } = useAuth();

  const {
    data: orders,
    loading,
    error,
    reload,
  } = useAsync(async () => {
    if (authLoading) return null; // tunggu status login dulu supaya tidak memuat dua kali
    const codes = getCodes().filter((c) => CODE_OK.test(c));

    // login: semua pesanan akun ini + pesanan dari browser ini. Tamu: hanya dari browser ini.
    const scope = (q) => {
      if (user && codes.length > 0)
        return q.or(
          `user_id.eq.${user.id},booking_code.in.(${codes.join(",")})`,
        );
      if (user) return q.eq("user_id", user.id);
      return q.in("booking_code", codes);
    };
    if (!user && codes.length === 0) return [];
    // supabase-v31: pesanan akun dibaca langsung, tiket lama di browser ini lewat kodenya. Sebelum itu: satu pencarian gabungan.
    const byCode = await ticketRows(codes);
    let rows;
    if (byCode) {
      const own = user ? unwrap(await supabase.from("bookings").select(BOOKING_SELECT).eq("user_id", user.id)) : [];
      const have = new Set(own.map((r) => r.booking_code));
      rows = [...own, ...byCode.filter((r) => !have.has(r.booking_code))];
    } else rows = unwrap(await scope(supabase.from("bookings").select(BOOKING_SELECT)));

    // Tiket yang sudah dipindai di pintu masuk. Kolom checked_in_at baru ada setelah supabase-v12.sql, jadi dibaca terpisah
    // dan kegagalannya diabaikan (riwayat tetap tampil, hanya tanpa tanda).
    const scanned = {};
    for (const r of byCode || []) if (r.checked_in_at) scanned[r.booking_code] = r.checked_in_at;
    try {
      const r = await scope(
        supabase
          .from("bookings")
          .select("booking_code, checked_in_at")
          .not("checked_in_at", "is", null),
      );
      if (!r.error)
        for (const x of r.data || []) scanned[x.booking_code] = x.checked_in_at;
    } catch {
      /* abaikan */
    }

    // satu pesanan = banyak baris kursi; gabungkan per kode booking.
    // Urutan: yang TERAKHIR DIBELI di atas (bukan menurut jam tayang), supaya pesanan yang baru dibayar langsung kelihatan.
    const map = {};
    for (const r of rows) {
      const o = (map[r.booking_code] ||= {
        code: r.booking_code,
        showtime: r.showtimes,
        seats: [],
        boughtAt: r.created_at,
        promo: r.promo_code,
        points: 0,
        scannedAt: scanned[r.booking_code] || null,
      });
      o.seats.push(r.seat_code);
      o.points += r.points_used || 0;
    }
    const at = (o) => (o.boughtAt ? Date.parse(o.boughtAt) : 0);
    return Object.values(map).sort(
      (a, b) =>
        at(b) - at(a) ||
        new Date(b.showtime.starts_at) - new Date(a.showtime.starts_at),
    );
  }, [authLoading, user?.id]);

  // Pembaruan langsung dari ScanNotifier (Realtime): tanda muncul tanpa muat ulang saat petugas memindai tiket.
  const [live, setLive] = useState({});
  useEffect(() => {
    const onScan = (e) =>
      e.detail?.code &&
      setLive((l) => ({ ...l, [e.detail.code]: e.detail.at }));
    window.addEventListener(SCAN_EVENT, onScan);
    return () => window.removeEventListener(SCAN_EVENT, onScan);
  }, []);
  const scannedOf = (o) => (o.code in live ? live[o.code] : o.scannedAt);
  const venueByCode = useVenues((orders || []).map((o) => o.code));
  const venueOf = (o) => venueByCode(o.code); // bioskop sungguhan pilihan saat memesan

  const artOf = useMovieArt((orders || []).map((o) => o.showtime.movie_id));
  const isNext = (o) => new Date(o.showtime.starts_at).getTime() > Date.now() - 3 * 3600 * 1000 && !scannedOf(o);

  let content;
  if (error) content = <ErrorBox message={error} onRetry={reload} />;
  else if (authLoading || orders == null)
    content = <Skeleton className="h-40" />;
  else if (orders.length === 0)
    content = (
      <Empty title="Belum ada pesanan">
        <Link to="/" className="font-semibold text-accent-ink underline">
          Pesan tiket pertamamu
        </Link>
      </Empty>
    );
  else
    content = (
      <div className="space-y-10">
        {[
          ["Akan ditonton", orders.filter(isNext).sort((a, b) => new Date(a.showtime.starts_at) - new Date(b.showtime.starts_at)), true],
          ["Sudah lewat", orders.filter((o) => !isNext(o)), false],
        ].map(([title, list, next]) =>
          list.length === 0 ? null : (
            <section key={title}>
              <SectionTitle aside={<span className="tnum text-sm text-muted">{list.length} pesanan</span>}>{title}</SectionTitle>
              <ul className={`grid gap-4 ${next ? "lg:grid-cols-2" : "md:grid-cols-2 lg:grid-cols-3"}`}>
                {list.map((o) => (
                  <li key={o.code}><OrderCard o={o} art={artOf(o.showtime.movie_id)} venue={venueOf(o)} scanned={scannedOf(o)} big={next} /></li>
                ))}
              </ul>
            </section>
          ),
        )}
      </div>
    );

  return (
    <section>
      <h1 className={pageTitleCls}>Riwayat pesanan</h1>
      <p className="mb-7 mt-2 max-w-2xl text-sm text-muted">
        {user ? (
          "Semua tiket akunmu. Buka tiketnya untuk menunjukkan QR di pintu masuk."
        ) : (
          <>
            Pemesanan memakai akun, jadi riwayat lengkapmu ada di akun.{" "}
            {enabled && (
              <Link
                to="/masuk"
                onClick={rememberReturn}
                className="font-semibold text-accent-ink underline"
              >
                Masuk
              </Link>
            )}{" "}
            untuk melihatnya. Tiket lama yang tersimpan di browser ini tetap
            tampil di bawah.
          </>
        )}
      </p>
      {content}
    </section>
  );
}
