import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { rupiah, ROWS, ROWS_FROM_SCREEN, COLS, AISLE_AFTER, PREMIUM_ROWS } from "../lib/config";
import { adminError, call } from "../lib/admin";
import { useAsync } from "../lib/useAsync";
import { useAuth } from "../lib/auth";
import { supabase, unwrap } from "../lib/supabase";
import { SITE } from "../lib/site";
import { SHARE_REAL, hash100, realKey, saveRealCinema } from "../lib/nearby";
import { isPremium, seatCode, seatPrice, sortSeats } from "../lib/seats";
import { kelasBioskop, kelasKursi, kursiTerkunci, lengkapiPaket, namaTingkat } from "../lib/kursi";
import { seatState as fetchSeatState } from "../lib/extra";
import { Empty, ErrorBox, Field, Flash, Page, SearchBox, Skeleton, btnGhost, btnPrimary, cardFlat, inputCls } from "./kit";
import VenuePicker, { useVenue } from "./VenuePicker";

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
    off: "cursor-not-allowed border-line bg-raised text-faint",
    loket: "cursor-not-allowed border-edge bg-tile-yellow font-bold text-ink",
  };
  const text = { free: "tersedia", selected: "dipilih", online: "sudah terjual online", off: "sedang dibayar online atau ditutup", loket: "sudah terjual di loket" }[state];
  return (
    <button
      type="button"
      aria-label={`Kursi ${code}, ${kelasKursi(cinema, code, studio).name}${bundle ? ` (paket ${bundle.seats.length} kursi)` : ""}, ${text}`}
      aria-pressed={state === "selected"}
      disabled={state === "online" || state === "loket" || state === "off"}
      onClick={() => onToggle(code)}
      className={`flex h-8 w-8 items-center justify-center border-2 text-[11px] font-semibold transition-colors sm:h-10 sm:w-10 sm:text-xs ${shape} ${styles[state]}`}
    >
      {state === "off" ? "–" : state === "online" ? "✕" : state === "loket" ? "L" : state === "selected" ? "✓" : code.slice(1)}
    </button>
  );
}

const PAY = [["tunai", "Tunai"], ["qris", "QRIS"], ["debit", "Kartu debit"], ["transfer", "Transfer"], ["ewallet", "E-wallet"]];
const PAY_NAME = Object.fromEntries(PAY);

// Uang masuk di loket pada satu hari, per cara bayar. Pesanan yang dibatalkan otomatis tidak terhitung.
function Recap({ tick }) {
  const [date, setDate] = useState(() => dayKey(new Date()));
  const { data, error } = useAsync(() => call("admin_loket_recap", { p_day: date }), [date, tick]);
  if (error) return null;
  const sum = (k) => (data || []).reduce((n, r) => n + Number(r[k]), 0);
  return (
    <section aria-labelledby="rekap-judul" className={`${cardFlat} p-4 sm:p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="rekap-judul" className="font-display text-lg font-extrabold">Rekap kasir</h2>
        <input type="date" aria-label="Tanggal rekap" value={date} max={dayKey(new Date())} onChange={(e) => e.target.value && setDate(e.target.value)} className={`${inputCls} max-w-44`} />
      </div>
      {data?.length === 0 && <p className="mt-2 text-sm text-muted">Belum ada penjualan loket pada tanggal ini.</p>}
      {data?.length > 0 && (
        <dl className="mt-3 space-y-1.5 text-sm">
          {data.map((r) => (
            <div key={r.method} className="flex justify-between gap-3">
              <dt>{PAY_NAME[r.method] || "Belum dicatat"} <span className="text-muted">({r.seats} tiket)</span></dt>
              <dd className="tnum font-bold">{rupiah(Number(r.total))}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-3 border-t-2 border-line-strong pt-2 text-base font-extrabold">
            <dt>Total ({sum("seats")} tiket)</dt>
            <dd className="tnum">{rupiah(sum("total"))}</dd>
          </div>
        </dl>
      )}
    </section>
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
      <li className="flex items-center gap-1.5"><span className={`${dot} border-line bg-raised text-faint`}>–</span>Sedang dibayar online atau ditutup</li>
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
  const [pay, setPay] = useState("tunai");
  const [recapTick, setRecapTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState(null);
  const [sold, setSold] = useState(null); // { code, seats, total }

  // Cabang KursiKu disembunyikan (SITE.showBranches = false): kasir memilih kota lalu bioskop sungguhan (XXI, CGV, ...),
  // sama seperti pembeli di web. Jadwal dan harganya tetap diambil dari cabang KursiKu terdekat, dan film yang tampil
  // mengikuti aturan yang sama dengan halaman bioskop di web (hash100 + SHARE_REAL).
  const byReal = !SITE.showBranches;
  const venue = useVenue(byReal);
  const { pick: realPick, base } = venue;

  // jadwal 3 hari ke depan; cukup untuk kasir
  const list = useAsync(async () => {
    if (!byReal) return call("admin_showtimes", { p_movie: null, p_cinema: null, p_days: 3 });
    if (!base) return [];
    const from = new Date().toISOString(); // sama dengan halaman bioskop di web: jadwal yang sudah mulai tidak ikut
    const to = new Date(Date.now() + 3 * 864e5).toISOString();
    const rows = unwrap(
      await supabase.from("showtimes").select("id, starts_at, studio, movie_id, movies(title)").eq("cinema_id", base.id).gte("starts_at", from).lt("starts_at", to).order("starts_at").limit(1000),
    );
    const key = realKey(realPick.id);
    const all = rows.filter((r) => r.movies).map((r) => ({ id: r.id, starts_at: r.starts_at, studio: r.studio, movie_id: r.movie_id, movie_title: r.movies.title, cinema_name: realPick.name, cinema_brand: realPick.brand || null }));
    const part = all.filter((r) => hash100(`${key}:${r.movie_id}`) < SHARE_REAL);
    return part.length ? part : all;
  }, [byReal, base?.id, realPick?.id]);
  const upcoming = useMemo(
    () =>
      (list.data || [])
        .filter((s) => new Date(s.starts_at).getTime() > Date.now() - (byReal ? 0 : 30 * 60 * 1000))
        .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at)),
    [list.data, byReal],
  );
  const cinemas = useMemo(() => (byReal ? [] : [...new Set(upcoming.map((s) => s.cinema_name))].sort()), [upcoming, byReal]);
  const days = useMemo(() => [...new Set(upcoming.map((s) => dayKey(s.starts_at)))], [upcoming]);
  const activeDay = days.includes(day) ? day : days[0] || "";
  const activeCinema = byReal ? realPick?.name || "" : cinemas.includes(cinema) ? cinema : cinemas[0] || "";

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
      const r = await supabase.rpc("loket_seats", { p_showtime: Number(showtimeId) }); // { E5: "online" | "loket" }
      const rows = r.error
        ? unwrap(await supabase.from("bookings").select("seat_code, customer_name").eq("showtime_id", showtimeId)).map((x) => [x.seat_code, isLoket(x.customer_name) ? "loket" : "online"])
        : Object.entries(r.data);
      const extra = await fetchSeatState(showtimeId, realPick ? realKey(realPick.id) : null, showtime?.studio); // ditahan pembeli online yang sedang membayar, atau ditutup
      setSeatState({ loading: false, error: "", showtime, taken: new Map([...[...extra.held, ...extra.closed].map((c) => [c, "off"]), ...rows]) });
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
  const cinemaObj = picked ? (picked.cinema_brand !== undefined ? { name: picked.cinema_name, brand: picked.cinema_brand, real: true } : { name: picked.cinema_name }) : { name: undefined };
  const layout = kelasBioskop(cinemaObj, picked?.studio);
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
    // Satu transaksi di database: kalau satu kursi sudah terjual, SEMUA ditolak. Pesanan loket tidak dimiliki akun mana pun.
    const { data: code, error } = await supabase.rpc("loket_sell", {
      p_showtime: Number(showtimeId),
      p_seats: chosen,
      p_name: buyer.trim(),
      p_method: pay,
      p_venue: picked?.cinema_name || null,
      p_brand: picked?.cinema_brand || null,
    });
    setBusy(false);
    if (error) {
      if (error.code === "23505" || /seat_held|seat_closed/.test(error.message || "")) {
        setFlash({ kind: "err", text: "Ada kursi yang baru saja terjual, sedang dibayar pembeli online, atau ditutup. Tidak ada yang tersimpan. Denah diperbarui, pilih kursi lain." });
        setSelected([]);
        load();
      } else if (error.code === "42501") {
        setFlash({ kind: "err", text: "Database menolak penjualan dari akun ini (izin). Tidak ada yang tersimpan." });
      } else {
        setFlash({ kind: "err", text: "Gagal menyimpan penjualan: " + adminError(error) });
      }
      return;
    }
    setRecapTick((n) => n + 1);
    setSold({ code, seats: chosen, total });
    setSelected([]);
    setBuyer("");
    load();
  }

  const counts = useMemo(() => {
    let online = 0;
    let loket = 0;
    for (const v of taken.values()) {
      if (v === "loket") loket++;
      else if (v === "online") online++;
    }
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
      sub="Untuk pembeli yang datang langsung. Kursinya sama dengan yang dijual online, jadi tidak bisa terjual dua kali."
    >
      <Flash flash={flash} onClose={() => setFlash(null)} />
      {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && !list.data && <Skeleton className="h-40" />}
      {list.data && upcoming.length === 0 && (!byReal || realPick) && (
        <Empty title="Tidak ada jadwal dalam 3 hari ke depan">Tambahkan jadwal di menu Jadwal.</Empty>
      )}

      {/* LANGKAH 1: pilih bioskop, hari, lalu jam tayang */}
      {list.data && (upcoming.length > 0 || byReal) && !showtime && (
        <section aria-label="Pilih jadwal" className="grid gap-5 xl:grid-cols-[22rem_minmax(0,1fr)] xl:items-start">
          <div className={`${cardFlat} p-4 sm:p-5`}>
            <h2 className="mb-3 text-lg font-extrabold tracking-tight">Pilih bioskop</h2>
            {byReal ? (
              <VenuePicker venue={venue} id="loket" onPick={(b) => { saveRealCinema(b); venue.setPick(b); setShowAll(false); }} />
            ) : (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Bioskop">
                {cinemas.map((c) => (
                  <Pill key={c} active={c === activeCinema} onClick={() => { setCinema(c); setShowAll(false); }}>
                    {c}
                  </Pill>
                ))}
              </div>
            )}
          </div>
          <div className="min-w-0 space-y-5">
          {byReal && !realPick && <Empty title="Belum ada bioskop dipilih" icon="pin">Pilih bioskop dulu, lalu jam tayangnya muncul di sini.</Empty>}
          {(!byReal || realPick) && (<div className={`${cardFlat} space-y-4 p-4 sm:p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold tracking-tight">{realPick?.name || "Jadwal"}</h2>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Hari tayang">
              {days.map((d) => (
                <Pill key={d} active={d === activeDay} onClick={() => { setDay(d); setShowAll(false); }}>
                  {dayLabel(d)}
                </Pill>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-3"><SearchBox id="loket-film" label="Cari film" value={query} onChange={(v) => { setQuery(v); setShowAll(false); }} placeholder="Cari judul film" /></div>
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
          </div>)}
          <Recap tick={recapTick} />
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
                <p className="mb-5 text-center text-xs font-bold text-muted">Layar</p>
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
                              return <SeatBtn key={code} code={code} state={st} onToggle={toggle} cinema={cinemaObj} studio={picked?.studio} layout={layout} />;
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
                <Field label="Dibayar dengan">
                  <select value={pay} onChange={(e) => setPay(e.target.value)} className={inputCls}>
                    {PAY.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </Field>
                <div className="flex items-end justify-between border-t-2 border-dashed border-line-strong pt-3">
                  <span className="text-sm font-bold text-ink-2">Total</span>
                  <span className="tnum font-display text-2xl font-extrabold">{rupiah(total)}</span>
                </div>
                <button type="button" onClick={sell} disabled={busy || chosen.length === 0} className={`${btnPrimary} w-full`}>
                  {busy ? "Menyimpan…" : `Jual ${chosen.length || ""} tiket`.replace("  ", " ")}
                </button>
                <p className="text-xs text-muted">Terima uangnya dulu, baru tekan Jual. Tidak ada diskon film, promo, atau poin.</p>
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
      {(showtimeId || !(list.data && (upcoming.length > 0 || byReal))) && <div className="mt-5"><Recap tick={recapTick} /></div>}
    </Page>
  );
}
