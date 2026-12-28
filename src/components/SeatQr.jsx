import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { supabase } from '../lib/supabase'
import { sortSeats } from '../lib/seats'
import ShareButton from './ShareButton'
import { btnGhost } from './ui'

// QR terpisah untuk tiap kursi, supaya rombongan tidak harus masuk bersamaan. Hanya untuk pemilik pesanan.
export default function SeatQr({ code, title }) {
  const [tokens, setTokens] = useState(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  async function open() {
    setBusy(true)
    const { data, error } = await supabase.rpc('seat_tokens_for', { p_code: code })
    setBusy(false)
    if (error) setMsg(/order_not_found/.test(error.message) ? 'Masuk dengan akun yang membeli tiket ini untuk membaginya.' : 'QR per orang belum bisa dibuat. Coba lagi nanti.')
    else setTokens(data)
  }
  return (
    <section aria-labelledby="qr-orang" className="nb-flat flex h-full flex-col items-start p-4 sm:p-5 print:hidden">
      <h2 id="qr-orang" className="font-display text-lg font-extrabold tracking-tight">QR per orang</h2>
      <p className="mt-1 text-sm text-ink-2">Datang tidak bersamaan? Kirim tiket satu kursi ke tiap teman. Mereka tidak perlu punya akun, dan tidak bisa melihat pesananmu yang lain.</p>
      {!tokens && <button type="button" onClick={open} disabled={busy} className={`${btnGhost} mt-4`}>{busy ? 'Menyiapkan…' : 'Buat QR per orang'}</button>}
      {msg && <p role="alert" className="mt-2 text-sm font-bold text-danger">{msg}</p>}
      {tokens && (
        <ul className="mt-4 grid w-full grid-cols-2 gap-3">
          {sortSeats(Object.keys(tokens)).map((seat) => (
            <li key={seat} className="nb-card flex flex-col items-center gap-2 p-3 text-center">
              <p className="font-display text-lg font-extrabold tracking-tight">Kursi {seat}</p>
              <span className={`rounded-lg bg-white p-2 ${tokens[seat].used ? 'opacity-30' : ''}`}><QRCodeSVG value={tokens[seat].token} size={104} title={`QR kursi ${seat}`} /></span>
              {tokens[seat].used ? <p className="text-sm font-bold text-muted">Sudah masuk</p> : (
                <ShareButton label="Kirim" title={title} text={`Tiketmu untuk ${title}, kursi ${seat}. Tunjukkan QR di tautan ini di pintu masuk:`} url={`/t/${tokens[seat].token}`} />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
