import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { supabase, unwrap } from '../lib/supabase'
import { useAsync } from '../lib/useAsync'
import { MAX_SEATS, cinemaLabel, fmtDate, fmtTime, rupiah } from '../lib/config'
import { firstName, rememberReturn, useAuth } from '../lib/auth'
import { useProfile } from '../lib/profile'
import { VALID_SEAT, seatPrice, sortSeats } from '../lib/seats'
import { kelasBioskop, kelasKursi, paketLengkap, studioLabel } from '../lib/kursi'
import { classCinema, saveBookingVenue, venueFromParams } from '../lib/venue'
import { makeCode, saveCode } from '../lib/booking'
import { applyPromo, normalizeCode } from '../lib/promo'
import { dealPercent } from '../lib/deals'
import { MIN_REDEEM, POINT_VALUE, maxRedeem, pointsEarned, pointsToRupiah } from '../lib/points'
import { usePoints } from '../lib/usePoints'
import { BANKS, METHODS, newPayment } from '../lib/payment'
import PaymentPanel from '../components/PaymentPanel'
import { Empty, ErrorBox, Skeleton, btnGhost, btnPrimary, fieldCls, pageTitleCls } from '../components/ui'
import { SITE } from '../lib/site'
import { holdSeats, loadSnacks, releaseSeats, saveMeta, useLevel } from '../lib/extra'
import SnackPicker from '../components/SnackPicker'
import SnackArt from '../components/SnackArt'
import OrderHead, { FlowSteps, MOVIE_ART } from '../components/OrderHead'
import { fmtCountdown } from '../lib/payment'

// Kotak tukar poin di checkout. pts = null saat memuat atau kalau fungsi my_points belum ada (supabase-v10.sql belum dijalankan).
function PointsBox({ pts, balance, maxPts, pointsUsed, wanted, onChange }) {
  const on = pointsUsed > 0
  let note
  if (!pts) note = 'Saldo poin belum bisa dimuat.'
  else if (balance < MIN_REDEEM) note = `Saldo ${balance} poin. Poin bisa ditukar mulai ${MIN_REDEEM} poin (${rupiah(pointsToRupiah(MIN_REDEEM))}).`
  else if (maxPts === 0) note = 'Total pesanan ini terlalu kecil untuk menukar poin (poin menutup maksimal 50% tagihan).'
  else note = `Saldo ${balance} poin. Maksimal ${maxPts} poin (${rupiah(pointsToRupiah(maxPts))}) untuk pesanan ini.`

  return (
    <div>
      <label className={`flex min-h-11 items-center gap-3 rounded-xl border-2 border-edge bg-panel px-3 text-sm font-bold has-[:checked]:bg-tile-lilac ${maxPts > 0 ? '' : 'opacity-60'}`}>
        <input
          type="checkbox"
          checked={on}
          disabled={maxPts === 0}
          onChange={(e) => onChange(e.target.checked ? maxPts : 0)}
          className="size-4 accent-[var(--color-accent-ink)]"
        />
        Pakai poin
      </label>
      <p className="mt-1.5 text-xs text-muted">{note}</p>
      {on && maxPts > MIN_REDEEM && (
        <div className="mt-3">
          <label htmlFor="poin-pakai" className="flex justify-between text-sm font-semibold text-ink-2">
            <span>Poin dipakai</span>
            <span className="tnum">
              {pointsUsed} poin = −{rupiah(pointsToRupiah(pointsUsed))}
            </span>
          </label>
          <input
            id="poin-pakai"
            type="range"
            min={MIN_REDEEM}
            max={maxPts}
            step={10}
            value={Math.min(Math.max(wanted, MIN_REDEEM), maxPts)}
            onChange={(e) => onChange(Number(e.target.value))}
            className="mt-1 h-7 w-full cursor-pointer accent-[var(--color-accent-ink)]"
          />
        </div>
      )}
      <p className="mt-1 text-xs text-muted">1 poin = {rupiah(POINT_VALUE)}.</p>
    </div>
  )
}

// Sisa waktu kursi ditahan. Habis = kursi dilepas; pembeli bisa menahannya lagi kalau belum diambil orang lain.
function HoldNote({ until, onExpire }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const left = until - now
  if (left > 0)
    return (
      <p className="nb-flat bg-tile-green p-3 text-sm">
        Kursimu ditahan <strong className="tnum">{fmtCountdown(left)}</strong> lagi. Selama itu orang lain tidak bisa mengambilnya.
      </p>
    )
  return (
    <p role="alert" className="rounded-xl border-2 border-warn-line bg-warn-bg p-3 text-sm">
      Waktu tahan kursi habis.{' '}
      <button type="button" onClick={onExpire} className="font-bold underline">Tahan lagi</button>
    </p>
  )
}

export default function Checkout() {
  const { showtimeId } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const venue = venueFromParams(params) // bioskop sungguhan pilihan dari halaman film (kalau ada)

  const seats = useMemo(
    () => sortSeats([...new Set((params.get('seats') || '').split(',').filter(Boolean))]),
    [params]
  )
  const seatsValid = seats.length > 0 && seats.length <= MAX_SEATS && seats.every((s) => VALID_SEAT.test(s))

  const { data: showtime, loading, error, reload } = useAsync(
    async () =>
      unwrap(await supabase.from('showtimes').select(`*, movies(${MOVIE_ART}), cinemas(name, city)`).eq('id', showtimeId).maybeSingle()),
    [showtimeId]
  )

  const { user, loading: authLoading, authError } = useAuth()
  const { profile } = useProfile()
  // null = belum diketik, jadi nama otomatis: nama panggilan di profil, lalu nama depan dari nama lengkap di profil, lalu nama depan akunmu
  const [typed, setTyped] = useState(null)
  const name = typed ?? (user ? (profile?.nickname || (profile?.full_name || '').trim().split(/\s+/)[0] || firstName(user)).slice(0, 30) : '')
  const [methodId, setMethodId] = useState(METHODS[0].id)
  const method = METHODS.find((m) => m.id === methodId) || METHODS[0]
  const [step, setStep] = useState('form') // 'form' = isi data, 'pay' = tampilan QR / virtual account
  const [payment, setPayment] = useState(null)
  const [paying, setPaying] = useState(false)
  const [formError, setFormError] = useState('')
  const [conflict, setConflict] = useState(false)

  // kode promo: promoInput = isi kolom, promo = promo yang sudah diterima
  const [promoInput, setPromoInput] = useState('')
  const [promo, setPromo] = useState(null)
  const [promoMsg, setPromoMsg] = useState(null) // { ok, text }
  const [promoBusy, setPromoBusy] = useState(false)

  // poin: ptsWanted = yang diminta pembeli; yang benar-benar dipakai dibatasi saldo dan 50% tagihan (lihat pointsUsed di bawah)
  const { data: pts, reload: reloadPoints } = usePoints()
  const [ptsWanted, setPtsWanted] = useState(0)
  const earned = pointsEarned(seats.length) + seats.length * (useLevel()?.bonus || 0) // bonus level member

  // makanan dan minuman (supabase-v26); menu kosong = bagiannya tidak tampil
  const { data: menu } = useAsync(loadSnacks, [])
  const [snackQty, setSnackQty] = useState({})

  // Kursi ditahan 10 menit sejak halaman ini terbuka (supabase-v25). heldUntil null = fitur belum ada di database.
  const [heldUntil, setHeldUntil] = useState(null)
  const [blocked, setBlocked] = useState(false)
  const seatKey = seats.join(',')
  async function hold() {
    const r = await holdSeats(showtimeId, seats, venue?.key)
    if (!r.error) {
      setHeldUntil(r.until)
      return true
    }
    if (/seat_held|seat_taken|seat_closed/.test(r.error)) setConflict(true)
    else if (/account_blocked/.test(r.error)) setBlocked(true)
    else setFormError('Kursi belum bisa ditahan. Periksa koneksi internetmu lalu coba lagi.')
    return false
  }
  useEffect(() => {
    if (user?.id && seatsValid) hold()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, showtimeId, seatKey])

  if (blocked)
    return (
      <Empty title="Akunmu sedang dibatasi">
        Akun ini belum bisa memesan tiket. Tiket yang sudah kamu beli tetap berlaku.
      </Empty>
    )
  if (error) return <ErrorBox message={error} onRetry={reload} />
  if (loading && !showtime) return <Skeleton className="h-72" />
  // paket kursi (mis. Sweetbox) harus utuh; alamat yang diubah manual dan memotong paket ditolak
  if (!showtime || !seatsValid || !paketLengkap(kelasBioskop(classCinema(venue, showtime.cinemas), showtime.studio), seats)) {
    return (
      <Empty title="Pesanan tidak valid">
        <Link to="/" className="font-semibold text-accent-ink underline">Mulai dari beranda</Link>
      </Empty>
    )
  }

  // diskon film harian (deals.js) dipotong lebih dulu; kode promo dihitung dari harga setelah diskon film
  const pct = dealPercent(showtime.movie_id, showtime.starts_at)
  const base = seats.reduce((sum, c) => sum + seatPrice(c, showtime), 0)
  const subtotal = seats.reduce((sum, c) => sum + seatPrice(c, showtime, pct), 0)
  const dealDiscount = base - subtotal
  const ctx = { subtotal, seatCount: seats.length, startsAt: showtime.starts_at }
  const priced = promo ? applyPromo(promo, ctx) : null
  const discount = priced?.ok ? priced.discount : 0
  const afterPromo = subtotal - discount

  // Poin ditukar dari sisa tagihan setelah diskon film dan promo. Batasnya ikut menyusut kalau promo dipasang.
  const balance = pts?.balance ?? 0
  const maxPts = maxRedeem(balance, afterPromo)
  const pointsUsed = ptsWanted >= MIN_REDEEM && maxPts > 0 ? Math.min(ptsWanted, maxPts) : 0
  const pointsDiscount = pointsToRupiah(pointsUsed)
  const snackItems = (menu || []).filter((s) => snackQty[s.id] > 0).map((s) => ({ ...s, qty: snackQty[s.id] }))
  const snackTotal = snackItems.reduce((n, s) => n + s.price * s.qty, 0)
  const total = afterPromo - pointsDiscount + snackTotal

  async function applyCode() {
    const code = normalizeCode(promoInput)
    if (!code) {
      setPromoMsg({ ok: false, text: 'Ketik kodenya dulu.' })
      return
    }
    setPromoBusy(true)
    setPromoMsg(null)
    const { data, error: promoError } = await supabase.from('promos').select('*').eq('code', code).eq('active', true).maybeSingle()
    // Kode sekali pakai dan hanya terbuka di hari tertentu: keputusannya diambil database (promo_status, supabase-v8.sql)
    const status = data ? await supabase.rpc('promo_status', { p_code: code }) : null
    setPromoBusy(false)
    const failure = promoError || status?.error
    if (failure) {
      setPromo(null)
      setPromoMsg({ ok: false, text: 'Promo belum bisa diperiksa: ' + failure.message })
      return
    }
    const state = status?.data
    const refused =
      state === 'used'
        ? 'Kode ini sudah pernah kamu pakai. Setiap kode hanya bisa dipakai sekali per akun.'
        : state === 'closed'
          ? 'Kode ini tidak berlaku hari ini. Promo hanya terbuka di hari-hari tertentu.'
          : state === 'full'
            ? 'Kuota kode ini sudah habis.'
            : null
    if (refused) {
      setPromo(null)
      setPromoMsg({ ok: false, text: refused })
      return
    }
    const res = applyPromo(data, ctx)
    if (!res.ok) {
      setPromo(null)
      setPromoMsg({ ok: false, text: res.reason })
      return
    }
    setPromo(data)
    setPromoInput(code)
    setPromoMsg({ ok: true, text: `${data.title}: hemat ${rupiah(res.discount)}. Kode ini terpakai saat pembayaran berhasil.` })
  }

  function removePromo() {
    setPromo(null)
    setPromoInput('')
    setPromoMsg(null)
  }

  // Langkah 1: periksa isian, lalu tampilkan QR / nomor virtual account
  async function proceed(e) {
    e.preventDefault()
    if (!user) return // penjaga cadangan; tombol bayar juga tidak tampil untuk tamu
    const customer = name.trim()
    if (!customer) {
      setFormError('Isi nama panggilan dulu.')
      return
    }
    // kode sudah diketik tapi belum ditekan "Pakai": jangan diam-diam bayar tanpa potongan
    if (!promo && normalizeCode(promoInput)) {
      setFormError('Promo belum dipakai. Tekan "Pakai" dulu supaya potongannya masuk, atau kosongkan kolom kodenya.')
      document.getElementById('promo')?.focus()
      return
    }
    // syarat promo diperiksa ulang tepat sebelum bayar (mis. jam sudah lewat tengah malam)
    if (promo && !applyPromo(promo, ctx).ok) {
      setPromo(null)
      setPromoMsg(null)
      setFormError('Promo sudah tidak berlaku, total dikembalikan ke harga normal. Periksa lagi lalu bayar.')
      return
    }
    setFormError('')
    if (!(await startPayment())) return
    setStep('pay')
  }

  // kode bayar baru = kursi ditahan 10 menit lagi, supaya waktu tahan tidak habis sebelum waktu bayar
  async function startPayment() {
    if (!(await hold())) return false
    setPayment(newPayment(total))
    return true
  }

  // Langkah 2: pembayaran masuk (QRIS/e-wallet terdeteksi otomatis, transfer bank lewat tombol), pesanan disimpan
  async function confirmPaid() {
    if (!user || !payment) return
    const customer = name.trim()
    if (payment.expiresAt <= Date.now()) return // waktu bayar habis: tombol 'Buat kode baru' yang tampil
    setPaying(true)
    setFormError('')

    await new Promise((r) => setTimeout(r, 1200)) // jeda singkat saat pembayaran diproses

    const code = makeCode()
    const rows = seats.map((seat_code, i) => ({
      booking_code: code,
      showtime_id: Number(showtimeId),
      seat_code,
      customer_name: customer,
      user_id: user.id, // database menolak user_id milik orang lain, dan menolak pesanan tanpa login
      promo_code: promo ? promo.code : null,
      deal_percent: pct, // dicatat supaya total tiket tidak berubah kalau aturan diskon kelak diganti
      // poin yang ditukar dicatat di kursi pertama saja (jumlahnya dijumlahkan per kode booking). Kolom ini baru ada setelah supabase-v10.sql.
      ...(i === 0 && pointsUsed > 0 ? { points_used: pointsUsed } : {}),
    }))

    // Satu insert = satu transaksi: kalau salah satu kursi bentrok, SEMUA ditolak.
    const { error: insertError } = await supabase.from('bookings').insert(rows)

    if (insertError) {
      setPaying(false)
      if (insertError.code === '23505' || /seat_held|seat_closed/.test(insertError.message || '')) setConflict(true)
      else if (/account_blocked/.test(insertError.message || '')) setBlocked(true)
      else if (/promo_used|promo_closed|promo_quota/.test(insertError.message || '')) {
        // dijaga database: kode sudah terpakai (mis. di tab lain) atau harinya sudah lewat. Tidak ada kursi yang tersimpan.
        const used = /promo_used/.test(insertError.message)
        const habis = /promo_quota/.test(insertError.message)
        setPromo(null)
        setPromoMsg(null)
        setPromoInput('')
        setStep('form') // total berubah: kembali ke langkah isi data
        setFormError(
          (used ? 'Promo ini sudah pernah kamu pakai.' : habis ? 'Kuota promo ini baru saja habis.' : 'Promo ini sudah tidak berlaku hari ini.') +
            ' Total dikembalikan ke harga normal. Periksa lagi lalu bayar.'
        )
      } else if (/order_|deal_/.test(insertError.message || '')) {
        setStep('form')
        setFormError('Pesanan tidak bisa disimpan. Muat ulang halaman ini lalu coba lagi.')
      } else if (/points_insufficient|points_login/.test(insertError.message || '')) {
        // saldo poin ternyata kurang (mis. sudah terpakai di tab lain). Tidak ada kursi yang tersimpan.
        reloadPoints()
        setPtsWanted(0)
        setStep('form')
        setFormError('Saldo poinmu tidak cukup untuk penukaran ini. Total dikembalikan tanpa potongan poin. Periksa lagi lalu bayar.')
      } else if (insertError.code === '42501') setFormError('Sesi login kamu berakhir atau tidak sah. Masuk lagi lalu coba bayar ulang.')
      else setFormError('Gagal menyimpan pesanan: ' + insertError.message)
      return
    }

    saveCode(code)
    saveBookingVenue(code, venue) // cadangan di browser ini
    await saveMeta(code, venue) // nama bioskop pilihan ikut tersimpan di database: tampil di perangkat lain dan di panel admin
    // tiket sudah tersimpan; kalau makanannya gagal (mis. baru saja berhenti dijual), tiket tetap sah dan pembeli diberi tahu
    let snackFailed = false
    if (snackItems.length > 0) {
      const { error: snackError } = await supabase.rpc('order_snacks', { p_code: code, p_items: snackItems.map((s) => ({ id: s.id, qty: s.qty })) })
      snackFailed = !!snackError
    }
    navigate(`/tiket/${code}`, { replace: true, state: { earned, snackFailed } })
  }

  if (conflict) {
    return (
      <div role="alert" className="rounded-xl border-2 border-warn-line bg-warn-bg p-6">
        <p className="text-xl font-bold tracking-tight text-warn">Kursi baru saja diambil orang lain</p>
        <p className="mt-2 text-ink-2">Pembayaran tidak diproses. Silakan pilih kursi lain.</p>
        <Link to={`/pilih-kursi/${showtimeId}?conflict=1`} className={`${btnPrimary} mt-4`}>
          Pilih kursi lagi
        </Link>
      </div>
    )
  }

  const summary = (
    <div className="overflow-hidden nb-card">
      <OrderHead
        movie={showtime.movies}
        place={venue ? venue.name : showtime.cinemas ? cinemaLabel(showtime) : ''}
        note={venue && SITE.showBranches ? `Jadwal dan harga cabang ${cinemaLabel(showtime)}` : null}
        when={`${fmtDate(showtime.starts_at)}, ${fmtTime(showtime.starts_at)}, ${studioLabel(classCinema(venue, showtime.cinemas), showtime.studio)}`}
      />
      <div className="p-4">
        <ul className="divide-y divide-line text-sm">
          {seats.map((c) => (
            <li key={c} className="flex justify-between py-2">
              <span>Kursi {c} ({kelasKursi(classCinema(venue, showtime.cinemas), c, showtime.studio).name})</span>
              <span className="tnum">{rupiah(seatPrice(c, showtime))}</span>
            </li>
          ))}
        </ul>
        {(dealDiscount > 0 || discount > 0 || pointsDiscount > 0) && (
          <div className="tnum mt-3 space-y-1 border-t border-line pt-3 text-sm text-ok">
            {dealDiscount > 0 && (
              <p className="flex justify-between">
                <span>Diskon film {pct}%</span>
                <span>− {rupiah(dealDiscount)}</span>
              </p>
            )}
            {discount > 0 && (
              <p className="flex justify-between">
                <span>Promo {promo.code}</span>
                <span>− {rupiah(discount)}</span>
              </p>
            )}
            {pointsDiscount > 0 && (
              <p className="flex justify-between">
                <span>Poin {pointsUsed}</span>
                <span>− {rupiah(pointsDiscount)}</span>
              </p>
            )}
          </div>
        )}
        {snackItems.length > 0 && (
          <ul className="tnum mt-3 space-y-1 border-t border-line pt-3 text-sm">
            {snackItems.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2">
                  <SnackArt name={s.name} src={s.image_url} className="size-8 shrink-0 rounded-md border-2 border-edge" />
                  {s.qty}× {s.name}
                </span>
                <span>{rupiah(s.price * s.qty)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className={`mt-3 flex items-baseline justify-between ${dealDiscount > 0 || discount > 0 || pointsDiscount > 0 ? '' : 'border-t border-line pt-3'}`}>
          <span className="font-semibold">Total</span>
          <span className="tnum text-2xl font-extrabold leading-none">{rupiah(total)}</span>
        </p>
        {user && (
          <p className="mt-2 text-xs text-muted">
            Kamu akan dapat <strong className="tnum">+{earned} poin</strong> dari pesanan ini.
          </p>
        )}
      </div>
    </div>
  )

  // ---- Wajib login: tamu hanya melihat ringkasan, lalu diminta masuk dan dikembalikan ke halaman ini ----
  if (authLoading) return <Skeleton className="h-72" />
  if (!user) {
    return (
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start lg:gap-6">
        <h1 className={`${pageTitleCls} lg:col-span-2`}>Ringkasan pesanan</h1>
        {summary}
        <div role="region" aria-labelledby="gate-judul" className="rounded-xl border-2 border-warn-line bg-warn-bg p-5">
          <h2 id="gate-judul" className="text-lg font-bold tracking-tight">Masuk dulu untuk memesan</h2>
          <p className="mt-2 text-sm text-ink-2">
            Tiket hanya bisa dibeli dengan akun, supaya pesananmu tersimpan, poinnya terhitung, dan bisa dibuka lagi dari
            perangkat mana pun. Setelah masuk, kamu kembali ke halaman ini dan kursi pilihanmu tetap ada.
          </p>
          {authError && <p role="alert" className="mt-2 text-sm text-danger">Login gagal: {authError}</p>}
          <div className="mt-4 flex flex-wrap gap-3">
            <Link to="/masuk" onClick={rememberReturn} className={btnPrimary}>Masuk</Link>
            <Link to="/daftar" onClick={rememberReturn} className={btnGhost}>Daftar</Link>
            <button type="button" onClick={() => navigate(-1)} className={btnGhost}>Kembali</button>
          </div>
        </div>
      </div>
    )
  }

  const boxTitle = 'font-display text-xl font-extrabold tracking-tight'
  const payButton = (
    <button type="submit" disabled={paying} className={`${btnPrimary} w-full`}>
      {`Lanjut bayar ${rupiah(total)}`}
    </button>
  )

  return (
    <form onSubmit={proceed}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 sm:mb-6">
        <h1 className={pageTitleCls}>{step === 'pay' ? 'Pembayaran' : 'Ringkasan pesanan'}</h1>
        <FlowSteps at={1} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6">
        {step === 'pay' && payment ? (
          <PaymentPanel
            method={method}
            payment={payment}
            paying={paying}
            error={formError}
            onPaid={confirmPaid}
            onBack={() => {
              setStep('form')
              setFormError('')
            }}
            onRenew={startPayment}
          />
        ) : (
          <div className="min-w-0 space-y-5">
            {heldUntil && <HoldNote until={heldUntil} onExpire={hold} />}

            <SnackPicker menu={menu || []} qty={snackQty} onChange={setSnackQty} />

            <section aria-labelledby="potongan-judul" className="nb-card p-4 sm:p-5">
              <h2 id="potongan-judul" className={boxTitle}>Potongan harga</h2>
              <p className="mt-1 text-sm text-muted">Berlaku untuk harga tiket, tidak untuk makanan.</p>
              <div className="mt-4 grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="promo" className="mb-1.5 block text-sm font-bold">Kode promo</label>
                  <div className="flex gap-2">
                    <input
                      id="promo"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      onKeyDown={(e) => {
                        // Enter di kolom ini = "Pakai", BUKAN membayar (form ini akan mengirim pesanan kalau Enter dibiarkan)
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          if (!promo && !promoBusy) applyCode()
                        }
                      }}
                      disabled={!!promo || promoBusy}
                      maxLength={20}
                      autoCapitalize="characters"
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="Contoh: HEMAT20"
                      aria-describedby="promo-info"
                      className={`${fieldCls} min-w-0 flex-1 disabled:opacity-60`}
                    />
                    {promo ? (
                      <button type="button" onClick={removePromo} className={`${btnGhost} px-4`}>Hapus</button>
                    ) : (
                      <button type="button" onClick={applyCode} disabled={promoBusy} className={`${btnGhost} px-4`}>
                        {promoBusy ? 'Memeriksa…' : 'Pakai'}
                      </button>
                    )}
                  </div>
                  <p id="promo-info" role={promoMsg ? (promoMsg.ok ? 'status' : 'alert') : undefined} className={`mt-1.5 text-xs ${promoMsg ? (promoMsg.ok ? 'font-bold text-ok' : 'font-bold text-danger') : 'text-muted'}`}>
                    {promoMsg ? promoMsg.text : <>Lihat <Link to="/promo" className="font-bold text-accent-ink underline">promo hari ini</Link>. Satu kode sekali pakai.</>}
                  </p>
                </div>
                <div>
                  <p className="mb-1.5 text-sm font-bold">Poin</p>
                  <PointsBox pts={pts} balance={balance} maxPts={maxPts} pointsUsed={pointsUsed} wanted={ptsWanted} onChange={setPtsWanted} />
                </div>
              </div>
            </section>

            <section aria-labelledby="bayar-lewat" className="nb-card p-4 sm:p-5">
              <h2 id="bayar-lewat" className={boxTitle}>Pemesan dan cara bayar</h2>
              <div className="mt-4 max-w-sm">
                <label htmlFor="nama" className="mb-1.5 block text-sm font-bold">Nama panggilan</label>
                <input id="nama" value={name} onChange={(e) => setTyped(e.target.value)} maxLength={30} placeholder="Contoh: Dinda" className={fieldCls} />
                <p className="mt-1.5 text-xs text-muted">Tercetak di tiket. Diambil dari profilmu, boleh diganti.</p>
              </div>
              <fieldset className="mt-5">
                <legend className="mb-1.5 text-sm font-bold">Metode pembayaran</legend>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {METHODS.map((m) => (
                    <label key={m.id} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 border-edge bg-panel px-3 text-sm font-bold leading-tight has-[:checked]:bg-tile-yellow has-[:checked]:shadow-nb has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-ink">
                      <input type="radio" name="method" value={m.label} checked={methodId === m.id} onChange={() => setMethodId(m.id)} className="size-4 shrink-0 accent-[var(--color-accent-ink)]" />
                      {m.label}
                    </label>
                  ))}
                </div>
              </fieldset>
            </section>
          </div>
        )}

        {/* ringkasan dan tombol bayar: menempel di kanan pada layar lebar, di akhir halaman pada HP */}
        <div className="space-y-4 lg:sticky lg:top-24">
          {summary}
          {step === 'form' && (
            <>
              {formError && <p role="alert" className="rounded-xl border-2 border-danger-line bg-danger-bg p-3 text-sm font-bold text-danger">{formError}</p>}
              {payButton}
              <button type="button" onClick={() => { releaseSeats(); navigate(-1) }} disabled={paying} className="min-h-11 w-full text-sm font-bold underline">
                Ganti kursi
              </button>
            </>
          )}
        </div>
      </div>
    </form>
  )
}
