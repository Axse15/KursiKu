import { useState } from 'react'
import { btnGhost } from './ui'

// Membuka menu bagikan bawaan HP; di browser yang tidak mendukung, teks dan tautannya disalin.
export default function ShareButton({ title, text, url, label = 'Bagikan', className = btnGhost }) {
  const [msg, setMsg] = useState('')
  async function share() {
    const link = new URL(url, window.location.origin).href
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url: link })
        return
      } catch (e) {
        if (e.name === 'AbortError') return // pengguna menutup menu bagikan
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${link}`)
      setMsg('Tautan tersalin')
    } catch {
      setMsg('Gagal menyalin')
    }
    setTimeout(() => setMsg(''), 2500)
  }
  return (
    <button type="button" onClick={share} className={className}>
      <span aria-live="polite">{msg || label}</span>
    </button>
  )
}
