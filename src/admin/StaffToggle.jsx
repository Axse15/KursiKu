import { useState } from "react";
import { call } from "../lib/admin";
import { useAsync } from "../lib/useAsync";
import { btnGhost, cardFlat } from "./kit";

// Petugas hanya bisa memindai tiket, menyerahkan makanan, dan menjual di loket.
export default function StaffToggle({ id, onFlash }) {
  const { data, error, reload } = useAsync(() => call("admin_is_staff", { p_user: id }), [id]);
  const [busy, setBusy] = useState(false);
  if (error || data == null) return null;
  async function run() {
    setBusy(true);
    try {
      await call("admin_set_staff", { p_user: id, p_on: !data });
      onFlash({ kind: "ok", text: data ? "Akses petugas dicabut." : "Akun ini sekarang petugas." });
      reload();
    } catch (e) {
      onFlash({ kind: "err", text: e.message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={`${cardFlat} flex flex-wrap items-center justify-between gap-3 p-3 text-sm`}>
      <p className="min-w-0 flex-1"><b>{data ? "Petugas" : "Bukan petugas"}</b><span className="block text-ink-2">Petugas bisa memindai tiket, menyerahkan makanan, dan menjual di loket. Tidak bisa mengubah film, promo, poin, atau melihat data pembeli.</span></p>
      <button type="button" disabled={busy} onClick={run} className={btnGhost}>{data ? "Cabut akses" : "Jadikan petugas"}</button>
    </div>
  );
}
