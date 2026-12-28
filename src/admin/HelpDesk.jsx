import { useState } from "react";
import { Link } from "react-router-dom";
import { call, fmtDateTime } from "../lib/admin";
import { HELP_CATEGORIES, HELP_STATUS } from "../lib/extra";
import { useAsync } from "../lib/useAsync";
import { Badge, Empty, ErrorBox, Flash, Page, Skeleton, btnGhost, btnPrimary, cardFlat, textareaCls } from "./kit";

function Item({ t, onDone, onError }) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  async function send(close) {
    setBusy(true);
    try {
      await call("admin_help_reply", { p_id: t.id, p_body: body, p_close: close });
      setBody("");
      onDone(close ? "Laporan ditandai selesai." : "Balasan terkirim.");
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <li className={`${cardFlat} p-4`}>
      <p className="flex flex-wrap items-center gap-2 text-sm">
        <b>{t.name}</b><span className="text-muted">{t.email}</span>
        <Badge tone={t.status === "open" ? "warn" : t.status === "answered" ? "ok" : "plain"}>{HELP_STATUS[t.status]}</Badge>
        <span>{HELP_CATEGORIES[t.category]}</span>
        {t.booking_code && <Link to={`/admin/pesanan?q=${t.booking_code}`} className="tnum font-bold underline">{t.booking_code}</Link>}
      </p>
      <ul className="mt-3 space-y-2">
        {t.messages.map((m, i) => (
          <li key={i} className={`max-w-[90%] rounded-xl border-2 border-line-strong p-3 text-sm ${m.admin ? "ml-auto bg-tile-green" : "bg-raised/50"}`}>
            <p className="text-xs text-muted">{m.admin ? "Admin" : t.name} · {fmtDateTime(m.at)}</p>
            <p className="mt-1 whitespace-pre-line break-words">{m.body}</p>
          </li>
        ))}
      </ul>
      {t.status !== "closed" && (
        <div className="mt-3 space-y-2">
          <textarea aria-label={`Balas ${t.name}`} value={body} onChange={(e) => setBody(e.target.value)} rows={2} maxLength={1000} placeholder="Tulis balasan" className={textareaCls} />
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || body.trim().length < 5} onClick={() => send(false)} className={btnPrimary}>Kirim balasan</button>
            <button type="button" disabled={busy || (body.trim().length > 0 && body.trim().length < 5)} onClick={() => send(true)} className={btnGhost}>{body.trim() ? "Kirim dan selesaikan" : "Tandai selesai"}</button>
          </div>
        </div>
      )}
    </li>
  );
}

export default function HelpDesk() {
  const [closed, setClosed] = useState(false);
  const { data, loading, error, reload } = useAsync(() => call("admin_help_list", { p_closed: closed }), [closed]);
  const [flash, setFlash] = useState(null);
  const waiting = (data || []).filter((t) => t.status === "open").length;
  return (
    <Page id="bantuan-admin" title="Bantuan" sub={closed ? "Laporan yang sudah selesai." : `Laporan dan saran dari pembeli. ${waiting} menunggu balasan.`} actions={<button type="button" onClick={() => setClosed(!closed)} className={btnGhost}>{closed ? "Lihat yang aktif" : "Lihat yang selesai"}</button>}>
      <Flash flash={flash} onClose={() => setFlash(null)} />
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Skeleton className="h-40" />}
      {data?.length === 0 && <Empty title={closed ? "Belum ada laporan selesai" : "Tidak ada laporan aktif"}>Laporan dari halaman Pusat bantuan muncul di sini.</Empty>}
      <ul className="space-y-4">
        {(data || []).map((t) => <Item key={t.id} t={t} onDone={(text) => { setFlash({ kind: "ok", text }); reload(); }} onError={(text) => setFlash({ kind: "err", text })} />)}
      </ul>
    </Page>
  );
}
