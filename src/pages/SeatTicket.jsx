import { useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { supabase, unwrap } from '../lib/supabase'
import { useAsync } from '../lib/useAsync'
import { fmtDate, fmtTime } from '../lib/config'
import { Empty, ErrorBox, Skeleton } from '../components/ui'

// Tiket satu kursi yang dikirim ke teman. Dibuka tanpa akun.
export default function SeatTicket() {
  const token = String(useParams().token || '').toUpperCase()
  const { data, loading, error, reload } = useAsync(async () => unwrap(await supabase.rpc('seat_ticket', { p_token: token })), [token])
  if (error) return <ErrorBox message={error} onRetry={reload} />
  if (loading && !data) return <Skeleton className="mx-auto h-96 max-w-sm" />
  if (!data) return <Empty title="Tiket tidak ditemukan">Tautannya salah, atau pesanannya sudah dibatalkan. Tanyakan ke temanmu yang memesan.</Empty>
  return (
    <section className="nb-card mx-auto max-w-sm overflow-hidden text-center">
      <div className="p-6">
        <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight">{data.movie}</h1>
        <p className="mt-2 font-semibold">{data.cinema}</p>
        <p className="text-sm capitalize text-muted">{fmtDate(data.starts_at)} · {fmtTime(data.starts_at)} · {data.studio}</p>
        <p className="mt-4 font-display text-4xl font-extrabold text-accent-ink">Kursi {data.seat}</p>
      </div>
      <div className="border-t-2 border-dashed border-edge bg-tile-yellow p-6">
        <span className={`inline-block rounded-xl border-2 border-edge bg-white p-3 shadow-nb ${data.used ? 'opacity-30' : ''}`}><QRCodeSVG value={token} size={176} title={`QR kursi ${data.seat}`} /></span>
        <p className="mt-3 text-sm font-bold">{data.used ? 'Tiket ini sudah dipakai masuk.' : 'Tunjukkan QR ini di pintu masuk.'}</p>
        <p className="tnum mt-1 text-xs text-ink-2">{token}</p>
      </div>
    </section>
  )
}
