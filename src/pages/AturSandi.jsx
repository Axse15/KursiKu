import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import AuthShell from '../components/AuthShell'
import PasswordField from '../components/PasswordField'
import { btnPrimary, Skeleton } from '../components/ui'
import { passwordProblem } from './Register'

// Halaman tujuan tautan atur ulang di email. Supabase menukar kode di alamat dengan sesi sementara,
// jadi di sini cukup memeriksa ada sesi atau tidak, lalu menyimpan kata sandi baru.
export default function AturSandi() {
  const { user, loading, updatePassword } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  if (loading) return <Skeleton className="mx-auto h-72 max-w-xl" />

  if (!user && !done) {
    return (
      <AuthShell title="Tautan tidak berlaku" sub="Tautannya sudah kedaluwarsa, sudah dipakai, atau dibuka di browser yang berbeda.">
        <p className="text-sm text-ink-2">Minta tautan baru, lalu buka lewat browser yang sama dengan tempat kamu memintanya.</p>
        <Link to="/lupa-sandi" className={`${btnPrimary} mt-5 inline-flex`}>
          Minta tautan baru
        </Link>
      </AuthShell>
    )
  }

  async function onSubmit(e) {
    e.preventDefault()
    const problem = passwordProblem(password, user?.email)
    if (problem) return setError(problem)
    if (password !== again) return setError('Konfirmasi kata sandi tidak sama.')
    setError('')
    setBusy(true)
    const res = await updatePassword(password)
    setBusy(false)
    if (res.error) return setError(res.error)
    setDone(true)
  }

  if (done) {
    return (
      <AuthShell title="Kata sandi diganti" sub="Mulai sekarang masuk dengan kata sandi yang baru.">
        <p role="status" className="rounded-xl border-2 border-edge bg-tile-green p-4 text-sm">
          Berhasil. Kamu sudah masuk dengan kata sandi baru.
        </p>
        <button type="button" onClick={() => navigate('/', { replace: true })} className={`${btnPrimary} mt-5`}>
          Ke beranda
        </button>
      </AuthShell>
    )
  }

  const describedBy = error ? 'atur-error' : undefined
  return (
    <AuthShell title="Buat kata sandi baru" sub={user?.email ? `Untuk akun ${user.email}` : undefined}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <PasswordField
          id="sandi-baru"
          label="Kata sandi baru"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          describedBy={describedBy}
          hint="Minimal 8 karakter, campuran huruf dan angka."
        />
        <PasswordField
          id="sandi-baru-ulang"
          label="Ulangi kata sandi baru"
          value={again}
          onChange={setAgain}
          autoComplete="new-password"
          describedBy={describedBy}
        />

        {error && (
          <p id="atur-error" role="alert" className="rounded-xl border-2 border-danger-line bg-danger-bg p-3 text-sm text-danger">
            {error}
          </p>
        )}

        <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
          {busy ? 'Menyimpan…' : 'Simpan kata sandi'}
        </button>
      </form>
    </AuthShell>
  )
}
