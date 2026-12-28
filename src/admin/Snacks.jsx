import { useState } from "react";
import { rupiah } from "../lib/config";
import { call } from "../lib/admin";
import { useAsync } from "../lib/useAsync";
import { Badge, Empty, ErrorBox, Field, Flash, Page, Skeleton, btnGhost, btnPrimary, btnSmall, cardFlat, inputCls } from "./kit";

export default function Snacks() {
  const { data, loading, error, reload } = useAsync(() => call("admin_snacks"), []);
  const [flash, setFlash] = useState(null);
  const [f, setF] = useState({ id: null, name: "", price: "" });
  const blank = { id: null, name: "", price: "" };

  async function save(row, text) {
    try {
      await call("admin_save_snack", { p_id: row.id, p_name: row.name, p_price: Number(row.price), p_active: row.active ?? true });
      setFlash({ kind: "ok", text });
      setF(blank);
      reload();
    } catch (e) {
      setFlash({ kind: "err", text: e.message });
    }
  }

  return (
    <Page id="makanan-admin" title="Makanan dan minuman" sub="Menu yang bisa ditambahkan pembeli di halaman bayar. Perubahan harga tidak mengubah pesanan lama.">
      <Flash flash={flash} onClose={() => setFlash(null)} />
      <form onSubmit={(e) => { e.preventDefault(); save(f, f.id ? "Menu diubah." : "Menu ditambahkan."); }} className={`${cardFlat} mb-5 grid gap-3 p-4 sm:grid-cols-[1fr_10rem_auto] sm:items-end`}>
        <Field label={f.id ? "Ubah menu" : "Menu baru"}><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required minLength={2} maxLength={60} className={inputCls} /></Field>
        <Field label="Harga (Rp)"><input type="number" min={1000} max={500000} step={500} value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} required className={inputCls} /></Field>
        <div className="flex gap-2">
          <button type="submit" className={btnPrimary}>Simpan</button>
          {f.id && <button type="button" onClick={() => setF(blank)} className={btnGhost}>Batal</button>}
        </div>
      </form>
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Skeleton className="h-40" />}
      {data?.length === 0 && <Empty title="Belum ada menu">Tambahkan menu pertama di atas.</Empty>}
      {data?.length > 0 && (
        <ul className={`${cardFlat} divide-y divide-line`}>
          {data.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
              <span><b>{s.name}</b> · {rupiah(s.price)} {!s.active && <Badge>Tidak dijual</Badge>}</span>
              <span className="flex gap-2">
                <button type="button" onClick={() => setF({ id: s.id, name: s.name, price: String(s.price), active: s.active })} className={btnSmall}>Ubah</button>
                <button type="button" onClick={() => save({ ...s, active: !s.active }, s.active ? "Menu disembunyikan." : "Menu dijual lagi.")} className={btnSmall}>{s.active ? "Berhenti jual" : "Jual lagi"}</button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
