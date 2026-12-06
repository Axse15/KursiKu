import { useState } from "react";
import { call, fmtDateTime } from "../lib/admin";
import { useAsync } from "../lib/useAsync";
import { Badge, ConfirmModal, Empty, ErrorBox, Flash, Page, Skeleton, TableWrap, btnSmall, td, th } from "./kit";

const TONE = { pending: "warn", approved: "ok", rejected: "bad" };
const LABEL = { pending: "Menunggu", approved: "Disetujui", rejected: "Ditolak" };

// Permintaan pembatalan dari pembeli. Menyetujui = membatalkan pesanan lewat fungsi pembatalan admin yang sudah ada
// (kursi dibebaskan, poin dikembalikan), dalam satu transaksi dengan perubahan statusnya.
export default function Pembatalan() {
  const { data, loading, error, reload } = useAsync(() => call("admin_refund_requests"), []);
  const [decide, setDecide] = useState(null); // { r, approve }
  const [flash, setFlash] = useState(null);

  const missing = error && /belum ada|schema cache|does not exist/i.test(error);
  const pending = (data || []).filter((r) => r.status === "pending").length;

  return (
    <Page
      id="pembatalan-admin"
      title="Pembatalan tiket"
      sub={`Permintaan dari pembeli (maksimal 2 jam sebelum tayang, tiket belum dipindai).${data ? ` ${pending} menunggu.` : ""}`}
    >
      <Flash flash={flash} onClose={() => setFlash(null)} />
      {missing ? (
        <ErrorBox message="Fitur ini belum aktif di database. Jalankan file supabase-v18-refund.sql di Supabase SQL Editor." onRetry={reload} />
      ) : (
        error && <ErrorBox message={error} onRetry={reload} />
      )}
      {loading && !data && <Skeleton className="h-48" />}
      {data && data.length === 0 && <Empty title="Belum ada permintaan pembatalan">Permintaan dari pembeli akan muncul di sini.</Empty>}
      {data && data.length > 0 && (
        <TableWrap label="Permintaan pembatalan">
          <table className="w-full min-w-[48rem]">
            <thead>
              <tr>
                <th className={th}>Pesanan</th>
                <th className={th}>Film</th>
                <th className={th}>Alasan</th>
                <th className={th}>Status</th>
                <th className={th}>
                  <span className="sr-only">Aksi</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.booking_code}>
                  <td className={td}>
                    <b className="tnum">{r.booking_code}</b>
                    <div className="text-xs text-muted">{r.snapshot?.customer}</div>
                    <div className="text-xs text-muted">Diajukan {fmtDateTime(r.created_at)}</div>
                  </td>
                  <td className={td}>
                    {r.snapshot?.movie || "-"}
                    <div className="text-xs text-muted">
                      {r.snapshot?.starts_at ? fmtDateTime(r.snapshot.starts_at) : ""}
                      {r.snapshot?.seats?.length ? ` · Kursi ${r.snapshot.seats.join(", ")}` : ""}
                    </div>
                  </td>
                  <td className={td}>
                    {r.reason}
                    {r.note && <div className="text-xs text-muted">Catatan admin: {r.note}</div>}
                  </td>
                  <td className={td}>
                    <Badge tone={TONE[r.status]}>{LABEL[r.status]}</Badge>
                    {r.decided_at && <div className="mt-1 text-xs text-muted">{fmtDateTime(r.decided_at)}</div>}
                  </td>
                  <td className={td}>
                    {r.status === "pending" && (
                      <div className="flex flex-wrap gap-1.5">
                        <button type="button" className={btnSmall} onClick={() => setDecide({ r, approve: true })} aria-label={`Setujui pembatalan ${r.booking_code}`}>
                          Setujui
                        </button>
                        <button type="button" className={btnSmall} onClick={() => setDecide({ r, approve: false })} aria-label={`Tolak pembatalan ${r.booking_code}`}>
                          Tolak
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}

      {decide && (
        <ConfirmModal
          title={decide.approve ? `Setujui pembatalan ${decide.r.booking_code}?` : `Tolak pembatalan ${decide.r.booking_code}?`}
          confirmLabel={decide.approve ? "Setujui dan batalkan pesanan" : "Tolak permintaan"}
          danger={decide.approve}
          reasonLabel={decide.approve ? null : "Alasan penolakan (dilihat pembeli)"}
          onClose={() => setDecide(null)}
          onConfirm={async (note) => {
            const res = await call("admin_decide_refund", { p_code: decide.r.booking_code, p_approve: decide.approve, p_note: note || null });
            const c = res?.cancel || {};
            setFlash({
              kind: "ok",
              text: decide.approve
                ? `Pesanan ${decide.r.booking_code} dibatalkan. Kursi dibebaskan${c.points_returned ? `, ${c.points_returned} poin dikembalikan` : ""}.`
                : `Permintaan ${decide.r.booking_code} ditolak.`,
            });
            reload();
          }}
        >
          <p>
            {decide.approve
              ? "Pesanan akan dibatalkan: kursi dibebaskan dan poin dikembalikan. Aksi ini tidak bisa dibatalkan."
              : "Pesanan tetap berlaku. Pembeli melihat alasan penolakannya."}
          </p>
        </ConfirmModal>
      )}
    </Page>
  );
}
