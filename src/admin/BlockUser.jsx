import { useState } from "react";
import { call, fmtDateTime } from "../lib/admin";
import { useAsync } from "../lib/useAsync";
import { Field, btnDanger, btnGhost, cardFlat, inputCls } from "./kit";

// Akun yang diblokir masih bisa masuk dan membuka tiket lamanya, tapi tidak bisa memesan atau menulis ulasan.
export default function BlockUser({ id, onFlash }) {
  const { data, loading, error, reload } = useAsync(() => call("admin_block_state", { p_user: id }), [id]);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  if (error || (loading && !data)) return null;
  async function run(p_reason) {
    setBusy(true);
    try {
      await call("admin_block_user", { p_user: id, p_reason });
      onFlash({ kind: "ok", text: p_reason ? "Akun diblokir. Pesanan baru dari akun ini ditolak." : "Blokir dibuka." });
      setReason("");
      reload();
    } catch (e) {
      onFlash({ kind: "err", text: e.message });
    } finally {
      setBusy(false);
    }
  }
  if (data)
    return (
      <div className={`${cardFlat} flex flex-wrap items-center justify-between gap-3 bg-danger-bg p-3 text-sm`}>
        <p><b className="text-danger">Akun diblokir</b> sejak {fmtDateTime(data.created_at)}. Alasan: {data.reason}</p>
        <button type="button" disabled={busy} onClick={() => run(null)} className={btnGhost}>Buka blokir</button>
      </div>
    );
  return (
    <form onSubmit={(e) => { e.preventDefault(); run(reason.trim()); }} aria-label="Blokir akun" className={`${cardFlat} grid gap-3 p-3 sm:grid-cols-[1fr_auto] sm:items-end`}>
      <Field label="Blokir akun" hint="Akun tidak bisa memesan atau menulis ulasan. Tiket lama tetap berlaku.">
        <input value={reason} onChange={(e) => setReason(e.target.value)} minLength={3} maxLength={200} required placeholder="Alasan, misalnya penyalahgunaan promo" className={inputCls} />
      </Field>
      <button type="submit" disabled={busy || reason.trim().length < 3} className={btnDanger}>Blokir</button>
    </form>
  );
}
