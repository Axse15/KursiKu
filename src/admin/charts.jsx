import { useState } from "react";
import { rupiah } from "../lib/config";
import { fmtShortDate, num } from "../lib/admin";

// Grafik panel admin. Aturannya: satu sumbu, garis bantu tipis, angka memakai warna teks (bukan warna batang),
// nilai lengkap muncul saat batang disentuh atau difokus, dan isinya selalu tersedia sebagai tabel atau teks.

// 1.250.000 -> 1,3 jt
export const short = (v) =>
  v >= 1e9 ? `${(v / 1e9).toFixed(1).replace(".", ",").replace(",0", "")} M`
  : v >= 1e6 ? `${(v / 1e6).toFixed(1).replace(".", ",").replace(",0", "")} jt`
  : v >= 1e3 ? `${Math.round(v / 1e3)} rb` : String(Math.round(v));

// Garis bantu bulat dengan jarak 1, 2, 2,5, atau 5 x 10^n, paling banyak lima
function scale(max, whole) {
  const raw = Math.max(max, whole ? 5 : 1) / 5;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw * 0.999 && (!whole || Number.isInteger(s))) || 10 * p;
  const n = Math.max(1, Math.ceil(max / step - 0.001));
  return { top: step * n, ticks: Array.from({ length: n + 1 }, (_, i) => (n - i) * step) };
}

export function Segmented({ label, value, onChange, options }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-xl border-2 border-line-strong bg-raised/60 p-0.5">
      {options.map(([k, text]) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} className={`min-h-9 rounded-[0.6rem] px-3 text-xs font-bold ${value === k ? "bg-ink text-page" : "text-ink-2 hover:bg-raised"}`}>
          {text}
        </button>
      ))}
    </div>
  );
}

// Kolom tegak per kategori. rows: [{ key, label, long, value, tip: [[nama, isi]] }]
export function Columns({ rows, format, tick = format, whole = false, label, height = "h-60", every = null, values = false }) {
  const [on, setOn] = useState(null);
  const peak = Math.max(...rows.map((r) => r.value), 0);
  const nice = scale(peak, whole);
  const top = values ? peak || 1 : nice.top;
  const ticks = nice.ticks;
  const gap = every || Math.max(1, Math.ceil(rows.length / 7));
  const cur = on == null ? null : rows[on];
  const best = Math.max(...rows.map((r) => r.value));
  return (
    <div className="flex gap-2" onPointerLeave={() => setOn(null)}>
      {!values && (
        <div aria-hidden="true" className={`tnum relative w-11 shrink-0 text-right text-[11px] text-muted ${height}`}>
          {ticks.map((t) => <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: `${100 - (t / top) * 100}%` }}>{tick(t)}</span>)}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className={`relative ${height}`} role="group" aria-label={label}>
          {!values && ticks.map((t) => <span key={t} aria-hidden="true" className={`absolute inset-x-0 border-t ${t === 0 ? "border-line-strong" : "border-line"}`} style={{ top: `${100 - (t / top) * 100}%` }} />)}
          <div className="absolute inset-0 flex items-end">
            {rows.map((r, i) => {
              const h = (r.value / top) * 100;
              return (
                <button
                  key={r.key}
                  type="button"
                  tabIndex={i === (on ?? rows.length - 1) ? 0 : -1}
                  onPointerEnter={() => setOn(i)}
                  onFocus={() => setOn(i)}
                  onBlur={() => setOn(null)}
                  onKeyDown={(e) => {
                    const to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : -1;
                    if (rows[to]) {
                      e.preventDefault();
                      e.currentTarget.parentElement.children[to].focus();
                    }
                  }}
                  aria-label={`${r.long || r.label}: ${format(r.value)}`}
                  className={`flex h-full min-w-0 flex-1 items-end justify-center px-px focus-visible:outline-none ${on === i ? "bg-raised/70" : ""}`}
                >
                  <span className="relative flex w-full max-w-9 items-end" style={{ height: `${r.value > 0 ? Math.max(1.5, h) : 0}%` }}>
                    {values && <span className="tnum absolute inset-x-0 -top-5 text-center text-xs font-bold text-ink">{r.value > 0 ? num(r.value) : ""}</span>}
                    <span className={`block h-full w-full rounded-t ${values && r.value !== best ? "bg-c1/45" : "bg-c1"} ${on != null && on !== i ? "opacity-55" : ""}`} />
                  </span>
                </button>
              );
            })}
          </div>
          {cur && (
            <div role="status" className="pointer-events-none absolute top-0 z-10 w-max max-w-[14rem] rounded-xl border-2 border-edge bg-panel p-2.5 text-xs shadow-[2px_2px_0_0_var(--color-edge)]" style={on < rows.length / 2 ? { left: `${((on + 1) / rows.length) * 100}%` } : { right: `${((rows.length - on) / rows.length) * 100}%` }}>
              <p className="font-bold">{cur.long || cur.label}</p>
              {(cur.tip || [["", format(cur.value)]]).map(([k, v]) => <p key={k} className="tnum flex justify-between gap-4"><span className="text-muted">{k}</span><b>{v}</b></p>)}
            </div>
          )}
        </div>
        <div aria-hidden="true" className="mt-1.5 flex text-[11px] text-muted">
          {rows.map((r, i) => (
            <span key={r.key} className="flex min-w-0 flex-1 justify-center"><span className="whitespace-nowrap">{(rows.length - 1 - i) % gap === 0 ? r.label : ""}</span></span>
          ))}
        </div>
      </div>
    </div>
  );
}

const METRIC = { revenue: ["Pendapatan", rupiah, short], orders: ["Pesanan", num, num], tickets: ["Tiket", num, num] };

export function DailyChart({ daily }) {
  const [m, setM] = useState("revenue");
  const [name, fmt, tick] = METRIC[m];
  const total = daily.reduce((s, d) => s + d[m], 0);
  const best = daily.reduce((b, d) => (d[m] > b[m] ? d : b), daily[0]);
  // 90 hari digabung per minggu: 90 batang di HP tidak terbaca
  const weekly = daily.length > 45;
  const groups = weekly
    ? daily.reduceRight((acc, d, i) => {
        if ((daily.length - 1 - i) % 7 === 0) acc.unshift([]);
        acc[0].unshift(d);
        return acc;
      }, [])
    : daily.map((d) => [d]);
  const rows = groups.map((g) => {
    const sum = (k) => g.reduce((s, d) => s + d[k], 0);
    const from = fmtShortDate(g[0].day);
    return { key: g[0].day, label: from, long: g.length > 1 ? `${from} sampai ${fmtShortDate(g[g.length - 1].day)}` : from, value: sum(m), tip: [["Pendapatan", rupiah(sum("revenue"))], ["Pesanan", num(sum("orders"))], ["Tiket", num(sum("tickets"))]] };
  });
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <dl className="flex flex-wrap gap-x-7 gap-y-2">
          {[["Total", fmt(total)], ["Rata-rata per hari", fmt(Math.round(total / daily.length))], ["Hari terbaik", best?.[m] ? `${fmtShortDate(best.day)} (${tick(best[m])})` : "-"]].map(([k, v]) => (
            <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="tnum font-display text-lg font-extrabold leading-tight">{v}</dd></div>
          ))}
        </dl>
        <Segmented label="Data yang ditampilkan" value={m} onChange={setM} options={Object.entries(METRIC).map(([k, v]) => [k, v[0]])} />
      </div>
      <Columns rows={rows} format={fmt} tick={tick} whole={m !== "revenue"} label={`${name} ${weekly ? "per minggu" : "per hari"}`} />
      {weekly && <p className="mt-2 text-xs text-muted">Satu batang berisi 7 hari.</p>}
    </div>
  );
}

// Peringkat mendatar: nama, batang, dan nilai dalam satu baris.
export function RankBars({ rows, value, name, sub = null, fmt, lead = null, empty = "Belum ada data pada periode ini." }) {
  if (!rows.length) return <p className="text-sm text-muted">{empty}</p>;
  const max = Math.max(1, ...rows.map(value));
  return (
    <ol className="space-y-3">
      {rows.map((r, i) => (
        <li key={i} className="flex items-center gap-3">
          {lead && lead(r)}
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-bold">{name(r)}</span>
              <span className="tnum shrink-0 font-bold">{fmt(value(r))}</span>
            </div>
            <div aria-hidden="true" className="mt-1.5 h-2 rounded-r bg-raised"><div className="h-full rounded-r bg-c1" style={{ width: `${Math.max(1, (value(r) / max) * 100)}%` }} /></div>
            {sub && <p className="mt-1 truncate text-xs text-muted">{sub(r)}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

// Air terjun: dari harga normal, dikurangi tiap potongan, sampai uang yang dibayar.
export function PriceSteps({ totals }) {
  const gross = Number(totals.gross) || 0;
  let at = gross;
  const cut = [["Diskon film harian", totals.deal_discount], ["Kode promo", totals.promo_discount], ["Tukar poin", totals.points_discount]].map(([k, v]) => {
    at -= Number(v) || 0;
    return { k, v: Number(v) || 0, left: at };
  });
  const w = (v) => (gross ? (v / gross) * 100 : 0);
  const row = (k, text, left, width, tone, strong = false) => (
    <div key={k}>
      <div className="flex justify-between gap-3 text-sm"><dt className={strong ? "font-bold" : "text-ink-2"}>{k}</dt><dd className={`tnum ${strong ? "font-extrabold" : "font-bold"}`}>{text}</dd></div>
      <div aria-hidden="true" className="relative mt-1.5 h-3 bg-raised"><span className={`absolute inset-y-0 rounded-[3px] ${tone}`} style={{ left: `${left}%`, width: `${Math.max(width > 0 ? 0.8 : 0, width)}%` }} /></div>
    </div>
  );
  return (
    <dl className="space-y-3.5">
      {row("Harga normal", rupiah(gross), 0, 100, "bg-line-strong", true)}
      {cut.map((c) => row(c.k, c.v ? `−${rupiah(c.v)}` : rupiah(0), w(c.left), w(c.v), "bg-c3"))}
      {row("Dibayar pembeli", rupiah(totals.revenue), 0, w(totals.revenue), "bg-c1", true)}
    </dl>
  );
}

export function Meter({ part, whole, label }) {
  const p = whole ? Math.round((part / whole) * 100) : 0;
  return (
    <div>
      <p className="tnum font-display text-5xl font-extrabold leading-none">{p}%</p>
      <div role="img" aria-label={`${label}: ${p}%`} className="mt-4 h-3 rounded bg-raised"><div className="h-full rounded bg-c1" style={{ width: `${Math.min(100, p)}%` }} /></div>
    </div>
  );
}

const SLOT = ["bg-c1", "bg-c2", "bg-c3", "bg-c4"];
export function Legend({ items }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-ink-2">
      {items.map((t, i) => <li key={t} className="flex items-center gap-1.5"><span aria-hidden="true" className={`size-3 rounded-[3px] ${SLOT[i]}`} />{t}</li>)}
    </ul>
  );
}
// Batang bertumpuk 0-100: tiap bagian = sumbangan satu kriteria pada skor.
export function StackBar({ parts, label }) {
  return (
    <div role="img" aria-label={label} className="flex h-4 gap-0.5 bg-raised">
      {parts.map((p, i) => p.v > 0 && <span key={p.k} title={`${p.k}: ${Math.round(p.v * 100)} poin skor`} className={`${SLOT[i]} last:rounded-r`} style={{ width: `${p.v * 100}%` }} />)}
    </div>
  );
}
