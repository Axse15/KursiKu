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
    <section aria-label={`Laporan ${t.name}`} className={`${cardFlat} p-4 sm:p-5`}>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b-2 border-line pb-3 text-sm">
        <b className="text-base">{t.name}</b><span className="text-muted">{t.email}</span>
        <Badge tone={t.status === "open" ? "warn" : t.status === "answered" ? "ok" : "plain"}>{HELP_STATUS[t.status]}</Badge>
        <span>{HELP_CATEGORIES[t.category]}</span>
        {t.booking_code && <Link to={`/admin/pesanan?q=${t.booking_code}`} className="tnum font-bold underline">{t.booking_code}</Link>}
      </p>
      <ul className="mt-4 max-h-[26rem] space-y-2.5 overflow-y-auto">
        {t.messages.map((m, i) => (
          <li key={i} className={`max-w-[80%] rounded-xl border-2 border-line-strong p-3 text-sm ${m.admin ? "ml-auto bg-tile-green" : "bg-raised/50"}`}>
            <p className="text-xs text-muted">{m.admin ? "Admin" : t.name} · {fmtDateTime(m.at)}</p>
            <p className="mt-1 whitespace-pre-line break-words">{m.body}</p>
          </li>
        ))}
      </ul>
      {t.status !== "closed" && (
        <div className="mt-4 space-y-2 border-t-2 border-line pt-4">
          <textarea aria-label={`Balas ${t.name}`} value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={1000} placeholder="Tulis balasan" className={textareaCls} />
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || body.trim().length < 5} onClick={() => send(false)} className={btnPrimary}>Kirim balasan</button>
            <button type="button" disabled={busy || (body.trim().length > 0 && body.trim().length < 5)} onClick={() => send(true)} className={btnGhost}>{body.trim() ? "Kirim dan selesaikan" : "Tandai selesai"}</button>
          </div>
        </div>
      )}
    </section>
  );
}

export default function HelpDesk() {
  const [closed, setClosed] = useState(false);
  const { data, loading, error, reload } = useAsync(() => call("admin_help_list", { p_closed: closed }), [closed]);
  const [flash, setFlash] = useState(null);
  const [pick, setPick] = useState(null);
  const cur = (data || []).find((t) => t.id === pick) || data?.[0];
  const waiting = (data || []).filter((t) => t.status === "open").length;
  return (
    <Page id="bantuan-admin" title="Bantuan" sub={closed ? "Laporan yang sudah selesai." : `Laporan dan saran dari pembeli. ${waiting} menunggu balasan.`} actions={<button type="button" onClick={() => setClosed(!closed)} className={btnGhost}>{closed ? "Lihat yang aktif" : "Lihat yang selesai"}</button>}>
      <Flash flash={flash} onClose={() => setFlash(null)} />
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Skeleton className="h-40" />}
      {data?.length === 0 && <Empty title={closed ? "Belum ada laporan selesai" : "Tidak ada laporan aktif"}>Laporan dari halaman Pusat bantuan muncul di sini.</Empty>}
      {cur && (
        <div className="grid gap-5 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start">
          <ul aria-label="Daftar laporan" className={`${cardFlat} max-h-[38rem] divide-y-2 divide-line overflow-y-auto`}>
            {data.map((t) => (
              <li key={t.id}>
                <button type="button" aria-pressed={t.id === cur.id} onClick={() => setPick(t.id)} className={`block w-full p-3.5 text-left text-sm ${t.id === cur.id ? "bg-tile-yellow" : "hover:bg-raised/50"}`}>
                  <span className="flex items-center justify-between gap-2"><b className="truncate">{t.name}</b>{t.status === "open" && <Badge tone="warn">Baru</Badge>}</span>
                  <span className="mt-1 block truncate text-ink-2">{t.messages[t.messages.length - 1]?.body}</span>
                  <span className="mt-1 block text-xs text-muted">{HELP_CATEGORIES[t.category]}, {fmtDateTime(t.updated_at || t.messages[t.messages.length - 1]?.at)}</span>
                </button>
              </li>
            ))}
          </ul>
          <Item key={cur.id} t={cur} onDone={(text) => { setFlash({ kind: "ok", text }); reload(); }} onError={(text) => setFlash({ kind: "err", text })} />
        </div>
      )}
    </Page>
  );
}
