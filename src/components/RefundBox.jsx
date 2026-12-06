import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAsync } from '../lib/useAsync'
import { fmtDate, fmtTime } from '../lib/config'
import { btnGhost, btnPrimary, fieldCls } from './ui'

const REQUEST_ERRORS = {
  refund_too_late: 'Batas waktu pembatalan sudah lewat (2 jam sebelum film tayang).',
  refund_checked_in: 'Tiket ini sudah dipindai di pintu masuk, jadi tidak bisa dibatalkan.',
  refund_requested: 'Pembatalan untuk tiket ini sudah pernah diajukan.',
  refund_not_owner: 'Tiket ini bukan milik akunmu.',
  refund_login: 'Masuk dulu untuk membatalkan tiket.',
  'input_invalid:reason': 'Alasan harus 3 sampai 200 huruf.',
}
const reqError = (m = '') => Object.entries(REQUEST_ERRORS).find(([k]) => m.includes(k))?.[1] || 'Gagal mengajukan pembatalan: ' + m

// Status hasil permintaan, dipakai juga oleh halaman tiket yang sudah dibatalkan.
export function RefundStatus({ status, note }) {
  const text = {
    pending: 'Pembatalan sudah diajukan dan menunggu persetujuan admin.',
    approved: 'Pembatalan disetujui. Kursi sudah dibebaskan dan poin yang kamu pakai dikembalikan.',
    rejected: 'Pembatalan ditolak admin.',
  }[status]
  if (!text) return null
  return (
    <p role="status" className="rounded-xl border-2 border-edge bg-tile-lilac p-3 text-sm font-bold text-ink">
      {text}
      {status === 'rejected' && note ? ` Catatan: ${note}` : ''}
    </p>
  )
}

// Pembatalan tiket oleh pembeli: boleh sampai 2 jam sebelum tayang dan sebelum tiket dipindai. Admin yang menyetujui.
// Pembayaran di KursiKu hanya simulasi, jadi yang "kembali" adalah kursi (dibebaskan) dan poin, bukan uang sungguhan.
// Kalau supabase-v18-refund.sql belum dijalankan, bagian ini diam dan tidak tampil.
export default function RefundBox({ code }) {
  const { data, error, reload } = useAsync(async () => {
    const { data: d, error: e } = await supabase.rpc('refund_state', { p_code: code })
    if (e) throw e
    return d
  }, [code])
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  if (error || !data) return null
  if (data.why === 'requested') return <div className="mx-auto mt-6 max-w-3xl print:hidden"><RefundStatus status={data.status} note={data.note} /></div>

  const fmtDeadline = (iso) => `${fmtDate(iso)} pukul ${fmtTime(iso)}`
  if (!data.can_request) {
    const why = { too_late: 'Batas pembatalan (2 jam sebelum tayang) sudah lewat.', checked_in: 'Tiket sudah dipindai, jadi tidak bisa dibatalkan.' }[data.why]
    return why ? <p className="mx-auto mt-6 max-w-3xl text-xs text-muted print:hidden">{why}</p> : null
  }

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setMsg('')
    const { error: err } = await supabase.rpc('request_refund', { p_code: code, p_reason: reason.trim() })
    setBusy(false)
    if (err) return setMsg(reqError(err.message))
    setOpen(false)
    reload()
  }

  return (
    <section aria-labelledby="batal-judul" className="nb-flat mx-auto mt-6 max-w-3xl p-4 print:hidden">
      <h2 id="batal-judul" className="font-display text-lg font-extrabold">Batalkan tiket</h2>
      <p className="mt-1 text-sm text-ink-2">
        Bisa diajukan sampai {fmtDeadline(data.deadline)} (2 jam sebelum tayang) dan hanya kalau tiket belum dipindai. Admin yang menyetujui.
        Kursi dibebaskan dan poin yang kamu pakai dikembalikan. Pembayaran di KursiKu hanya simulasi, jadi tidak ada uang sungguhan yang dikembalikan.
      </p>
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className={`${btnGhost} mt-3`}>
          Ajukan pembatalan
        </button>
      ) : (
        <form onSubmit={submit} className="mt-3 space-y-3">
          <label htmlFor="alasan-batal" className="text-sm font-bold">Alasan pembatalan</label>
          <textarea id="alasan-batal" value={reason} onChange={(e) => setReason(e.target.value)} rows={2} minLength={3} maxLength={200} required className={`${fieldCls} mt-1`} />
          {msg && <p role="alert" className="rounded-xl border-2 border-warn-line bg-warn-bg p-3 text-sm">{msg}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy || reason.trim().length < 3} className={btnPrimary}>{busy ? 'Mengirim…' : 'Kirim pengajuan'}</button>
            <button type="button" onClick={() => setOpen(false)} className={btnGhost}>Batal</button>
          </div>
        </form>
      )}
    </section>
  )
}
