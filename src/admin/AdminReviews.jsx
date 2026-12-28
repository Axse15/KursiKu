import { useState } from "react";
import { call, fmtDateTime } from "../lib/admin";
import { useAsync } from "../lib/useAsync";
import { Segmented } from "./charts";
import { Badge, Empty, ErrorBox, Flash, Page, Skeleton, btnSmall, cardFlat } from "./kit";

export default function AdminReviews() {
  const { data, loading, error, reload } = useAsync(() => call("admin_reviews"), []);
  const [flash, setFlash] = useState(null);
  const [show, setShow] = useState("semua");
  async function hide(r) {
    try {
      await call("admin_hide_review", { p_movie: r.movie_id, p_user: r.user_id, p_hidden: !r.hidden });
      reload();
    } catch (e) {
      setFlash({ kind: "err", text: e.message });
    }
  }
  const rows = (data || []).filter((r) => show === "semua" || (show === "rendah" ? r.rating <= 2 : r.hidden));
  return (
    <Page id="ulasan-admin" title="Ulasan" sub="200 ulasan terbaru. Ulasan yang disembunyikan tidak tampil dan tidak dihitung dalam nilai rata-rata." actions={<Segmented label="Tampilkan" value={show} onChange={setShow} options={[["semua", "Semua"], ["rendah", "Bintang 1-2"], ["sembunyi", "Disembunyikan"]]} />}>
      <Flash flash={flash} onClose={() => setFlash(null)} />
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Skeleton className="h-40" />}
      {data?.length === 0 && <Empty title="Belum ada ulasan">Pembeli bisa menulis ulasan setelah filmnya tayang.</Empty>}
      {data?.length > 0 && rows.length === 0 && <Empty title="Tidak ada ulasan di sini" icon="star">Pilih saringan lain di atas.</Empty>}
      {rows.length > 0 && (
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {rows.map((r) => (
            <li key={r.movie_id + r.user_id} className={`${cardFlat} flex flex-col p-4 text-sm ${r.hidden ? "border-dashed bg-raised/40" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <p className="font-bold leading-snug">{r.movie_title || "Film sudah dihapus"}</p>
                <p role="img" aria-label={`${r.rating} dari 5 bintang`} className="shrink-0 tracking-wide text-accent-ink">{"★".repeat(r.rating)}<span className="text-line-strong">{"★".repeat(5 - r.rating)}</span></p>
              </div>
              <p className={`mt-2 whitespace-pre-line break-words ${r.body ? "text-ink-2" : "text-muted"}`}>{r.body || "Tanpa tulisan."}</p>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
                <span className="text-xs text-muted">{r.name}, {fmtDateTime(r.updated_at)}</span>
                <span className="flex items-center gap-2">{r.hidden && <Badge>Disembunyikan</Badge>}<button type="button" onClick={() => hide(r)} className={btnSmall}>{r.hidden ? "Tampilkan" : "Sembunyikan"}</button></span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
