import { useState } from "react";
import { call, fmtLongDate, todayYmd } from "../lib/admin";
import { useAsync } from "../lib/useAsync";
import { Badge, Empty, ErrorBox, Field, Flash, Page, Skeleton, TableWrap, Card, btnPrimary, btnSmall, inputCls, td, th } from "./kit";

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
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0">
          {error && <ErrorBox message={error} onRetry={reload} />}
          {loading && !data && <Skeleton className="h-40" />}
          {data?.length === 0 && <Empty title="Belum ada voucher" icon="gift">Buat kode pertama lewat formulir.</Empty>}
          {data?.length > 0 && (
            <TableWrap label="Daftar voucher">
              <table className="w-full min-w-[38rem]">
                <thead><tr><th className={th}>Kode</th><th className={th}>Poin</th><th className={th}>Terpakai</th><th className={th}>Berlaku sampai</th><th className={th}><span className="sr-only">Aksi</span></th></tr></thead>
                <tbody>
                  {data.map((v) => (
                    <tr key={v.code}>
                      <td className={td}><b className="tnum mr-2">{v.code}</b>{!v.active && <Badge>Nonaktif</Badge>}</td>
                      <td className={`${td} tnum`}>{v.points}</td>
                      <td className={td}>
                        <span className="flex items-center gap-2.5">
                          <span aria-hidden="true" className="h-2 w-24 shrink-0 rounded-r bg-raised"><span className="block h-full rounded-r bg-c1" style={{ width: `${Math.min(100, (v.used / v.quota) * 100)}%` }} /></span>
                          <span className="tnum text-xs">{v.used} dari {v.quota}</span>
                        </span>
                      </td>
                      <td className={td}>{v.valid_until ? fmtLongDate(v.valid_until) : "Tanpa batas"}</td>
                      <td className={`${td} sm:text-right`}><button type="button" onClick={() => save({ ...v, until: v.valid_until, active: !v.active }, v.active ? "Voucher dinonaktifkan." : "Voucher diaktifkan.")} aria-label={`${v.active ? "Nonaktifkan" : "Aktifkan"} ${v.code}`} className={btnSmall}>{v.active ? "Nonaktifkan" : "Aktifkan"}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          )}
        </div>
        <Card title="Voucher baru" className="order-first lg:order-none">
          <form onSubmit={(e) => { e.preventDefault(); save(f, `Voucher ${f.code.toUpperCase()} disimpan.`); }} className="space-y-3.5">
            <Field label="Kode" hint="4 sampai 20 huruf atau angka."><input value={f.code} onChange={set("code")} required pattern="[A-Za-z0-9]{4,20}" title="4 sampai 20 huruf atau angka" className={`${inputCls} uppercase`} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Poin"><input type="number" min={10} max={1000} value={f.points} onChange={set("points")} required className={inputCls} /></Field>
              <Field label="Kuota akun"><input type="number" min={1} max={100000} value={f.quota} onChange={set("quota")} required className={inputCls} /></Field>
            </div>
            <Field label="Berlaku sampai (opsional)"><input type="date" min={todayYmd()} value={f.until} onChange={set("until")} className={inputCls} /></Field>
            <button type="submit" className={`${btnPrimary} w-full`}>Simpan</button>
          </form>
        </Card>
      </div>
    </Page>
  );
}
