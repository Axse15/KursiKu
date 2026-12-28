import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { supabase, unwrap } from "../lib/supabase";
import { useAsync } from "../lib/useAsync";
import { cinemaLabel, fmtDate, fmtTime, rupiah } from "../lib/config";
import { sortSeats } from "../lib/seats";
import { kelompokKelas, studioLabel } from "../lib/kursi";
import { classCinema } from "../lib/venue";
import { loadSnacks, snackOrder, ticketRows, useFormats, useMovieArt, useVenues } from "../lib/extra";
import SnackArt from "../components/SnackArt";
import SeatQr from "../components/SeatQr";
import CalendarButtons from "../components/CalendarButtons";
import ShareButton from "../components/ShareButton";
import { orderTotals } from "../lib/order";
import { usePromoMap } from "../lib/usePromos";
import { Empty, ErrorBox, Poster, Skeleton, btnGhost } from "../components/ui";
import RefundBox from "../components/RefundBox";
import { SCAN_EVENT } from "../components/ScanNotifier";
import { SITE } from "../lib/site";

const fmtScan = (iso) =>
  new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso));

export const BOOKING_SELECT =
  "booking_code, seat_code, customer_name, promo_code, deal_percent, points_used, created_at, showtimes(id, movie_id, starts_at, studio, price_regular, price_premium, movies(title), cinemas(name, city))";

export default function Ticket() {
  const { code } = useParams();
  const fromCheckout = useLocation().state; // hanya dikirim Checkout sesaat setelah bayar
  const justPaid = fromCheckout?.earned !== undefined;
  const [pdfState, setPdfState] = useState("idle"); // idle | busy | error
  const earned = fromCheckout?.earned || 0;

  const {
    data: rows,
    loading,
    error,
    reload,
  } = useAsync(
    async () =>
      (await ticketRows([code])) ??
      unwrap(
        await supabase
          .from("bookings")
          .select(BOOKING_SELECT)
          .eq("booking_code", code),
      ),
    [code],
  );
  // Kolom checked_in_at baru ada setelah supabase-v12.sql dijalankan. Dibaca terpisah dan kegagalannya diabaikan,
  // supaya tiket tetap tampil di database yang belum punya kolom itu.
  const { data: fetchedScan } = useAsync(async () => {
    // validasi menandai semua baris kursi satu pesanan sekaligus, jadi cukup membaca satu baris
    const viaCode = await ticketRows([code]).catch(() => []);
    if (viaCode) return viaCode[0]?.checked_in_at || null;
    const r = await supabase
      .from("bookings")
      .select("checked_in_at")
      .eq("booking_code", code)
      .limit(1);
    return r.error ? null : r.data?.[0]?.checked_in_at || null;
  }, [code]);
  // Pembaruan langsung: ScanNotifier (Realtime) mengirim kejadian saat petugas memindai atau membatalkan validasi tiket ini.
  const [live, setLive] = useState(null);
  useEffect(() => {
    setLive(null);
    const onScan = (e) =>
      e.detail?.code === code && setLive({ code, at: e.detail.at });
    window.addEventListener(SCAN_EVENT, onScan);
    return () => window.removeEventListener(SCAN_EVENT, onScan);
  }, [code]);
  const scanned = live ? live.at : fetchedScan;
  const promoCode = rows?.[0]?.promo_code || null;
  const { data: promoMap } = usePromoMap();
  const venueOf = useVenues([code]);
  const formatOf = useFormats();
  const { data: snacks } = useAsync(() => snackOrder(code), [code]);
  const { data: menu } = useAsync(loadSnacks, []); // hanya untuk foto menunya
  const artOf = useMovieArt([rows?.[0]?.showtimes?.movie_id]);

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (loading && !rows) return <Skeleton className="h-96" />;
  if (!rows || rows.length === 0) {
    return (
      <Empty title="Tiket tidak ditemukan">
        <RefundBox code={code} />
        Periksa kembali kode booking kamu.{" "}
        <Link to="/" className="font-semibold text-accent-ink underline">
          Ke beranda
        </Link>
      </Empty>
    );
  }

  if (promoCode && !promoMap) return <Skeleton className="h-96" />; // tunggu data promo supaya total tidak sempat tampil tanpa potongan

  const showtime = rows[0].showtimes;
  const art = artOf(showtime.movie_id);
  const venue = venueOf(code); // bioskop sungguhan yang dipilih saat memesan, kalau ada
  const kelasCinema = classCinema(venue, showtime.cinemas);
  const seats = sortSeats(rows.map((r) => r.seat_code));
  const promo = promoCode ? promoMap?.[promoCode] || null : null;
  const pointsUsed = rows.reduce((sum, r) => sum + (r.points_used || 0), 0); // dicatat di baris kursi pertama
  const { dealPercent, dealDiscount, discount, pointsDiscount, total } =
    orderTotals(seats, showtime, promo, rows[0].deal_percent || 0, pointsUsed);

  const savePdf = async () => {
    setPdfState("busy");
    try {
      const { downloadTicketPdf } = await import("../lib/ticketPdf");
      const cap = (t) => t.replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
      const notes = [];
      if (dealDiscount > 0) notes.push(`Diskon film ${dealPercent}% - ${rupiah(dealDiscount)}`);
      if (discount > 0) notes.push(`Promo ${promoCode} - ${rupiah(discount)}`);
      if (pointsDiscount > 0) notes.push(`Poin ${pointsUsed} - ${rupiah(pointsDiscount)}`);
      if (snacks) notes.push(`Makanan: ${snacks.items.map((i) => `${i.qty}x ${i.name}`).join(", ")}`);
      await downloadTicketPdf({
        code,
        title: showtime.movies.title,
        venue: venue ? venue.name : showtime.cinemas ? cinemaLabel(showtime) : "",
        when: `${cap(fmtDate(showtime.starts_at))} · ${fmtTime(showtime.starts_at)} · ${studioLabel(kelasCinema, showtime.studio)}`,
        seats: seats.join(", "),
        kelas: kelompokKelas(kelasCinema, seats, showtime.studio),
        name: rows[0].customer_name,
        total: rupiah(total + (snacks?.total || 0)).replace(/\u00a0/g, " "),
        notes,
      });
      setPdfState("idle");
    } catch (e) {
      console.error(e);
      setPdfState("error");
    }
  };

  return (
    <section>
      {justPaid && (
        <p
          role="status"
          className="mb-5 rounded-xl border-2 border-ok/40 bg-ok-bg p-3 text-sm font-medium text-ok print:hidden"
        >
          Pembayaran berhasil. Ini e-tiket kamu.
          {earned > 0 && (
            <>
              {" "}
              Kamu dapat <strong className="tnum">+{earned} poin</strong>.
            </>
          )}
        </p>
      )}
      {fromCheckout?.swapped && (
        <p role="status" className="mb-5 rounded-xl border-2 border-ok/40 bg-ok-bg p-3 text-sm font-medium text-ok print:hidden">
          Jadwal berhasil diganti. Kode dan QR tiketmu tetap sama. QR per orang yang sudah dikirim tidak berlaku lagi, jadi buat ulang.
        </p>
      )}
      {scanned && (
        <p
          role="status"
          className="mb-5 rounded-xl border-2 border-edge bg-tile-lilac p-3 text-sm font-bold text-ink print:hidden"
        >
          Tiket ini sudah dipindai di pintu masuk pada {fmtScan(scanned)}. Kode
          yang sama tidak bisa dipakai masuk lagi.
        </p>
      )}

      <div className="print-ticket overflow-hidden nb-card md:flex">
        {art && (
          <div className="hidden w-52 shrink-0 border-r-2 border-edge lg:block print:hidden">
            <Poster movie={art} showMeta={false} framed={false} compact className="h-full !rounded-none" />
          </div>
        )}
        <div className="min-w-0 p-5 sm:p-6 md:flex-1 md:p-7">
          <p className="text-sm font-semibold text-accent-ink">
            E-Tiket KursiKu
          </p>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            {showtime.movies.title}
          </h1>
          {venue ? (
            <>
              <p className="mt-3 font-semibold">{venue.name}</p>
              {SITE.showBranches && (
                <p className="text-xs text-muted">
                  Jadwal dan harga cabang {cinemaLabel(showtime)}
                </p>
              )}
            </>
          ) : (
            showtime.cinemas && (
              <p className="mt-3 font-semibold">{cinemaLabel(showtime)}</p>
            )
          )}
          <p className="mt-1 text-sm capitalize text-muted">
            {fmtDate(showtime.starts_at)} · {fmtTime(showtime.starts_at)} ·{" "}
            {studioLabel(kelasCinema, showtime.studio)}
            {formatOf(showtime) && ` · ${formatOf(showtime)}`}
          </p>

          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5 border-t-2 border-dashed border-edge/40 pt-5 text-sm">
            <div>
              <dt className="text-xs text-muted">Kursi</dt>
              <dd className="text-2xl font-extrabold leading-tight text-accent-ink">
                {seats.join(", ")}
              </dd>
              {kelompokKelas(kelasCinema, seats, showtime.studio).map((g) => (
                <dd key={g.name} className="mt-1 text-xs text-muted">
                  <b className="text-ink-2">{g.name}</b>
                  {" · "}
                  {g.seats.join(", ")}
                </dd>
              ))}
            </div>
            <div>
              <dt className="text-xs text-muted">Atas nama</dt>
              <dd className="text-lg font-semibold">{rows[0].customer_name}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Total</dt>
              <dd className="tnum text-lg font-semibold">{rupiah(total + (snacks?.total || 0))}</dd>
              {snacks && (
                <dd className="tnum text-xs text-muted">
                  Tiket {rupiah(total)} + makanan {rupiah(snacks.total)}
                </dd>
              )}
              {dealDiscount > 0 && (
                <dd className="tnum text-xs text-muted">
                  Diskon film {dealPercent}% − {rupiah(dealDiscount)}
                </dd>
              )}
              {discount > 0 && (
                <dd className="tnum text-xs text-muted">
                  Promo {promoCode} − {rupiah(discount)}
                </dd>
              )}
              {pointsDiscount > 0 && (
                <dd className="tnum text-xs text-muted">
                  Poin {pointsUsed} − {rupiah(pointsDiscount)}
                </dd>
              )}
              {promoCode && !promo && promoMap && (
                <dd className="text-xs text-muted">Promo {promoCode}</dd>
              )}
            </div>
            <div>
              <dt className="text-xs text-muted">Kode booking</dt>
              <dd className="tnum text-lg font-semibold tracking-wide">
                {code}
              </dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-col items-center justify-center border-t-2 border-dashed border-edge bg-tile-yellow p-6 md:w-64 md:shrink-0 md:border-l-2 md:border-t-0">
          <div className="rounded-xl border-2 border-edge bg-white p-3 shadow-nb">
            <QRCodeSVG value={code} size={164} />
          </div>
          <p className="mt-3 text-center text-xs text-ink-2">
            Tunjukkan QR ini di pintu masuk
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-3 print:hidden">
        <button
          type="button"
          onClick={savePdf}
          disabled={pdfState === "busy"}
          className={btnGhost}
        >
          {pdfState === "busy" ? "Menyiapkan PDF…" : "Simpan PDF"}
        </button>
        {/* kode dan QR sengaja tidak ikut: siapa pun yang memegangnya bisa masuk memakai tiket ini */}
        <ShareButton
          label="Ajak teman"
          title={showtime.movies.title}
          text={`Aku nonton ${showtime.movies.title}${venue ? ` di ${venue.name}` : ""}, ${fmtDate(showtime.starts_at)} pukul ${fmtTime(showtime.starts_at)}, kursi ${seats.join(", ")}. Ikut, yuk!`}
          url={`/film/${showtime.movie_id}`}
        />
        <Link to="/" className={btnGhost}>
          Pesan lagi
        </Link>
        <Link to="/riwayat" className={btnGhost}>
          Riwayat pesanan
        </Link>
      </div>
      {pdfState === "error" && (
        <p role="alert" className="mt-3 text-sm font-semibold text-danger print:hidden">
          PDF gagal dibuat. Coba lagi, atau periksa koneksi internet kamu.
        </p>
      )}
      {fromCheckout?.snackFailed && (
        <p role="alert" className="mt-5 rounded-xl border-2 border-warn-line bg-warn-bg p-3 text-sm print:hidden">
          Tiketmu sudah jadi, tapi pesanan makanannya tidak tersimpan dan tidak ditagih. Pesan langsung di konter bioskop.
        </p>
      )}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
      {snacks && (
        <section aria-labelledby="makanan-tiket" className="nb-flat h-full p-4 sm:p-5">
          <h2 id="makanan-tiket" className="font-display text-lg font-extrabold tracking-tight">Makanan dan minuman</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {snacks.items.map((i) => (
              <li key={i.name} className="flex items-center gap-3">
                <SnackArt name={i.name} src={menu?.find((m) => m.name === i.name)?.image_url} className="size-12 shrink-0 rounded-lg border-2 border-edge" />
                <span className="font-bold">{i.qty}× {i.name}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-ink-2">{snacks.picked_up_at ? "Sudah diambil." : "Tunjukkan QR tiket ini di konter untuk mengambilnya."}</p>
        </section>
      )}
      {seats.length > 1 && !scanned && <SeatQr code={code} title={showtime.movies.title} />}
      {!scanned && Date.parse(showtime.starts_at) > Date.now() && (
        <CalendarButtons
          code={code}
          title={showtime.movies.title}
          place={venue ? venue.name : showtime.cinemas ? cinemaLabel(showtime) : "Bioskop"}
          startsAt={showtime.starts_at}
          seats={seats}
        />
      )}
      {rows[0].mine && !scanned && new Date(showtime.starts_at) - Date.now() > 2 * 3600 * 1000 && (
        <section aria-labelledby="ganti-tiket" className="nb-flat flex h-full flex-col items-start p-4 sm:p-5 print:hidden">
          <h2 id="ganti-tiket" className="font-display text-lg font-extrabold tracking-tight">Ganti jadwal</h2>
          <p className="mt-1 text-sm text-ink-2">Pindah ke jam atau hari lain tanpa membatalkan. Bisa sekali, paling lambat 2 jam sebelum tayang.</p>
          <Link to={`/ganti-jadwal/${code}`} className={`${btnGhost} mt-4`}>Pilih jadwal lain</Link>
        </section>
      )}
      <RefundBox code={code} />
      </div>
      <p className="mt-6 text-sm print:hidden">
        Ada kendala dengan tiket ini?{" "}
        <Link to={`/bantuan?kode=${code}`} className="font-bold text-accent-ink underline">
          Hubungi kami
        </Link>
      </p>
    </section>
  );
}
