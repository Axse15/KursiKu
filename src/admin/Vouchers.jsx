import { useState } from "react";
import { call, fmtLongDate, todayYmd } from "../lib/admin";
import { useAsync } from "../lib/useAsync";
import { Badge, Empty, ErrorBox, Field, Flash, Page, Skeleton, btnPrimary, btnSmall, cardFlat, inputCls } from "./kit";

const BLANK = { code: "", points: "100", quota: "10", until: "" };

export default function Vouchers() {
  const { data, loading, error, reload } = useAsync(() => call("admin_vouchers"), []);
  const [f, setF] = useState(BLANK);
  const [flash, setFlash] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function save(v, text) {
    try {
      await call("admin_save_voucher", { p_code: v.code, p_points: Number(v.points), p_quota: Number(v.quota), p_until: v.until || null, p_active: v.active ?? true });
      setFlash({ kind: "ok", text });
      setF(BLANK);
      reload();
    } catch (e) {
      setFlash({ kind: "err", text: e.message });
    }
  }
  return (
    <Page id="voucher-admin" title="Voucher poin" sub="Kode yang ditukar pembeli di halaman Profil. Satu akun hanya bisa memakai tiap kode sekali. 1 poin = Rp10.">
      <Flash flash={flash} onClose={() => setFlash(null)} />
      <form onSubmit={(e) => { e.preventDefault(); save(f, `Voucher ${f.code.toUpperCase()} disimpan.`); }} className={`${cardFlat} mb-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end`}>
        <Field label="Kode"><input value={f.code} onChange={set("code")} required pattern="[A-Za-z0-9]{4,20}" title="4 sampai 20 huruf atau angka" className={`${inputCls} uppercase`} /></Field>
        <Field label="Poin"><input type="number" min={10} max={1000} value={f.points} onChange={set("points")} required className={inputCls} /></Field>
        <Field label="Kuota akun"><input type="number" min={1} max={100000} value={f.quota} onChange={set("quota")} required className={inputCls} /></Field>
        <Field label="Berlaku sampai (opsional)"><input type="date" min={todayYmd()} value={f.until} onChange={set("until")} className={inputCls} /></Field>
        <button type="submit" className={btnPrimary}>Simpan</button>
      </form>
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Skeleton className="h-40" />}
      {data?.length === 0 && <Empty title="Belum ada voucher">Buat kode pertama di atas.</Empty>}
      {data?.length > 0 && (
        <ul className={`${cardFlat} divide-y divide-line`}>
          {data.map((v) => (
            <li key={v.code} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
              <span><b className="tnum">{v.code}</b> · {v.points} poin · dipakai {v.used} dari {v.quota}{v.valid_until && ` · sampai ${fmtLongDate(v.valid_until)}`} {!v.active && <Badge>Nonaktif</Badge>}</span>
              <button type="button" onClick={() => save({ ...v, until: v.valid_until, active: !v.active }, v.active ? "Voucher dinonaktifkan." : "Voucher diaktifkan.")} className={btnSmall}>{v.active ? "Nonaktifkan" : "Aktifkan"}</button>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
