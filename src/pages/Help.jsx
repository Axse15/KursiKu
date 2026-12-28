import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAsync } from '../lib/useAsync'
import { rememberReturn, useAuth } from '../lib/auth'
import { fmtWhen } from '../lib/config'
import { HELP_CATEGORIES, HELP_STATUS, helpText, isMissing } from '../lib/extra'
import { SITE } from '../lib/site'
import PageHead from '../components/PageHead'
import { Chip, Empty, ErrorBox, Skeleton, btnGhost, btnPrimary, fieldCls } from '../components/ui'

const CODE_OK = /^KSK-[A-Z0-9]{6}$/

function NewReport({ code, onSent }) {
  const [f, setF] = useState({ cat: 'pesanan', code, body: '' })
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function send(e) {
    e.preventDefault()
    setBusy(true)
    const { error } = await supabase.rpc('help_create', { p_category: f.cat, p_code: f.code || null, p_body: f.body })
    setBusy(false)
    if (error) return setMsg({ ok: false, text: helpText(error) })
    setF({ cat: 'pesanan', code: '', body: '' })
    setMsg({ ok: true, text: 'Laporan terkirim. Balasannya muncul di halaman ini.' })
    onSent()
  }
  return (
    <form onSubmit={send} className="nb-card space-y-4 p-5">
      <h2 className="font-display text-xl font-extrabold">Tulis laporan</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-bold">Tentang
          <select value={f.cat} onChange={set('cat')} className={`${fieldCls} mt-1 font-normal`}>
            {Object.entries(HELP_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="text-sm font-bold">Kode pesanan (opsional)
          <input value={f.code} onChange={set('code')} placeholder="KSK-" maxLength={10} autoComplete="off" spellCheck={false} className={`${fieldCls} mt-1 font-normal uppercase`} />
        </label>
      </div>
      <label className="block text-sm font-bold">Ceritakan kendalanya
        <textarea value={f.body} onChange={set('body')} required minLength={5} maxLength={1000} rows={4} className={`${fieldCls} mt-1 font-normal`} />
      </label>
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-sm font-bold ${msg.ok ? 'text-ok' : 'text-danger'}`}>{msg.text}</p>}
      <button type="submit" disabled={busy || f.body.trim().length < 5} className={btnPrimary}>{busy ? 'Mengirim…' : 'Kirim laporan'}</button>
    </form>
  )
}

function Thread({ t, onChange }) {
  const [body, setBody] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  async function reply(e) {
    e.preventDefault()
    setBusy(true)
    const { error } = await supabase.rpc('help_reply', { p_id: t.id, p_body: body })
    setBusy(false)
    if (error) return setMsg(helpText(error))
    setBody('')
    setMsg('')
    onChange()
  }
  return (
    <details open={t.status !== 'closed'} className="nb-flat p-4">
      <summary className="cursor-pointer">
        <span className="font-bold">{HELP_CATEGORIES[t.category]}{t.booking_code && ` · ${t.booking_code}`}</span>{' '}
        <Chip tone={t.status === 'answered' ? 'green' : 'plain'}>{HELP_STATUS[t.status]}</Chip>
      </summary>
      <ul className="mt-3 space-y-2">
        {t.messages.map((m, i) => (
          <li key={i} className={`max-w-[88%] rounded-xl border-2 border-edge p-3 text-sm ${m.admin ? 'bg-tile-green' : 'ml-auto bg-panel'}`}>
            <p className="text-xs font-bold text-ink-2">{m.admin ? 'KursiKu' : 'Kamu'} · {fmtWhen(m.at)}</p>
            <p className="mt-1 whitespace-pre-line break-words">{m.body}</p>
          </li>
        ))}
      </ul>
      {t.status !== 'closed' && (
        <form onSubmit={reply} className="mt-3 flex flex-wrap gap-2">
          <input aria-label="Tulis balasan" value={body} onChange={(e) => setBody(e.target.value)} minLength={5} maxLength={1000} required placeholder="Tulis balasan" className={`${fieldCls} min-w-0 flex-1`} />
          <button type="submit" disabled={busy || body.trim().length < 5} className={btnGhost}>Kirim</button>
        </form>
      )}
      {msg && <p role="alert" className="mt-2 text-sm font-bold text-danger">{msg}</p>}
    </details>
  )
}

export default function Help() {
  const { user, loading: authLoading } = useAuth()
  const [params] = useSearchParams()
  const asked = (params.get('kode') || '').toUpperCase()
  const { data, error, reload } = useAsync(async () => {
    if (!user) return null
    const r = await supabase.rpc('help_mine')
    if (r.error) {
      if (isMissing(r.error)) return []
      throw r.error
    }
    return r.data
  }, [user?.id])
  useEffect(() => {
    if (data?.some((t) => t.unread)) supabase.rpc('help_seen').then(() => window.dispatchEvent(new Event('kursiku:help-seen')), () => {})
  }, [data])

  return (
    <div className="space-y-6">
      <PageHead id="bantuan-judul" title="Pusat bantuan" tone="blue" sub="Ada kendala atau saran? Tulis di sini, tim KursiKu membalasnya di halaman ini." />
      <p className="text-sm">
        Jawaban cepat ada di <Link to="/faq" className="font-bold text-accent-ink underline">Pertanyaan umum</Link>. Kode dan QR tiketmu ada di <Link to="/riwayat" className="font-bold text-accent-ink underline">Riwayat pesanan</Link>.
        {SITE.email && <> Bisa juga lewat email <a href={`mailto:${SITE.email}`} className="font-bold text-accent-ink underline">{SITE.email}</a>.</>}
      </p>
      {authLoading ? <Skeleton className="h-60" /> : !user ? (
        <Empty title="Masuk untuk menulis laporan">
          Supaya balasannya bisa sampai ke kamu.<br />
          <Link to="/masuk" onClick={rememberReturn} className={`${btnPrimary} mt-3`}>Masuk</Link>
        </Empty>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <NewReport code={CODE_OK.test(asked) ? asked : ''} onSent={reload} />
          <section aria-labelledby="laporanmu">
            <h2 id="laporanmu" className="mb-3 font-display text-xl font-extrabold">Laporanmu</h2>
            {error && <ErrorBox message={error} onRetry={reload} />}
            {data?.length === 0 && <p className="rounded-xl border-2 border-dashed border-line-strong p-5 text-sm text-muted">Belum ada laporan. Balasan dari tim KursiKu muncul di sini.</p>}
            {data?.length > 0 && <div className="space-y-3">{data.map((t) => <Thread key={t.id} t={t} onChange={reload} />)}</div>}
          </section>
        </div>
      )}
    </div>
  )
}
