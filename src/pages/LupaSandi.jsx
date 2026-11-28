import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import AuthShell from '../components/AuthShell'
import { btnPrimary, fieldCls } from '../components/ui'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

// Minta tautan atur ulang kata sandi. Pesan sukses sengaja sama untuk email terdaftar maupun tidak,
// supaya orang lain tidak bisa memakai halaman ini untuk menebak email mana yang punya akun.
export default function LupaSandi() {
  const { requestReset } = useAuth()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sentTo, setSentTo] = useState('')

  async function onSubmit(e) {
    e.preventDefault()
    if (!EMAIL_RE.test(email.trim())) return setError('Isi email dengan format yang benar, contoh: nama@email.com.')
    setError('')
    setBusy(true)
    const res = await requestReset(email)
    setBusy(false)
    if (res.error) return setError(res.error)
    setSentTo(email.trim())
  }

  if (sentTo) {
    return (
      <AuthShell title="Cek emailmu" sub="Tautan atur ulang kata sandi sudah dikirim.">
        <p role="status" className="rounded-xl border-2 border-edge bg-tile-green p-4 text-sm">
          Kalau <strong className="break-all">{sentTo}</strong> terdaftar di KursiKu, kami mengirim tautan untuk membuat kata sandi baru.
          Buka tautannya di browser yang sama dengan yang kamu pakai sekarang.
        </p>
        <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-ink-2">
          <li>Belum masuk? Cek juga folder spam atau promosi.</li>
          <li>Email bisa terlambat beberapa menit. Jangan minta berkali-kali, ada batas kirim per jam.</li>
          <li>Kalau kamu mendaftar dengan Google, tidak ada kata sandi untuk diatur. Masuk saja dengan tombol Google.</li>
        </ul>
        <Link to="/masuk" className="mt-5 inline-flex min-h-11 items-center font-bold text-accent-ink underline">
          Kembali ke halaman masuk
        </Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Lupa kata sandi" sub="Isi emailmu, nanti kami kirim tautan untuk membuat kata sandi baru.">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="email-lupa" className="block text-sm font-semibold text-ink-2">
            Email
          </label>
          <input
            id="email-lupa"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-describedby={error ? 'lupa-error' : undefined}
            className={`mt-1 ${fieldCls}`}
          />
        </div>

        {error && (
          <p id="lupa-error" role="alert" className="rounded-xl border-2 border-danger-line bg-danger-bg p-3 text-sm text-danger">
            {error}
          </p>
        )}

        <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
          {busy ? 'Mengirim…' : 'Kirim tautan'}
        </button>
      </form>

      <Link to="/masuk" className="mt-4 inline-flex min-h-11 items-center text-sm font-bold text-accent-ink underline">
        Kembali ke halaman masuk
      </Link>
    </AuthShell>
  )
}
