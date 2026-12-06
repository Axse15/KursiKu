import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { rupiah, ROWS, COLS, AISLE_AFTER } from "../lib/config";
import { call, fmtDateTime } from "../lib/admin";
import { useAsync } from "../lib/useAsync";
import { useAuth } from "../lib/auth";
import { supabase, unwrap } from "../lib/supabase";
import { makeCode } from "../lib/booking";
import { isPremium, seatCode, seatPrice, sortSeats } from "../lib/seats";
import { Badge, Empty, ErrorBox, Field, Flash, Page, Skeleton, btnPrimary, cardFlat, inputCls } from "./kit";

// Penjualan di loket: kasir menjual kursi lewat panel admin ini. Kursinya disimpan di tabel pesanan YANG SAMA
// dengan pesanan online, jadi satu kursi hanya bisa terjual sekali di mana pun dibeli: aturan UNIQUE
// (jadwal + kursi) di database menolak penjualan kedua, entah dari loket atau dari web.
const PREFIX = "Loket: ";
const isLoket = (name) => String(name || "").startsWith(PREFIX);

// kolom dipecah per seksi, dipisah lorong, sama seperti denah di halaman pembeli
const SECTIONS = (() => {
  const bounds = [0, ...AISLE_AFTER, COLS];
  return bounds.slice(0, -1).map((start, i) => Array.from({ length: bounds[i + 1] - start }, (_, k) => start + k + 1));
})();

function SeatBtn({ code, state, onToggle }) {
  const premium = isPremium(code);
  const shape = premium ? "rounded-t-xl rounded-b-sm" : "rounded-md";
  const styles = {
    free: "border-field bg-panel text-ink-2 hover:bg-raised",
    selected: "border-edge bg-accent font-bold text-on-accent",
    online: "cursor-not-allowed border-line bg-raised text-faint",
    loket: "cursor-not-allowed border-line-strong bg-tile-yellow text-ink",
  };
  const text = { free: "tersedia", selected: "dipilih", online: "sudah terjual online", loket: "sudah terjual di loket" }[state];
  return (
    <button
      type="button"
      aria-label={`Kursi ${code}, ${premium ? "Premium" : "Reguler"}, ${text}`}
      aria-pressed={state === "selected"}
      disabled={state === "online" || state === "loket"}
      onClick={() => onToggle(code)}
      className={`flex h-7 w-7 items-center justify-center border-2 text-[10px] font-medium sm:h-9 sm:w-9 sm:text-xs ${shape} ${styles[state]}`}
    >
      {state === "online" ? "✕" : state === "loket" ? "L" : state === "selected" ? "✓" : code.slice(1)}
    </button>
  );
}

export default function Loket() {
  const { user } = useAuth();
  const [showtimeId, setShowtimeId] = useState("");
  const [selected, setSelected] = useState([]);
  const [buyer, setBuyer] = useState("");
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState(null);
  const [sold, setSold] = useState(null); // { code, seats, total }

  // jadwal 3 hari ke depan; cukup untuk kasir
  const list = useAsync(() => call("admin_showtimes", { p_movie: null, p_cinema: null, p_days: 3 }), []);
  const upcoming = useMemo(
    () => (list.data || []).filter((s) => new Date(s.starts_at).getTime() > Date.now() - 30 * 60 * 1000),
    [list.data],
  );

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
  const chosen = selected.filter((c) => !taken.has(c));
  const total = showtime ? chosen.reduce((sum, c) => sum + seatPrice(c, showtime, 0), 0) : 0;

  const toggle = (code) => setSelected((s) => (s.includes(code) ? s.filter((x) => x !== code) : [...s, code]));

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
    setSold({ code, seats: sortSeats(chosen), total });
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

  return (
    <Page
      id="loket-admin"
      title="Jual di loket"
      sub="Untuk pembeli yang datang langsung. Kursi disimpan di database yang sama dengan pesanan online, jadi satu kursi tidak mungkin terjual dua kali."
    >
      <Flash flash={flash} onClose={() => setFlash(null)} />
      {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && !list.data && <Skeleton className="h-24" />}
      {list.data && upcoming.length === 0 && (
        <Empty title="Tidak ada jadwal dalam 3 hari ke depan">Tambahkan jadwal di menu Jadwal.</Empty>
      )}
      {list.data && upcoming.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Jadwal tayang" className="sm:col-span-2">
            <select value={showtimeId} onChange={(e) => setShowtimeId(e.target.value)} className={inputCls}>
              <option value="">Pilih jadwal…</option>
              {upcoming.map((s) => (
                <option key={s.id} value={s.id}>
                  {fmtDateTime(s.starts_at)} · {s.movie_title} · {s.cinema_name} · {s.studio}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}

      {showtimeId && seatState.error && <ErrorBox message={seatState.error} onRetry={load} />}
      {showtimeId && seatState.loading && <Skeleton className="mt-4 h-72" />}

      {showtime && (
        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_20rem]">
          <section aria-label="Denah kursi" className={`${cardFlat} p-4`}>
            <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
              <Badge>{counts.free} kosong</Badge>
              <Badge tone="ok">{counts.online} online</Badge>
              <Badge tone="warn">{counts.loket} loket</Badge>
              <span className="text-muted">Denah diperbarui otomatis tiap 8 detik.</span>
            </div>
            <div className="mb-3 rounded-lg border-2 border-line-strong bg-raised py-1 text-center text-xs font-bold text-muted">LAYAR</div>
            <div className="overflow-x-auto">
              <div className="mx-auto w-fit space-y-1.5">
                {ROWS.map((row) => (
                  <div key={row} className="flex items-center gap-3">
                    <span className="w-4 text-center text-xs font-bold text-muted">{row}</span>
                    {SECTIONS.map((cols, i) => (
                      <div key={i} className="flex gap-1.5">
                        {cols.map((c) => {
                          const code = seatCode(row, c);
                          const st = taken.get(code) || (selected.includes(code) ? "selected" : "free");
                          return <SeatBtn key={code} code={code} state={st} onToggle={toggle} />;
                        })}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
            <ul className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted">
              <li>✕ terjual online</li>
              <li>L terjual di loket</li>
              <li>Baris F-H = Premium</li>
            </ul>
          </section>

          <aside className={`${cardFlat} h-fit space-y-4 p-4`}>
            <div>
              <p className="text-sm font-bold">{fmtDateTime(showtime.starts_at)}</p>
              <p className="text-xs text-muted">
                Reguler {rupiah(showtime.price_regular)} · Premium {rupiah(showtime.price_premium)}
              </p>
            </div>
            <Field label="Nama pembeli (opsional)" hint="Tercatat sebagai &quot;Loket: nama&quot;.">
              <input value={buyer} onChange={(e) => setBuyer(e.target.value)} maxLength={22} className={inputCls} />
            </Field>
            <p className="text-sm">
              {chosen.length === 0 ? "Pilih kursi di denah." : `Kursi: ${sortSeats(chosen).join(", ")}`}
            </p>
            <p className="font-display text-2xl font-extrabold">{rupiah(total)}</p>
            <button type="button" onClick={sell} disabled={busy || chosen.length === 0} className={`${btnPrimary} w-full`}>
              {busy ? "Menyimpan…" : "Jual tiket loket"}
            </button>
            <p className="text-xs text-muted">Pembayaran di loket dicatat manual. Tidak ada diskon film, promo, atau poin.</p>
            {sold && (
              <div role="status" className="rounded-xl border-2 border-edge bg-tile-green p-3 text-sm">
                <p className="font-bold">Terjual: {sold.seats.join(", ")}</p>
                <p>Kode pesanan <b>{sold.code}</b> · {rupiah(sold.total)}</p>
                <Link to={`/tiket/${sold.code}`} className="font-bold underline">Buka tiket (QR)</Link>
              </div>
            )}
          </aside>
        </div>
      )}
    </Page>
  );
}
