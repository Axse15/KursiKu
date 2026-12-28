import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAsync } from '../lib/useAsync'
import { useAuth } from '../lib/auth'
import { isMissing } from '../lib/extra'
import { SectionTitle, btnGhost, btnPrimary, fieldCls } from './ui'

const ERR = {
  review_not_watched: 'Ulasan hanya bisa ditulis setelah kamu menonton film ini dengan tiket KursiKu.',
  account_blocked: 'Akunmu sedang dibatasi, jadi belum bisa menulis ulasan.',
}
const WORDS = ['', 'Buruk', 'Kurang', 'Cukup', 'Bagus', 'Bagus sekali']
const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n)
const day = (iso) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(new Date(iso))

function Form({ movieId, mine, onDone, onCancel }) {
  const [rating, setRating] = useState(mine?.rating || 0)
  const [body, setBody] = useState(mine?.body || '')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  async function run(name, args) {
    setBusy(true)
    setMsg('')
    const { error } = await supabase.rpc(name, args)
    setBusy(false)
    if (error) setMsg(Object.entries(ERR).find(([k]) => error.message.includes(k))?.[1] || 'Ulasan gagal disimpan. Coba lagi.')
    else onDone()
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!rating) return setMsg('Pilih jumlah bintang dulu.')
        run('save_review', { p_movie: String(movieId), p_rating: rating, p_body: body })
      }}
      className="nb-card space-y-3 p-4"
    >
      <fieldset>
        <legend className="text-sm font-bold">Nilaimu</legend>
        <div className="mt-1 flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="grid size-11 cursor-pointer place-items-center rounded-lg text-3xl leading-none text-accent-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent-ink">
              <input type="radio" name="bintang" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" aria-label={`${n} bintang, ${WORDS[n]}`} />
              <span aria-hidden="true">{n <= rating ? '★' : '☆'}</span>
            </label>
          ))}
          <span className="ml-2 text-sm text-ink-2">{WORDS[rating]}</span>
        </div>
      </fieldset>
      <div>
        <label htmlFor="isi-ulasan" className="text-sm font-bold">Ulasan (opsional)</label>
        <textarea id="isi-ulasan" value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={500} placeholder="Ceritakan tanpa spoiler" className={`${fieldCls} mt-1`} />
        <p className="tnum text-xs text-muted">{body.length}/500</p>
      </div>
      {msg && <p role="alert" className="text-sm font-bold text-danger">{msg}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className={btnPrimary}>{busy ? 'Menyimpan…' : 'Simpan ulasan'}</button>
        <button type="button" onClick={onCancel} className={btnGhost}>Batal</button>
        {mine && (
          <button type="button" disabled={busy} onClick={() => run('delete_review', { p_movie: String(movieId) })} className={btnGhost}>Hapus ulasan</button>
        )}
      </div>
    </form>
  )
}

export default function Reviews({ movieId }) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const { data, error, reload } = useAsync(async () => {
    const r = await supabase.rpc('movie_reviews_for', { p_movie: String(movieId) })
    if (r.error) {
      if (isMissing(r.error)) return null
      throw r.error
    }
    return r.data
  }, [movieId, user?.id])
  if (error || !data) return null
  return (
    <section aria-labelledby="ulasan-judul">
      <SectionTitle id="ulasan-judul" sub={data.count > 0 ? `★ ${Number(data.avg).toFixed(1)} dari ${data.count} penonton KursiKu` : 'Hanya dari penonton yang membeli tiketnya di KursiKu.'}>
        Ulasan penonton
      </SectionTitle>
      {data.can_review && !open && (
        <button type="button" onClick={() => setOpen(true)} className={`${btnGhost} mb-4`}>{data.mine ? 'Ubah ulasanmu' : 'Tulis ulasan'}</button>
      )}
      {open && (
        <div className="mb-4">
          <Form movieId={movieId} mine={data.mine} onCancel={() => setOpen(false)} onDone={() => { setOpen(false); reload() }} />
        </div>
      )}
      {data.items.length === 0 ? (
        <p className="nb-flat p-4 text-sm text-ink-2">Belum ada ulasan. {!data.can_review && 'Setelah menonton, kamu bisa menulis yang pertama di sini.'}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.items.map((r, i) => (
            <li key={i} className="nb-flat p-4">
              <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-bold">{r.name}</span>
                <span className="text-xs text-muted">{day(r.updated_at)}</span>
              </p>
              <p role="img" aria-label={`${r.rating} dari 5 bintang`} className="text-accent-ink">{stars(r.rating)}</p>
              {r.body && <p className="mt-1 whitespace-pre-line break-words text-sm text-ink-2">{r.body}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
