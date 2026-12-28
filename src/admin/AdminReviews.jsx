import { useState } from "react";
import { call, fmtDateTime } from "../lib/admin";
import { useAsync } from "../lib/useAsync";
import { Badge, Empty, ErrorBox, Flash, Page, Skeleton, btnSmall, cardFlat } from "./kit";

export default function AdminReviews() {
  const { data, loading, error, reload } = useAsync(() => call("admin_reviews"), []);
  const [flash, setFlash] = useState(null);
  async function hide(r) {
    try {
      await call("admin_hide_review", { p_movie: r.movie_id, p_user: r.user_id, p_hidden: !r.hidden });
      reload();
    } catch (e) {
      setFlash({ kind: "err", text: e.message });
    }
  }
  return (
    <Page id="ulasan-admin" title="Ulasan" sub="200 ulasan terbaru. Ulasan yang disembunyikan tidak tampil dan tidak dihitung dalam nilai rata-rata.">
      <Flash flash={flash} onClose={() => setFlash(null)} />
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Skeleton className="h-40" />}
      {data?.length === 0 && <Empty title="Belum ada ulasan">Pembeli bisa menulis ulasan setelah filmnya tayang.</Empty>}
      {data?.length > 0 && (
        <ul className={`${cardFlat} divide-y divide-line`}>
          {data.map((r) => (
            <li key={r.movie_id + r.user_id} className="flex flex-wrap items-start justify-between gap-3 p-4">
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-bold">{r.movie_title || "Film sudah dihapus"} · {r.rating}/5 {r.hidden && <Badge>Disembunyikan</Badge>}</p>
                {r.body && <p className="mt-1 whitespace-pre-line break-words">{r.body}</p>}
                <p className="mt-1 text-xs text-muted">{r.name} · {fmtDateTime(r.updated_at)}</p>
              </div>
              <button type="button" onClick={() => hide(r)} className={btnSmall}>{r.hidden ? "Tampilkan" : "Sembunyikan"}</button>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
