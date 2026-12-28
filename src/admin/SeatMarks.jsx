import { useState } from "react";
import { AISLE_AFTER, COLS, ROWS_FROM_SCREEN } from "../lib/config";
import { call } from "../lib/admin";
import { useAsync } from "../lib/useAsync";
import { Empty, ErrorBox, Field, Flash, Page, Skeleton, cardFlat, inputCls } from "./kit";

const NEXT = { undefined: "closed", closed: "wheelchair", wheelchair: null };
const NAME = { undefined: "kursi biasa", closed: "ditutup", wheelchair: "kursi roda" };

export default function SeatMarks() {
  const cinemas = useAsync(() => call("admin_cinemas"), []);
  const [cinema, setCinema] = useState("");
  const [studio, setStudio] = useState("");
  const [busy, setBusy] = useState("");
  const [flash, setFlash] = useState(null);
  const cid = cinema || String(cinemas.data?.[0]?.id ?? "");
  const { data, loading, error, reload } = useAsync(() => (cid ? call("admin_seat_marks", { p_cinema: cid }) : Promise.resolve(null)), [cid]);
  const st = data?.studios.includes(studio) ? studio : data?.studios[0] || "";
  const marks = Object.fromEntries((data?.marks || []).filter((m) => m.studio === st).map((m) => [m.seat, m.kind]));

  async function cycle(code) {
    setBusy(code);
    setFlash(null);
    try {
      await call("admin_mark_seat", { p_cinema: cid, p_studio: st, p_seat: code, p_kind: NEXT[marks[code]] });
      reload();
    } catch (e) {
      setFlash({ kind: "err", text: e.message });
    } finally {
      setBusy("");
    }
  }

  return (
    <Page id="kursi-admin" title="Kursi" sub="Tutup kursi rusak dan tandai tempat kursi roda. Berlaku untuk semua jadwal di studio itu; tiket yang sudah terjual tidak berubah.">
      <Flash flash={flash} onClose={() => setFlash(null)} />
      {(cinemas.error || error) && <ErrorBox message={cinemas.error || error} onRetry={cinemas.error ? cinemas.reload : reload} />}
      <div className={`${cardFlat} grid gap-3 p-4 sm:grid-cols-2`}>
        <Field label="Bioskop">
          <select value={cid} onChange={(e) => setCinema(e.target.value)} className={inputCls}>
            {(cinemas.data || []).map((c) => <option key={c.id} value={String(c.id)}>{c.name}{c.city ? `, ${c.city}` : ""}</option>)}
          </select>
        </Field>
        <Field label="Studio">
          <select value={st} onChange={(e) => setStudio(e.target.value)} className={inputCls}>
            {(data?.studios || []).map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
      </div>
      {loading && !data && <Skeleton className="h-72" />}
      {data && !st && <Empty title="Belum ada studio">Bioskop ini belum punya jadwal mendatang.</Empty>}
      {st && (
        <div className={`${cardFlat} mt-5 px-2 py-4 sm:p-6`}>
          <p className="mb-4 text-center text-sm text-ink-2">Tekan kursi untuk mengganti: biasa → ditutup → kursi roda → biasa.</p>
          <p className="mb-4 text-center text-xs font-bold text-muted">Layar</p>
          <div className="overflow-x-auto pb-2">
            <div className="mx-auto w-fit space-y-1.5" role="group" aria-label={`Denah ${st}`}>
              {ROWS_FROM_SCREEN.map((row) => (
                <div key={row} className="flex items-center gap-0.5 sm:gap-1">
                  <span aria-hidden="true" className="w-4 text-xs font-bold text-muted">{row}</span>
                  {Array.from({ length: COLS }, (_, i) => i + 1).map((c) => {
                    const code = row + c;
                    const k = marks[code];
                    return (
                      <button
                        key={code}
                        type="button"
                        disabled={!!busy}
                        onClick={() => cycle(code)}
                        aria-label={`Kursi ${code}, ${NAME[k]}`}
                        className={`grid size-6 place-items-center rounded-md border-2 text-[11px] font-bold sm:size-9 ${AISLE_AFTER.includes(c) ? "mr-1.5 sm:mr-4" : ""} ${k === "closed" ? "border-danger-line bg-danger-bg text-danger" : k === "wheelchair" ? "border-edge bg-tile-blue text-ink" : "border-field bg-panel text-ink-2 hover:bg-raised"} ${busy === code ? "animate-pulse" : ""}`}
                      >
                        {k === "closed" ? "✕" : k === "wheelchair" ? "♿\uFE0E" : c}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          <p className="mt-4 text-center text-xs text-muted">✕ ditutup, tidak bisa dijual · ♿&#xFE0E; tempat kursi roda, tetap bisa dipesan</p>
        </div>
      )}
    </Page>
  );
}
