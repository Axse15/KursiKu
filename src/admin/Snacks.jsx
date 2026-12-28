import { useState } from "react";
import SnackArt from "../components/SnackArt";
import { rupiah } from "../lib/config";
import { call } from "../lib/admin";
import { isMissing } from "../lib/extra";
import { useAsync } from "../lib/useAsync";
import { Badge, Card, Empty, ErrorBox, Field, Flash, Page, Skeleton, btnGhost, btnPrimary, btnSmall, cardFlat, inputCls } from "./kit";

const BLANK = { id: null, name: "", price: "", image_url: "", active: true };

export default function Snacks() {
  const { data, loading, error, reload } = useAsync(() => call("admin_snacks"), []);
  const [flash, setFlash] = useState(null);
  const [f, setF] = useState(BLANK);

  async function save(row, text) {
    const args = { p_id: row.id, p_name: row.name, p_price: Number(row.price), p_active: row.active ?? true };
    try {
      // admin_save_snack dengan p_image ada sejak supabase-v34
      await call("admin_save_snack", { ...args, p_image: row.image_url || null }).catch((e) => {
        if (isMissing({ message: e.raw || e.message }) && !row.image_url) return call("admin_save_snack", args);
        throw e;
      });
      setFlash({ kind: "ok", text });
      setF(BLANK);
      reload();
    } catch (e) {
      setFlash({ kind: "err", text: e.message });
    }
  }

  return (
    <Page id="makanan-admin" title="Makanan dan minuman" sub="Menu yang bisa ditambahkan pembeli di halaman bayar. Perubahan harga tidak mengubah pesanan lama.">
      <Flash flash={flash} onClose={() => setFlash(null)} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0">
          {error && <ErrorBox message={error} onRetry={reload} />}
          {loading && !data && <Skeleton className="h-40" />}
          {data?.length === 0 && <Empty title="Belum ada menu" icon="food">Tambahkan menu pertama lewat formulir.</Empty>}
          {data?.length > 0 && (
            <ul aria-label="Daftar menu" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
              {data.map((s) => (
                <li key={s.id} className={`${cardFlat} flex flex-col overflow-hidden ${f.id === s.id ? "!border-edge" : ""}`}>
                  <SnackArt name={s.name} src={s.image_url} className={`aspect-[16/10] w-full border-b-2 border-line-strong ${s.active ? "" : "opacity-40 grayscale"}`} />
                  <div className="flex flex-1 flex-col gap-3 p-3 sm:p-4">
                    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                      <p className="font-bold leading-snug">{s.name}</p>
                      <p className="tnum text-sm">{rupiah(s.price)}</p>
                      {!s.active && <Badge>Tidak dijual</Badge>}
                    </div>
                    <div className="mt-auto flex flex-wrap gap-1.5">
                      <button type="button" onClick={() => setF({ ...BLANK, ...s, price: String(s.price), image_url: s.image_url || "" })} aria-label={`Ubah ${s.name}`} className={btnSmall}>Ubah</button>
                      <button type="button" onClick={() => save({ ...s, active: !s.active }, s.active ? "Menu disembunyikan." : "Menu dijual lagi.")} aria-label={`${s.active ? "Berhenti jual" : "Jual lagi"} ${s.name}`} className={btnSmall}>{s.active ? "Berhenti jual" : "Jual lagi"}</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Card title={f.id ? "Ubah menu" : "Menu baru"} className="order-first lg:sticky lg:top-6 lg:order-none">
          <form onSubmit={(e) => { e.preventDefault(); save(f, f.id ? "Menu diubah." : "Menu ditambahkan."); }} className="space-y-3.5">
            <SnackArt name={f.name} src={f.image_url || null} className="hidden aspect-[16/10] w-full rounded-xl border-2 border-line-strong lg:block" />
            <Field label="Nama"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required minLength={2} maxLength={60} className={inputCls} /></Field>
            <Field label="Harga (Rp)"><input type="number" min={1000} max={500000} step={500} value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} required className={inputCls} /></Field>
            <Field label="Alamat foto (opsional)" hint="Diawali https. Kosong berarti memakai gambar yang cocok dengan namanya.">
              <input type="url" pattern="https://.*" maxLength={500} value={f.image_url} onChange={(e) => setF({ ...f, image_url: e.target.value })} placeholder="https://" className={inputCls} />
            </Field>
            <div className="flex gap-2">
              <button type="submit" className={`${btnPrimary} flex-1`}>Simpan</button>
              {f.id && <button type="button" onClick={() => setF(BLANK)} className={btnGhost}>Batal</button>}
            </div>
          </form>
        </Card>
      </div>
    </Page>
  );
}
