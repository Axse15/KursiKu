import { useState } from "react";
import { rupiah } from "../lib/config";
import { call, fmtDateTime } from "../lib/admin";
import { snackOrder } from "../lib/extra";
import { useAsync } from "../lib/useAsync";
import { btnSmall, cardFlat } from "./kit";

// Pesanan makanan di detail pesanan admin, dengan tanda sudah diambil di konter.
export default function SnackLines({ code, onError }) {
  const { data, reload } = useAsync(() => snackOrder(code), [code]);
  const [busy, setBusy] = useState(false);
  if (!data) return null;
  async function mark() {
    setBusy(true);
    try {
      await call("admin_snack_pickup", { p_code: code, p_done: !data.picked_up_at });
      reload();
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <h3 className="mb-2 text-sm font-bold text-muted">Makanan dan minuman</h3>
      <div className={`${cardFlat} space-y-2 p-4 text-sm`}>
        {data.items.map((i) => <p key={i.name} className="flex justify-between gap-3"><span>{i.qty}× {i.name}</span><span className="tnum">{rupiah(i.qty * i.price)}</span></p>)}
        <p className="flex justify-between gap-3 border-t-2 border-line-strong pt-2 font-extrabold"><span>Total makanan (di luar tiket)</span><span className="tnum">{rupiah(data.total)}</span></p>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span>{data.picked_up_at ? `Diambil ${fmtDateTime(data.picked_up_at)}` : "Belum diambil"}</span>
          <button type="button" onClick={mark} disabled={busy} className={btnSmall}>{data.picked_up_at ? "Batalkan tanda" : "Tandai sudah diambil"}</button>
        </div>
      </div>
    </div>
  );
}
