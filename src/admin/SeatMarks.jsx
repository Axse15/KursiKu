import { useState } from "react";
import { AISLE_AFTER, COLS, PREMIUM_ROWS, ROWS_FROM_SCREEN } from "../lib/config";
import { call } from "../lib/admin";
import { realKey } from "../lib/nearby";
import { useAsync } from "../lib/useAsync";
import { Segmented } from "./charts";
import { Card, Empty, ErrorBox, Flash, Page, Skeleton, btnSmall } from "./kit";
import VenuePicker, { useVenue } from "./VenuePicker";

const TOOLS = [["closed", "Tutup"], ["wheelchair", "Kursi roda"], ["clear", "Kembalikan"]];
const NAME = { undefined: "kursi biasa", closed: "ditutup", wheelchair: "tempat kursi roda" };

// Tanda kursi per bioskop sungguhan (kunci "real:..."), bukan per cabang jadwal. Studio diambil dari jadwal mendatang di sana.
export default function SeatMarks() {
  const venue = useVenue();
  const { pick, base, real } = venue;
  const [studio, setStudio] = useState("");
  const [tool, setTool] = useState("closed");
  const [busy, setBusy] = useState("");
  const [flash, setFlash] = useState(null);

  const key = pick ? `real:${realKey(pick.id)}` : "";
  const { data, loading, error, reload } = useAsync(async () => {
    if (!key || !base) return null;
    const [own, old] = await Promise.all([call("admin_seat_marks", { p_cinema: key }), call("admin_seat_marks", { p_cinema: String(base.id) })]);
    return { key, studios: old.studios, marks: own.marks, old: old.marks };
  }, [key, base?.id]);
  const ready = data?.key === key ? data : null;
  const st = ready?.studios.includes(studio) ? studio : ready?.studios[0] || "";
  const marks = Object.fromEntries((ready?.marks || []).filter((m) => m.studio === st).map((m) => [m.seat, m.kind]));
  const count = (k) => Object.values(marks).filter((x) => x === k).length;

  async function mark(code) {
    const kind = tool === "clear" ? null : tool;
    if ((marks[code] ?? null) === kind) return;
    setBusy(code);
    setFlash(null);
    try {
      await call("admin_mark_seat", { p_cinema: key, p_studio: st, p_seat: code, p_kind: kind });
      reload();
    } catch (e) {
      setFlash({ kind: "err", text: /cinema_not_found|Bioskop tidak/i.test(e.message + (e.raw || "")) ? "Tanda kursi per bioskop belum aktif. Jalankan supabase-v34-tahap4.sql di Supabase." : e.message });
    } finally {
      setBusy("");
    }
  }
  // tanda dari versi lama menempel pada cabang jadwal, jadi berlaku di semua bioskop yang memakai jadwal itu
  async function clearOld() {
    try {
      for (const m of ready.old) await call("admin_mark_seat", { p_cinema: String(base.id), p_studio: m.studio, p_seat: m.seat, p_kind: null });
      setFlash({ kind: "ok", text: "Tanda lama dihapus." });
      reload();
    } catch (e) {
      setFlash({ kind: "err", text: e.message });
    }
  }

  return (
    <Page id="kursi-admin" title="Kursi" sub="Tutup kursi rusak dan tandai tempat kursi roda di bioskop yang dilihat pembeli. Tiket yang sudah terjual tidak berubah.">
      <Flash flash={flash} onClose={() => setFlash(null)} />
      <div className="grid gap-5 xl:grid-cols-[22rem_minmax(0,1fr)] xl:items-start">
        <Card title="Pilih bioskop">
          <VenuePicker venue={venue} id="kursi" onPick={(b) => { venue.setPick(b); setStudio(""); }} />
        </Card>

        <div className="min-w-0">
          {error && <ErrorBox message={error} onRetry={reload} />}
          {!error && !ready && (loading || real.status === "loading") && <Skeleton className="h-[30rem]" />}
          {ready && !st && <Empty title="Belum ada studio" icon="seat">{pick.name} belum punya jadwal mendatang.</Empty>}
          {ready && st && (
            <Card title={pick.name} sub={`${count("closed")} kursi ditutup, ${count("wheelchair")} tempat kursi roda di ${st}`} aside={<Segmented label="Tanda yang dipasang" value={tool} onChange={setTool} options={TOOLS} />}>
              <div role="group" aria-label="Studio" className="no-bar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                {ready.studios.map((s) => (
                  <button key={s} type="button" aria-pressed={s === st} onClick={() => setStudio(s)} className={`min-h-10 shrink-0 rounded-xl border-2 px-3.5 text-sm font-bold ${s === st ? "border-edge bg-tile-yellow" : "border-line-strong bg-panel hover:bg-raised"}`}>{s}</button>
                ))}
              </div>

              <div aria-hidden="true" className="mx-auto mb-1.5 mt-7 h-1.5 w-2/3 rounded-full bg-line-strong" />
              <p className="mb-5 text-center text-xs font-bold text-muted">Layar</p>
              <div className="overflow-x-auto pb-1">
                <div className="mx-auto w-fit space-y-1 sm:space-y-1.5" role="group" aria-label={`Denah ${st}`}>
                  {ROWS_FROM_SCREEN.map((row) => (
                    <div key={row} className="flex items-center gap-0.5 sm:gap-1.5">
                      <span aria-hidden="true" className="w-4 text-xs font-bold text-muted sm:w-6">{row}</span>
                      {Array.from({ length: COLS }, (_, i) => i + 1).map((c) => {
                        const code = row + c;
                        const k = marks[code];
                        return (
                          <button
                            key={code}
                            type="button"
                            disabled={!!busy}
                            onClick={() => mark(code)}
                            aria-label={`Kursi ${code}, ${NAME[k]}`}
                            className={`grid size-6 place-items-center border-2 text-[11px] font-bold sm:size-10 sm:text-sm ${PREMIUM_ROWS.includes(row) ? "rounded-b rounded-t-lg sm:rounded-t-xl" : "rounded-md sm:rounded-lg"} ${AISLE_AFTER.includes(c) ? "mr-2 sm:mr-6" : ""} ${k === "closed" ? "border-danger-line bg-danger-bg text-danger" : k === "wheelchair" ? "border-edge bg-tile-blue text-ink" : "border-line-strong bg-panel text-ink-2 hover:border-edge hover:bg-raised"} ${busy === code ? "animate-pulse" : ""}`}
                          >
                            {k === "closed" ? "✕" : k === "wheelchair" ? "♿\uFE0E" : c}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
              <ul className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs text-ink-2">
                <li className="flex items-center gap-2"><span aria-hidden="true" className="size-4 rounded border-2 border-line-strong bg-panel" />Biasa</li>
                <li className="flex items-center gap-2"><span aria-hidden="true" className="grid size-4 place-items-center rounded border-2 border-danger-line bg-danger-bg text-[9px] font-bold text-danger">✕</span>Ditutup, tidak bisa dijual</li>
                <li className="flex items-center gap-2"><span aria-hidden="true" className="size-4 rounded border-2 border-edge bg-tile-blue" />Kursi roda, tetap bisa dipesan</li>
              </ul>
            </Card>
          )}
          {ready?.old.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-warn-line bg-warn-bg p-4 text-sm">
              <p>Ada {ready.old.length} tanda dari versi lama yang berlaku di semua bioskop dengan jadwal yang sama.</p>
              <button type="button" onClick={clearOld} className={btnSmall}>Hapus tanda lama</button>
            </div>
          )}
        </div>
      </div>
    </Page>
  );
}
