import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAsync } from '../lib/useAsync'
import { useAuth } from '../lib/auth'
import { rpcText, useLevel } from '../lib/extra'
import { POINTS_PER_SEAT } from '../lib/points'
import ShareButton from './ShareButton'
import { btnGhost, fieldCls } from './ui'

function CodeForm({ id, label, button, onSubmit }) {
  const [v, setV] = useState('')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        const r = await onSubmit(v.trim())
        setBusy(false)
        setMsg(r)
        if (r.ok) setV('')
      }}
      className="mt-3"
    >
      <label htmlFor={id} className="text-sm font-bold">{label}</label>
      <div className="mt-1 flex gap-2">
        <input id={id} value={v} onChange={(e) => setV(e.target.value.toUpperCase())} required maxLength={20} autoComplete="off" spellCheck={false} className={`${fieldCls} min-w-0 flex-1 uppercase`} />
        <button type="submit" disabled={busy} className={btnGhost}>{button}</button>
      </div>
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`mt-1 text-sm ${msg.ok ? 'text-ok' : 'text-danger'}`}>{msg.text}</p>}
    </form>
  )
}

// Level member, ajak teman, dan voucher poin di halaman profil. Tidak tampil kalau supabase-v31 belum dijalankan.
export default function MemberCards({ onPoints }) {
  const level = useLevel()
  const ref = useAsync(async () => {
    const { data, error } = await supabase.rpc('my_referral')
    return error ? null : data
  }, [])
  if (!level) return null
  const r = ref.data
  return (
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-1">
      <section aria-labelledby="level-judul" className="nb-card bg-tile-yellow p-5">
        <h2 id="level-judul" className="font-display text-xl font-extrabold tracking-tight">Member {level.name}</h2>
        <p className="mt-1 text-sm">
          <strong className="tnum">{level.tickets}</strong> tiket dalam 12 bulan terakhir. Kamu dapat <strong className="tnum">{POINTS_PER_SEAT + level.bonus} poin</strong> per kursi.
        </p>
        {level.next && (
          <>
            <div role="img" aria-label={`${level.tickets} dari ${level.next} tiket`} className="mt-3 h-3 overflow-hidden rounded-full border-2 border-edge bg-panel">
              <div className="h-full bg-accent" style={{ width: `${Math.min(100, (level.tickets / level.next) * 100)}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-ink-2">{level.next - level.tickets} tiket lagi menuju {level.next === 10 ? 'Perak (12 poin per kursi)' : 'Emas (15 poin per kursi)'}.</p>
          </>
        )}
        <CodeForm
          id="voucher"
          label="Punya kode voucher poin?"
          button="Tukar"
          onSubmit={async (code) => {
            const { data, error } = await supabase.rpc('redeem_voucher', { p_code: code })
            if (error) return { ok: false, text: rpcText(error) }
            onPoints()
            return { ok: true, text: `${data} poin masuk ke akunmu.` }
          }}
        />
      </section>
      {r && (
        <section aria-labelledby="ajak-judul" className="nb-card bg-tile-green p-5">
          <h2 id="ajak-judul" className="font-display text-xl font-extrabold tracking-tight">Ajak teman</h2>
          <p className="mt-1 text-sm">Kamu dan temanmu masing-masing dapat 50 poin setelah tiket pertamanya dipakai menonton. Berlaku untuk 10 teman pertama.</p>
          <p className="mt-3 flex flex-wrap items-center gap-3">
            <strong className="tnum font-display text-2xl tracking-wide">{r.code}</strong>
            <ShareButton title="KursiKu" text={`Pesan tiket bioskop di KursiKu. Daftar, lalu masukkan kode ${r.code} di halaman Profil untuk dapat 50 poin:`} url="/daftar" />
          </p>
          <p className="mt-2 text-xs text-ink-2">{r.joined} teman memakai kodemu, {r.rewarded} sudah menonton.</p>
          {r.can_use && (
            <CodeForm
              id="kode-ajakan"
              label="Diajak teman? Masukkan kodenya"
              button="Pakai"
              onSubmit={async (code) => {
                const { error } = await supabase.rpc('use_referral', { p_code: code })
                if (error) return { ok: false, text: rpcText(error) }
                ref.reload()
                return { ok: true, text: 'Kode tersimpan.' }
              }}
            />
          )}
        </section>
      )}
    </div>
  )
}

export function DeleteAccount({ avatarPath }) {
  const { signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const [word, setWord] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  async function run(e) {
    e.preventDefault()
    setBusy(true)
    setMsg('')
    const { error } = await supabase.rpc('delete_my_account')
    if (error) {
      setBusy(false)
      setMsg(rpcText(error))
      return
    }
    // sesi masih berlaku sebentar setelah akun terhapus: pakai untuk menghapus foto, lalu keluar
    await supabase.storage.from('avatars').remove([avatarPath]).catch(() => {})
    await supabase.auth.signOut({ scope: 'local' }).catch(() => signOut())
    window.location.assign('/')
  }
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 items-center text-sm text-danger underline">Hapus akun</button>
  return (
    <form onSubmit={run} className="w-full rounded-2xl border-2 border-danger-line bg-danger-bg p-4 text-sm">
      <p className="font-bold text-danger">Hapus akun secara permanen?</p>
      <p className="mt-1">Data diri, poin, ulasan, dan favoritmu hilang dan tidak bisa dikembalikan. Pesanan lama tetap tersimpan tanpa namamu.</p>
      <label htmlFor="ketik-hapus" className="mt-3 block font-bold">Ketik HAPUS untuk melanjutkan</label>
      <input id="ketik-hapus" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" className={`${fieldCls} mt-1 max-w-xs`} />
      {msg && <p role="alert" className="mt-2 font-bold text-danger">{msg}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="submit" disabled={busy || word !== 'HAPUS'} className="min-h-11 rounded-xl border-2 border-danger-line px-4 font-bold text-danger disabled:opacity-40">{busy ? 'Menghapus…' : 'Hapus akun saya'}</button>
        <button type="button" onClick={() => setOpen(false)} className={btnGhost}>Batal</button>
      </div>
    </form>
  )
}
