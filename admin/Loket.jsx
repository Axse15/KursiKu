import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { rupiah, ROWS, ROWS_FROM_SCREEN, COLS, AISLE_AFTER, PREMIUM_ROWS } from "../lib/config";
import { call } from "../lib/admin";
import { useAsync } from "../lib/useAsync";
import { useAuth } from "../lib/auth";
import { supabase, unwrap } from "../lib/supabase";
import { makeCode } from "../lib/booking";
import { isPremium, seatCode, seatPrice, sortSeats } from "../lib/seats";
import { kelasBioskop, kelasKursi, kursiTerkunci, lengkapiPaket, namaTingkat } from "../lib/kursi";
import { Empty, ErrorBox, Field, Flash, Page, Skeleton, btnGhost, btnPrimary, cardFlat, inputCls } from "./kit";

// Penjualan di loket: kasir menjual kursi lewat panel admin ini. Kursinya disimpan di tabel pesanan YANG SAMA
// dengan pesanan online, jadi satu kursi hanya bisa terjual sekali di mana pun dibeli: aturan UNIQUE
// (jadwal + kursi) di database menolak penjualan kedua, entah dari loket atau dari web.
const PREFIX = "Loket: ";
const isLoket = (name) => String(name || "").startsWith(PREFIX);
const FIRST = 8; // film yang tampil sebelum "Tampilkan semua"

const TZ = "Asia/Jakarta";
const dayKey = (iso) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(iso));
const timeOf = (iso) =>
  new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: TZ }).format(new Date(iso)).replace(".", ":");
const dayLabel = (key) => {
  const today = dayKey(new Date());
  const tomorrow = dayKey(new Date(Date.now() + 864e5));
  const long = new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: TZ }).format(new Date(key + "T12:00:00+07:00"));
  return key === today ? `Hari ini · ${long}` : key === tomorrow ? `Besok · ${long}` : long;
};

// kolom dipecah per seksi, dipisah lorong, sama seperti denah di halaman pembeli
const SECTIONS = (() => {
  const bounds = [0, ...AISLE_AFTER, COLS];
  return bounds.slice(0, -1).map((start, i) => Array.from({ length: bounds[i + 1] - start }, (_, k) => start + k + 1));
})();

function SeatBtn({ code, state, onToggle, cinema, studio, layout }) {
  const premium = isPremium(code);
  const bundle = layout.bundleOf(code);
  // kursi satu paket (mis. Sweetbox) digambar menyambung
  const idx = bundle ? bundle.seats.indexOf(code) : -1;
  const join = !bundle
    ? ""
    : idx === 0
      ? " -mr-1.5 rounded-r-none border-r-0"
      : idx === bundle.seats.length - 1
        ? " rounded-l-none"
        : " -mr-1.5 rounded-none border-x-0";
  const shape = (premium ? "rounded-t-xl rounded-b-md" : "rounded-lg") + join;
  const styles = {
    free: "border-field bg-panel text-ink-2 hover:bg-raised",
    selected: "border-edge bg-accent font-bold text-on-accent",
    online: "cursor-not-allowed border-line bg-raised text-faint",
    loket: "cursor-not-allowed border-edge bg-tile-yellow font-bold text-ink",
  };
  const text = { free: "tersedia", selected: "dipilih", online: "sudah terjual online", loket: "sudah terjual di loket" }[state];
  return (
    <button
      type="button"
      aria-label={`Kursi ${code}, ${kelasKursi(cinema, code, studio).name}${bundle ? ` (paket ${bundle.seats.length} kursi)` : ""}, ${text}`}
      aria-pressed={state === "selected"}
      disabled={state === "online" || state === "loket"}
      onClick={() => onToggle(code)}
      className={`flex h-8 w-8 items-center justify-center border-2 text-[11px] font-semibold transition-colors sm:h-10 sm:w-10 sm:text-xs ${shape} ${styles[state]}`}
    >
      {state === "online" ? "✕" : state === "loket" ? "L" : state === "selected" ? "✓" : code.slice(1)}
    </button>
  );
}

function Pill({ active, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-10 rounded-xl border-2 border-line-strong px-3.5 text-sm font-bold ${active ? "border-edge bg-ink text-page" : "bg-panel text-ink hover:bg-raised"}`}
    >
      {children}
    </button>
  );
}

function Legend({ layout }) {
  const dot = "inline-flex h-5 w-5 items-center justify-center rounded-md border-2 text-[10px]";
  return (
    <ul className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-ink-2">
      <li className="flex items-center gap-1.5"><span className={`${dot} border-field bg-panel`}>1</span>Tersedia</li>
      <li className="flex items-center gap-1.5"><span className={`${dot} border-edge bg-accent text-on-accent`}>✓</span>Dipilih</li>
      <li className="flex items-center gap-1.5"><span className={`${dot} border-line bg-raised text-faint`}>✕</span>Terjual online</li>
      <li className="flex items-center gap-1.5"><span className={`${dot} border-edge bg-tile-yellow font-bold`}>L</span>Terjual di loket</li>
      <li className="flex items-center gap-1.5"><span className={`${dot} rounded-t-lg border-field bg-panel`}>1</span>{namaTingkat(layout).premium} (baris {PREMIUM_ROWS[0]}-{PREMIUM_ROWS[PREMIUM_ROWS.length - 1]}){layout.bundles.length > 0 && `; ${layout.bundles[0].name} = paket ${layout.bundles[0].seats.length} kursi`}</li>
    </ul>
  );
}

export default function Loket() {
  const { user } = useAuth();
  const [showtimeId, setShowtimeId] = useState("");
  const [cinema, setCinema] = useState("");
  const [day, setDay] = useState("");
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState([]);
  const [buyer, setBuyer] = useState("");
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState(null);
  const [sold, setSold] = useState(null); // { code, seats, total }

  // jadwal 3 hari ke depan; cukup untuk kasir
  const list = useAsync(() => call("admin_showtimes", { p_movie: null, p_cinema: null, p_days: 3 }), []);
  const upcoming = useMemo(
    () =>
      (list.data || [])
        .filter((s) => new Date(s.starts_at).getTime() > Date.now() - 30 * 60 * 1000)
        .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at)),
    [list.data],
  );
  const cinemas = useMemo(() => [...new Set(upcoming.map((s) => s.cinema_name))].sort(), [upcoming]);
  const days = useMemo(() => [...new Set(upcoming.map((s) => dayKey(s.starts_at)))], [upcoming]);
  const activeDay = days.includes(day) ? day : days[0] || "";
  const activeCinema = cinemas.includes(cinema) ? cinema : cinemas[0] || "";

  // film di bioskop dan hari terpilih, tiap film dengan daftar jam tayangnya
  const films = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map();
    for (const s of upcoming) {
      if (s.cinema_name !== activeCinema || dayKey(s.starts_at) !== activeDay) continue;
      if (q && !String(s.movie_title).toLowerCase().includes(q)) continue;
      if (!map.has(s.movie_title)) map.set(s.movie_title, []);
      map.get(s.movie_title).push(s);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [upcoming, activeCinema, activeDay, query]);
  const shownFilms = showAll ? films : films.slice(0, FIRST);

  const picked = upcoming.find((s) => String(s.id) === String(showtimeId)) || null;

  const [seatState, setSeatState] = useState({ loading: false, error: "", showtime: null, taken: new Map() });
  const load = useCallback(async () => {
    if (!showtimeId) return;
    try {
      const showtime = unwrap(await supabase.from("showtimes").select("*").eq("id", showtimeId).maybeSingle());
      const rows = unwrap(await supabase.from("bookings").select("seat_code, customer_name").eq("showtime_id", showtimeId));
      setSeatState({ loading: false, error: "", showtime, taken: new Map(rows.map((r) => [r.seat_code, isLoket(r.customer_name) ? "loket" : "online"])) });
    } catch (e) {
      setSeatState((s) => ({ ...s, loading: false, error: e.message }));
    }
  }, [showtimeId]);

  useEffect(() => {
    setSelected([]);
    setSold(null);
    if (!showtimeId) return undefined;
    setSeatState({ loading: true, error: "", showtime: null, taken: new Map() });
    load();
    // kursi bisa diambil pembeli online kapan saja: muat ulang tiap 8 detik supaya denah kasir tetap segar
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [showtimeId, load]);

  const { showtime, taken } = seatState;
  // kursi yang baru saja terjual (mis. online) otomatis dilepas dari pilihan kasir
  const layout = kelasBioskop({ name: picked?.cinema_name }, picked?.studio);
  const blocked = kursiTerkunci(layout, new Set(taken.keys())); // terjual + sisa paket yang kursinya sudah ada yang terjual
  const chosen = sortSeats(selected.filter((c) => !blocked.has(c)));
  const total = showtime ? chosen.reduce((sum, c) => sum + seatPrice(c, showtime, 0), 0) : 0;
  // kursi paket (Sweetbox, Private Box) dipilih dan dilepas bersama-sama
  const toggle = (code) =>
    setSelected((s) => {
      const group = layout.bundleOf(code)?.seats || [code];
      return s.includes(code) ? s.filter((x) => !group.includes(x)) : lengkapiPaket(layout, [...s, ...group]);
    });

  async function sell() {
    if (!user || !showtime || chosen.length === 0) return;
    setBusy(true);
    setFlash(null);
    const code = makeCode();
    const name = (buyer.trim() || "Pembeli").slice(0, 30 - PREFIX.length);
    const rows = chosen.map((seat_code) => ({
      booking_code: code,
      showtime_id: Number(showtimeId),
      seat_code,
      customer_name: PREFIX + name,
      user_id: user.id,
      promo_code: null,
      deal_percent: 0, // harga loket = harga normal; tidak ada diskon film atau promo
    }));
    // Satu insert = satu transaksi: kalau satu kursi sudah terjual, SEMUA ditolak.
    const { error } = await supabase.from("bookings").insert(rows);
    setBusy(false);
    if (error) {
      if (error.code === "23505") {
        setFlash({ kind: "err", text: "Ada kursi yang baru saja terjual (online atau di loket lain). Tidak ada yang tersimpan. Denah diperbarui, pilih kursi lain." });
        setSelected([]);
        load();
      } else if (error.code === "42501") {
        setFlash({ kind: "err", text: "Database menolak penjualan dari akun ini (izin). Tidak ada yang tersimpan." });
      } else {
        setFlash({ kind: "err", text: "Gagal menyimpan penjualan: " + error.message });
      }
      return;
    }
    setSold({ code, seats: chosen, total });
    setSelected([]);
    setBuyer("");
    load();
  }

  const counts = useMemo(() => {
    let online = 0;
    let loket = 0;
    for (const v of taken.values()) v === "loket" ? loket++ : online++;
    return { online, loket, free: ROWS.length * COLS - taken.size };
  }, [taken]);

  const stat = (n, label, tone) => (
    <div className={`rounded-xl border-2 border-line-strong px-3 py-2 text-center ${tone}`}>
      <p className="tnum font-display text-xl font-extrabold leading-none">{n}</p>
      <p className="mt-1 text-[11px] font-bold text-ink-2">{label}</p>
    </div>
  );

  return (
    <Page
      id="loket-admin"
      title="Jual di loket"
      sub="Untuk pembeli yang datang langsung. Kursi disimpan di database yang sama dengan pesanan online, jadi satu kursi tidak mungkin terjual dua kali."
    >
      <Flash flash={flash} onClose={() => setFlash(null)} />
      {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && !list.data && <Skeleton className="h-40" />}
      {list.data && upcoming.length === 0 && (
        <Empty title="Tidak ada jadwal dalam 3 hari ke depan">Tambahkan jadwal di menu Jadwal.</Empty>
      )}

      {/* LANGKAH 1: pilih bioskop, hari, lalu jam tayang */}
      {list.data && upcoming.length > 0 && !showtime && (
        <section aria-label="Pilih jadwal" className={`${cardFlat} space-y-4 p-4 sm:p-5`}>
          <div>
            <p className="mb-2 text-sm font-bold">1. Bioskop</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Bioskop">
              {cinemas.map((c) => (
                <Pill key={c} active={c === activeCinema} onClick={() => { setCinema(c); setShowAll(false); }}>
                  {c}
                </Pill>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-bold">2. Hari</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Hari tayang">
              {days.map((d) => (
                <Pill key={d} active={d === activeDay} onClick={() => { setDay(d); setShowAll(false); }}>
                  {dayLabel(d)}
                </Pill>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-bold">3. Film dan jam tayang</p>
            <Field label="Cari film" className="mb-3 max-w-sm">
              <input value={query} onChange={(e) => { setQuery(e.target.value); setShowAll(false); }} placeholder="Ketik judul film…" className={inputCls} />
            </Field>
            {films.length === 0 ? (
              <p className="rounded-xl border-2 border-dashed border-line-strong p-4 text-sm text-muted">
                Tidak ada jadwal untuk pilihan ini{query ? ` dengan kata "${query}"` : ""}.
              </p>
            ) : (
              <ul className="grid gap-3 md:grid-cols-2">
                {shownFilms.map(([title, items]) => (
                  <li key={title} className="rounded-xl border-2 border-line-strong bg-panel p-3">
                    <p className="font-display text-base font-extrabold leading-tight">{title}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {items.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setShowtimeId(String(s.id))}
                          aria-label={`${title}, pukul ${timeOf(s.starts_at)}, ${s.studio}`}
                          className="min-h-11 rounded-lg border-2 border-edge bg-tile-yellow px-3 text-left hover:brightness-95"
                        >
                          <span className="tnum block text-base font-extrabold leading-tight">{timeOf(s.starts_at)}</span>
                          <span className="block text-[11px] font-bold text-ink-2">{s.studio}</span>
                        </button>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {films.length > FIRST && (
              <button type="button" onClick={() => setShowAll((a) => !a)} aria-expanded={showAll} className={`${btnGhost} mt-3`}>
                {showAll ? `Tampilkan ${FIRST} film pertama saja` : `Tampilkan semua ${films.length} film`}
              </button>
            )}
          </div>
        </section>
      )}

      {/* LANGKAH 2: jadwal terpilih, denah, dan penjualan */}
      {showtimeId && (
        <section aria-label="Penjualan" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-edge bg-tile-yellow p-4">
            <div className="min-w-0">
              <p className="font-display text-xl font-extrabold leading-tight">{picked?.movie_title || "Jadwal terpilih"}</p>
              <p className="text-sm font-bold text-ink-2">
                {picked ? `${picked.cinema_name} · ${picked.studio} · ${dayLabel(dayKey(picked.starts_at))} · ${timeOf(picked.starts_at)} WIB` : ""}
              </p>
            </div>
            <button type="button" onClick={() => { setShowtimeId(""); setSeatState({ loading: false, error: "", showtime: null, taken: new Map() }); }} className={btnGhost}>
              Ganti jadwal
            </button>
          </div>

          {seatState.error && <ErrorBox message={seatState.error} onRetry={load} />}
          {seatState.loading && <Skeleton className="h-72" />}

          {showtime && (
            <div className="grid gap-5 lg:grid-cols-[1fr_21rem]">
              <div className={`${cardFlat} p-4 sm:p-6`}>
                <div className="mb-5 grid grid-cols-3 gap-2 sm:max-w-md">
                  {stat(counts.free, "Kosong", "bg-panel")}
                  {stat(counts.online, "Online", "bg-tile-green")}
                  {stat(counts.loket, "Loket", "bg-tile-yellow")}
                </div>
                <div aria-hidden="true" className="mx-auto mb-1 h-2 w-4/5 rounded-b-[50%] border-x-2 border-b-4 border-edge bg-raised" />
                <p className="mb-5 text-center text-[11px] font-bold tracking-widest text-muted">LAYAR</p>
                <div className="overflow-x-auto pb-2">
                  <div className="mx-auto w-fit space-y-2">
                    {ROWS_FROM_SCREEN.map((row) => (
                      <div key={row} className="flex items-center gap-3">
                        <span className={`w-5 text-center text-xs font-extrabold ${isPremium(row + "1") ? "text-accent-ink" : "text-muted"}`}>{row}</span>
                        {SECTIONS.map((cols, i) => (
                          <div key={i} className="flex gap-1.5">
                            {cols.map((c) => {
                              const code = seatCode(row, c);
                              const st = taken.get(code) || (blocked.has(code) ? "online" : selected.includes(code) ? "selected" : "free");
                              return <SeatBtn key={code} code={code} state={st} onToggle={toggle} cinema={{ name: picked?.cinema_name }} studio={picked?.studio} layout={layout} />;
                            })}
                          </div>
                        ))}
                        <span className={`w-5 text-center text-xs font-extrabold ${isPremium(row + "1") ? "text-accent-ink" : "text-muted"}`}>{row}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <Legend layout={layout} />
                <p className="mt-3 text-center text-xs text-muted">Denah diperbarui otomatis tiap 8 detik.</p>
              </div>

              <aside className={`${cardFlat} h-fit space-y-4 p-4 lg:sticky lg:top-4`} aria-label="Ringkasan penjualan">
                <div>
                  <p className="text-xs font-bold text-muted">Harga per kursi</p>
                  <p className="tnum text-sm">
                    {namaTingkat(layout).reguler} <b>{rupiah(showtime.price_regular)}</b> · {namaTingkat(layout).premium} <b>{rupiah(showtime.price_premium)}</b>
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-muted">Kursi dipilih</p>
                  {chosen.length === 0 ? (
                    <p className="mt-1 text-sm text-ink-2">Pilih kursi di denah.</p>
                  ) : (
                    <ul className="mt-1.5 flex flex-wrap gap-1.5">
                      {chosen.map((c) => (
                        <li key={c}>
                          <button
                            type="button"
                            onClick={() => toggle(c)}
                            aria-label={`Batalkan kursi ${c}`}
                            className="rounded-lg border-2 border-edge bg-accent px-2 py-1 text-xs font-extrabold text-on-accent"
                          >
                            {c} ×
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <Field label="Nama pembeli (opsional)" hint='Tercatat sebagai "Loket: nama".'>
                  <input value={buyer} onChange={(e) => setBuyer(e.target.value)} maxLength={22} className={inputCls} />
                </Field>
                <div className="flex items-end justify-between border-t-2 border-dashed border-line-strong pt-3">
                  <span className="text-sm font-bold text-ink-2">Total</span>
                  <span className="tnum font-display text-2xl font-extrabold">{rupiah(total)}</span>
                </div>
                <button type="button" onClick={sell} disabled={busy || chosen.length === 0} className={`${btnPrimary} w-full`}>
                  {busy ? "Menyimpan…" : `Jual ${chosen.length || ""} tiket`.replace("  ", " ")}
                </button>
                <p className="text-xs text-muted">Pembayaran di loket dicatat manual. Tidak ada diskon film, promo, atau poin.</p>
                {sold && (
                  <div role="status" className="rounded-xl border-2 border-edge bg-tile-green p-3 text-sm">
                    <p className="font-extrabold">Terjual: {sold.seats.join(", ")}</p>
                    <p>
                      Kode <b className="tnum">{sold.code}</b> · {rupiah(sold.total)}
                    </p>
                    <Link to={`/tiket/${sold.code}`} className="font-bold underline">
                      Buka tiket (QR)
                    </Link>
                  </div>
                )}
              </aside>
            </div>
          )}
        </section>
      )}
    </Page>
  );
}
