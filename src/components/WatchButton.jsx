import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { rememberReturn } from '../lib/auth'
import { useWatch } from '../lib/extra'

// soon = film belum rilis: tombolnya "Ingatkan saya". Selain itu "Favorit". Keduanya memakai daftar yang sama.
export default function WatchButton({ movieId, soon, className }) {
  const watch = useWatch()
  const navigate = useNavigate()
  const [failed, setFailed] = useState(false)
  if (!watch.available) return null
  const on = watch.has(movieId)
  async function click() {
    if (!watch.user) {
      rememberReturn()
      navigate('/masuk')
      return
    }
    setFailed(!(await watch.toggle(movieId)))
  }
  const label = soon ? (on ? '✓ Akan diingatkan' : 'Ingatkan saya') : on ? '♥ Favorit' : '♡ Favorit'
  return (
    <button type="button" onClick={click} aria-pressed={on} disabled={!!watch.user && !watch.rows} className={className}>
      <span aria-live="polite">{failed ? 'Gagal, coba lagi' : label}</span>
    </button>
  )
}
