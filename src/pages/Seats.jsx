import { Fragment, useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { supabase, unwrap } from "../lib/supabase";
import { useAsync } from "../lib/useAsync";
import {
  AISLE_AFTER,
  COLS,
  MAX_SEATS,
  ROWS,
  ROWS_FROM_SCREEN,
  PREMIUM_ROWS,
  cinemaLabel,
  fmtDate,
  fmtTime,
  rupiah,
} from "../lib/config";
import {
  VALID_SEAT,
  findBestSeats,
  isPremium,
  seatCode,
  seatPrice,
  sortSeats,
} from "../lib/seats";
import { dealPercent, dealPrice } from "../lib/deals";
import { useAuth } from "../lib/auth";
import { classCinema, venueFromParams } from "../lib/venue";
import {
  kelasBioskop,
  kelasKursi,
  kursiPaket,
  kursiTerkunci,
  lengkapiPaket,
  namaTingkat,
  studioLabel,
} from "../lib/kursi";
import {
  Empty,
  ErrorBox,
  Skeleton,
  btnGhost,
  btnPrimary,
  fieldCls,
  pageTitleCls,
} from "../components/ui";
import { SITE } from '../lib/site'
import OrderHead, { FlowSteps, MOVIE_ART } from '../components/OrderHead'
import { rpcText, seatState, useFormats, useVenues } from '../lib/extra'

// Tamu boleh memilih kursi, tapi membayar butuh login. Dikasih tahu dari awal supaya tidak kaget di langkah berikutnya.
function LoginNote() {
  const { user, loading } = useAuth();
  if (loading || user) return null;
  return (
    <p className="mt-2 text-xs text-muted">
      Kamu akan diminta masuk (atau daftar) sebelum membayar. Kursi pilihanmu
      tetap tersimpan.
    </p>
  );
}

function Seat({ code, status, onToggle, cinema, studio, layout, wheelchair, why }) {
  const premium = isPremium(code);
  const bundle = layout.bundleOf(code);
  // kursi dalam satu paket (mis. Sweetbox) digambar menyambung: kiri membulat, tengah rata, kanan membulat
  const idx = bundle ? bundle.seats.indexOf(code) : -1;
  const join = !bundle
    ? ""
    : idx === 0
      ? " -mr-0.5 rounded-r-none border-r-0 sm:-mr-1"
      : idx === bundle.seats.length - 1
        ? " rounded-l-none"
        : " -mr-0.5 rounded-none border-x-0 sm:-mr-1";
  const label = `Kursi ${code}, ${kelasKursi(cinema, code, studio).name}${wheelchair ? ", tempat kursi roda" : ""}${bundle ? ` (satu paket ${bundle.seats.length} kursi)` : ""}, ${
    status === "taken"
      ? why || "sudah terjual"
      : status === "selected"
        ? "dipilih"
        : "tersedia"
  }`;

  const styles = {
    free: premium
      ? "rounded-t-xl rounded-b-sm border-accent-ink bg-panel text-ink-2 hover:bg-raised"
      : "rounded-md border-field bg-panel text-ink-2 hover:bg-raised",
    selected: `${premium ? "rounded-t-xl rounded-b-sm" : "rounded-md"} border-edge bg-accent font-bold text-on-accent`,
    taken: `${premium ? "rounded-t-xl rounded-b-sm" : "rounded-md"} cursor-not-allowed border-line bg-raised text-faint`,
  };

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={status === "selected"}
      disabled={status === "taken"}
      onClick={() => onToggle(code)}
      className={`flex h-6 w-6 items-center justify-center border-2 text-[10px] font-medium transition-colors sm:h-9 sm:w-9 sm:text-xs lg:h-11 lg:w-11 lg:text-sm ${styles[status]}${join}`}
    >
      {status === "taken" ? (why ? "–" : "✕") : status === "selected" ? "✓" : wheelchair ? "♿\uFE0E" : code.slice(1)}
    </button>
  );
}

function Legend({ layout, extra }) {
  const nama = namaTingkat(layout);
  const item = "flex items-center gap-2 text-xs text-muted";
  const box =
    "flex h-5 w-5 items-center justify-center rounded-sm border-2 text-[10px]";
  return (
    <ul className="mt-6 flex flex-wrap justify-center gap-x-4 gap-y-2">
      <li className={item}>
        <span className={`${box} border-field bg-panel`}>1</span>
        {nama.reguler}
      </li>
      <li className={item}>
        <span className={`${box} rounded-t-lg border-accent-ink bg-panel`}>
          1
        </span>
        {nama.premium}
      </li>
      {[...new Set(layout.bundles.map((b) => b.name))].map((name) => {
        const n = layout.bundles.find((b) => b.name === name).seats.length;
        return (
          <li key={name} className={item}>
            <span className="flex" aria-hidden="true">
              <span className={`${box} -mr-0.5 rounded-r-none border-r-0 border-accent-ink bg-panel`} />
              <span className={`${box} rounded-l-none border-accent-ink bg-panel`} />
            </span>
            {name} (paket {n} kursi)
          </li>
        );
      })}
      <li className={item}>
        <span
          className={`${box} border-edge bg-accent font-bold text-on-accent`}
        >
          ✓
        </span>
        Dipilih
      </li>
      <li className={item}>
        <span className={`${box} border-line bg-raised text-faint`}>✕</span>
        Terjual
      </li>
      {(extra.held.length > 0 || extra.closed.length > 0) && (
        <li className={item}>
          <span className={`${box} border-line bg-raised text-faint`}>–</span>
          Sedang dibayar orang lain atau ditutup
        </li>
      )}
      {extra.wheelchair.length > 0 && (
        <li className={item}>
          <span className={`${box} border-field bg-panel`}>{"♿\uFE0E"}</span>
          Tempat kursi roda
        </li>
      )}
    </ul>
  );
}

export default function Seats() {
  const { showtimeId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const formatOf = useFormats();
  // mode ganti jadwal: ?ganti=KODE&n=jumlah kursi pesanan lama
  const swap = /^KSK-[A-Z0-9]{6}$/.test(params.get("ganti") || "") ? params.get("ganti") : null;
  const swapCount = swap ? Number(params.get("n")) || 1 : 0;
  const swapVenue = useVenues(swap ? [swap] : [])(swap);
  const [swapping, setSwapping] = useState(false);
  const limit = swap ? swapCount : MAX_SEATS;
  const venue = swap ? swapVenue : venueFromParams(params); // bioskop sungguhan yang dipilih di halaman film (kalau ada)

  const { data, loading, error, reload } = useAsync(async () => {
    const showtime = unwrap(
      await supabase
        .from("showtimes")
        .select(`*, movies(${MOVIE_ART}), cinemas(name, city)`)
        .eq("id", showtimeId)
        .maybeSingle(),
    );
    if (!showtime) return null;
    const extra = await seatState(showtimeId, venue?.key, showtime.studio);
    // supabase-v31: nomor kursi terjual ikut di seat_state. Sebelumnya dibaca langsung dari tabel pesanan.
    const soldCodes =
      extra.taken ||
      unwrap(await supabase.from("bookings").select("seat_code").eq("showtime_id", showtimeId)).map((r) => r.seat_code);
    const sold = new Set(soldCodes);
    // taken = semua yang tidak bisa dipilih: terjual, sedang ditahan pembeli lain (10 menit), atau ditutup admin
    return { showtime, sold, extra, taken: new Set([...sold, ...extra.held, ...extra.closed]) };
  }, [showtimeId]);

  const [selected, setSelected] = useState([]);
  const [qty, setQty] = useState("2"); // teks, supaya kolomnya bisa dikosongkan dan diketik ulang
  const [typed, setTyped] = useState("");
  const [notice, setNotice] = useState(
    params.get("conflict")
      ? "Kursi yang kamu pilih baru saja dipesan orang lain. Silakan pilih kursi lain."
      : "",
  );

  // buang pilihan yang ternyata sudah terjual (mis. diambil orang lain) dan beri tahu pengguna
  useEffect(() => {
    if (!data) return;
    const lay = kelasBioskop(classCinema(venue, data.showtime.cinemas), data.showtime.studio);
    const gone = kursiTerkunci(lay, data.taken);
    const lost = selected.filter((c) => gone.has(c));
    if (lost.length > 0) {
      setSelected((sel) => sel.filter((c) => !gone.has(c)));
      setNotice(`Kursi ${lost.join(", ")} baru saja diambil orang lain.`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // Realtime: setiap ada pesanan baru di jadwal ini, muat ulang denah kursi.
  // Database tetap penentu akhir lewat constraint UNIQUE, jadi ini murni soal tampilan.
  // Fitur tambahan: kalau gagal (jaringan, websocket diblokir, dll) halaman tetap jalan tanpa realtime.
  useEffect(() => {
    let channel = null;
    try {
      // nama unik supaya tidak bentrok dengan channel lama yang masih proses ditutup
      channel = supabase
        .channel(
          `kursi-${showtimeId}-${Math.random().toString(36).slice(2, 8)}`,
        )
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "bookings",
            filter: `showtime_id=eq.${showtimeId}`,
          },
          () => reload(),
        )
        .subscribe();
    } catch (e) {
      console.warn("Realtime tidak aktif:", e);
    }
    return () => {
      try {
        if (channel) supabase.removeChannel(channel);
      } catch {
        /* abaikan */
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showtimeId]);

  // kursi yang sedang ditahan pembeli lain tidak dikirim lewat Realtime: segarkan tiap 10 detik selama halaman terlihat
  useEffect(() => {
    const t = setInterval(() => {
      if (!document.hidden) reload();
    }, 10000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showtimeId]);

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (loading && !data) return <Skeleton className="h-96" />;
  if (!data) {
    return (
      <Empty title="Jadwal tidak ditemukan">
        <Link to="/" className="font-semibold text-accent-ink underline">
          Kembali ke beranda
        </Link>
      </Empty>
    );
  }

  const { showtime, taken: soldSeats, sold, extra } = data;
  const kelasCinema = classCinema(venue, showtime.cinemas); // nama kelas kursi mengikuti bioskop pilihan
  const layout = kelasBioskop(kelasCinema, showtime.studio);
  const taken = kursiTerkunci(layout, soldSeats); // terjual + sisa paket yang kursinya sudah ada yang terjual
  const pct = dealPercent(showtime.movie_id, showtime.starts_at); // diskon film untuk hari tayang ini
  const total = selected.reduce(
    (sum, c) => sum + seatPrice(c, showtime, pct),
    0,
  );

  function toggle(code) {
    const bundle = layout.bundleOf(code);
    const group = bundle ? bundle.seats : [code]; // kursi paket dipilih dan dilepas bersama-sama
    if (selected.includes(code)) {
      setSelected(selected.filter((c) => !group.includes(c)));
      setNotice("");
      return;
    }
    if (selected.length + group.length > limit) {
      setNotice(
        bundle
          ? `${bundle.name} satu paket ${group.length} kursi, melebihi batas ${limit} kursi per pesanan.`
          : swap
            ? `Pesananmu ${limit} kursi. Lepas satu kursi dulu untuk menggantinya.`
            : `Maksimal ${MAX_SEATS} kursi per pesanan.`,
      );
      return;
    }
    setSelected(sortSeats([...selected, ...group]));
    setNotice(
      bundle
        ? `${bundle.name}: kursi ${group.join(", ")} dijual satu paket.`
        : extra.wheelchair.includes(code)
          ? `Kursi ${code} adalah tempat untuk pengguna kursi roda. Pilih kursi lain kalau kamu tidak membutuhkannya.`
          : "",
    );
  }

  function pickBest() {
    const n = Number(qty);
    if (!Number.isInteger(n) || n < 1) {
      setNotice(`Isi jumlah tiket dengan angka 1-${MAX_SEATS}.`);
      return;
    }
    if (n > limit) {
      setNotice(`Maksimal ${limit} kursi per pesanan.`);
      return;
    }
    const result = findBestSeats(n, new Set([...taken, ...kursiPaket(layout), ...extra.wheelchair])); // kursi paket tidak ikut dipilihkan otomatis
    if (!result) {
      setNotice(
        `Tidak ada ${n} kursi berdampingan yang tersedia. Coba jumlah yang lebih kecil.`,
      );
      return;
    }
    setSelected(result);
    setNotice("");
  }

  // Pilih kursi dengan mengetik nomornya ("E5, E6" atau "e5 e6"). Hasilnya menggantikan pilihan sebelumnya.
  function pickTyped(e) {
    e.preventDefault();
    const codes = [
      ...new Set(
        typed
          .toUpperCase()
          .split(/[\s,;]+/)
          .filter(Boolean),
      ),
    ];
    if (codes.length === 0) {
      setNotice("Ketik nomor kursi dulu, misalnya E5, E6.");
      return;
    }
    const bad = codes.filter((c) => !VALID_SEAT.test(c));
    if (bad.length > 0) {
      setNotice(
        `Kursi ${bad.join(", ")} tidak ada. Pakai huruf baris A-${ROWS[ROWS.length - 1]} dan nomor 1-${COLS}, misalnya E5.`,
      );
      return;
    }
    const gone = codes.filter((c) => taken.has(c));
    if (gone.length > 0) {
      setNotice(`Kursi ${sortSeats(gone).join(", ")} tidak tersedia.`);
      return;
    }
    const all = lengkapiPaket(layout, codes); // kursi paket ikut dipilih lengkap
    if (all.length > limit) {
      setNotice(`Maksimal ${limit} kursi per pesanan.`);
      return;
    }
    if (all.length > codes.length) {
      const extra = all.filter((c) => !codes.includes(c));
      setNotice(`Kursi ${extra.join(", ")} ikut dipilih karena satu paket.`);
      setSelected(all);
      setTyped("");
      return;
    }
    setSelected(sortSeats(codes));
    setTyped("");
    setNotice("");
  }

  async function applySwap() {
    if (selected.length !== swapCount) {
      setNotice(`Pilih tepat ${swapCount} kursi, sama dengan pesanan lamamu.`);
      return;
    }
    setSwapping(true);
    const { error: err } = await supabase.rpc("reschedule_booking", { p_code: swap, p_showtime: Number(showtimeId), p_seats: selected });
    setSwapping(false);
    if (err) {
      setNotice(rpcText(err));
      reload();
      return;
    }
    navigate(`/tiket/${swap}`, { replace: true, state: { swapped: true } });
  }

  const cols = Array.from({ length: COLS }, (_, i) => i + 1);

  const place = venue ? venue.name : showtime.cinemas ? cinemaLabel(showtime) : "";
  const when = `${fmtDate(showtime.starts_at)}, ${fmtTime(showtime.starts_at)}, ${studioLabel(kelasCinema, showtime.studio)}${formatOf(showtime) ? `, ${formatOf(showtime)}` : ""}`;

  return (
    <section>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 sm:mb-6">
        <h1 className={pageTitleCls}>{swap ? "Pilih kursi baru" : "Pilih kursi"}</h1>
        {!swap && <FlowSteps at={0} />}
      </div>

      {/* HP: film dan jadwalnya di atas denah. Layar lebar: ada di kartu kanan. */}
      <div className="mb-4 overflow-hidden nb-card lg:hidden [&>div]:border-b-0">
        <OrderHead movie={showtime.movies} place={place} when={when} />
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-6">
        <div className="min-w-0 nb-card">
          <div className="grid gap-3 border-b-2 border-line p-4 sm:grid-cols-2 sm:gap-5 sm:p-5">
            <div>
              <label htmlFor="jumlah-tiket" className="mb-1.5 block text-sm font-bold">Jumlah tiket</label>
              <div className="flex gap-2">
                <input
                  id="jumlah-tiket"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_SEATS}
                  step={1}
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className={`${fieldCls} !w-16 shrink-0 text-center font-bold`}
                />
                <button type="button" onClick={pickBest} className={`${btnGhost} min-w-0 flex-1 px-3`}>
                  Pilihkan kursi terbaik
                </button>
              </div>
            </div>
            <form onSubmit={pickTyped} aria-label="Ketik nomor kursi">
              <label htmlFor="ketik-kursi" className="mb-1.5 block text-sm font-bold">Atau ketik nomor kursi</label>
              <div className="flex gap-2">
                <input
                  id="ketik-kursi"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  placeholder="Contoh: E5, E6"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={40}
                  className={`${fieldCls} min-w-0 flex-1`}
                />
                <button type="submit" className={`${btnGhost} shrink-0 px-4`}>
                  Pilih kursi
                </button>
              </div>
            </form>
          </div>

          {notice && (
            <p
              role="alert"
              className="mx-4 mt-4 rounded-xl border-2 border-warn-line bg-warn-bg p-3 text-sm font-medium text-warn sm:mx-5"
            >
              {notice}
            </p>
          )}

          <div
            className="px-2 py-6 sm:p-6"
            role="group"
            aria-label="Denah kursi"
          >
            <div
              aria-hidden="true"
              className="mx-auto mb-1 h-1.5 w-3/4 rounded-full bg-gradient-to-r from-transparent via-accent to-transparent shadow-[0_8px_30px_rgba(255,107,134,0.5)]"
            />
            <p className="mb-6 mt-3 text-center text-sm font-bold text-muted">
              Layar
            </p>

            <div className="-mx-2 overflow-x-auto min-[380px]:mx-0">
              <div className="mx-auto w-fit space-y-1.5">
                {ROWS_FROM_SCREEN.map((row) => (
                  <div key={row} className="flex items-center gap-0.5 sm:gap-1">
                    <span
                      className="w-4 text-xs font-bold text-muted"
                      aria-hidden="true"
                    >
                      {row}
                    </span>
                    {cols.map((col) => {
                      const code = seatCode(row, col);
                      const status = taken.has(code)
                        ? "taken"
                        : selected.includes(code)
                          ? "selected"
                          : "free";
                      return (
                        <Fragment key={code}>
                          <Seat
                            code={code}
                            status={status}
                            onToggle={toggle}
                            cinema={kelasCinema}
                            studio={showtime.studio}
                            layout={layout}
                            wheelchair={extra.wheelchair.includes(code)}
                            why={extra.closed.includes(code) ? "ditutup" : extra.held.includes(code) && !sold.has(code) ? "sedang dibayar orang lain" : ""}
                          />
                          {AISLE_AFTER.includes(col) && (
                            <span
                              className="w-2 min-[400px]:w-3 sm:w-5"
                              aria-hidden="true"
                            />
                          )}
                        </Fragment>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
            <Legend layout={layout} extra={extra} />
            <p className="tnum mt-2 text-center text-xs text-faint">
              {namaTingkat(layout).reguler}{" "}
              {pct > 0 && <s>{rupiah(showtime.price_regular)}</s>}{" "}
              {rupiah(dealPrice(showtime.price_regular, pct))} ·{" "}
              {namaTingkat(layout).premium}
              {layout.reguler.name === layout.premium.name ? "" : ` (baris ${PREMIUM_ROWS[0]}-${PREMIUM_ROWS[PREMIUM_ROWS.length - 1]})`}{" "}
              {pct > 0 && <s>{rupiah(showtime.price_premium)}</s>}{" "}
              {rupiah(dealPrice(showtime.price_premium, pct))}
            </p>
          </div>

        </div>
        <div className="sticky bottom-0 z-10 -mx-4 mt-6 border-t-2 border-edge bg-page/95 p-4 backdrop-blur-md lg:top-24 lg:mx-0 lg:mt-0 lg:self-start lg:overflow-hidden lg:rounded-2xl lg:border-2 lg:bg-panel lg:p-0 lg:shadow-nb">
          <div className="hidden lg:block">
            <OrderHead movie={showtime.movies} place={place} note={venue && SITE.showBranches ? `Jadwal dan harga cabang ${cinemaLabel(showtime)}` : null} when={when} />
          </div>
          <div className="lg:p-4">
            {pct > 0 && <p className="mb-2 text-sm font-bold text-ok">Diskon film {pct}% sudah dipotong dari harga.</p>}
            {selected.length > 0 && !swap && (
              <ul className="tnum mb-3 hidden divide-y divide-line border-b-2 border-line text-sm lg:block">
                {sortSeats(selected).map((c) => (
                  <li key={c} className="flex justify-between gap-3 py-2">
                    <span>Kursi {c} <span className="text-muted">{kelasKursi(kelasCinema, c, showtime.studio).name}</span></span>
                    <span>{rupiah(seatPrice(c, showtime, pct))}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex items-center justify-between gap-4 lg:flex-col lg:items-stretch">
              <div className="min-w-0 text-sm">
                <p className="text-muted">
                  {selected.length === 0 ? "Belum ada kursi dipilih" : `${selected.length} kursi: ${sortSeats(selected).join(", ")}`}
                </p>
                {swap ? (
                  <p className="font-bold">Ganti jadwal {swap}: {selected.length} dari {swapCount} kursi</p>
                ) : (
                  <p className="tnum font-display text-2xl font-extrabold leading-tight">{rupiah(total)}</p>
                )}
              </div>
              {swap ? (
                <button type="button" disabled={swapping || selected.length === 0} onClick={applySwap} className={`${btnPrimary} lg:w-full`}>
                  {swapping ? "Menyimpan…" : "Pakai jadwal ini"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={selected.length === 0}
                  onClick={() => navigate(`/checkout/${showtimeId}?seats=${sortSeats(selected).join(",")}${venue ? `&bioskop=${venue.key}` : ""}`)}
                  className={`${btnPrimary} lg:w-full`}
                >
                  Lanjut
                </button>
              )}
            </div>
            <LoginNote />
          </div>
        </div>
      </div>
    </section>
  );
}
