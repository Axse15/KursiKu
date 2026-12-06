// Aturan promo. Semua fungsi murni (tanpa jaringan) supaya mudah diuji.
// Ini simulasi: potongan dihitung di aplikasi, tidak ada uang sungguhan.

const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const DOW = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }

// 0 = Minggu ... 6 = Sabtu, menurut waktu Jakarta
export function weekdayWib(date) {
  const d = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'Asia/Jakarta' }).format(date)
  return DOW[d]
}

const todayWib = (now) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(now)

// Hari ke-berapa dalam bulan ini (menurut WIB) dan jumlah hari bulan itu. Februari, 30, dan 31 hari ikut benar.
export function monthPositionWib(now = new Date()) {
  const [y, m, d] = todayWib(now).split('-').map(Number)
  return { day: d, daysInMonth: new Date(Date.UTC(y, m, 0)).getUTCDate() }
}

// Hari berlaku tiap bulan (promo.month_days): 1..31 = tanggal itu; -1 = hari terakhir bulan, -2 = sehari sebelumnya, dst.
// Data lama (month_end_days = N hari terakhir) dibaca sebagai -1..-N. null/kosong = tidak dibatasi tanggal.
export function monthDaysOf(p) {
  if (Array.isArray(p?.month_days) && p.month_days.length) return p.month_days.map(Number)
  const n = Number(p?.month_end_days)
  return n > 0 ? Array.from({ length: n }, (_, i) => -(i + 1)) : []
}

// Tanggal-tanggal (1..N) yang aktif di satu bulan; dipakai untuk pratinjau di form admin.
export function activeDaysIn(days, daysInMonth) {
  const out = new Set()
  for (const x of days) {
    const d = x > 0 ? x : daysInMonth + x + 1
    if (d >= 1 && d <= daysInMonth) out.add(d)
  }
  return [...out].sort((a, b) => a - b)
}

export function inMonthDays(promo, now = new Date()) {
  const days = monthDaysOf(promo)
  if (days.length === 0) return true
  const { day, daysInMonth } = monthPositionWib(now)
  return activeDaysIn(days, daysInMonth).includes(day)
}

// "tanggal 1, 15", "hari terakhir bulan", "3 hari terakhir bulan", "tanggal 15 dan hari terakhir bulan"
export function monthDaysText(days) {
  const fixed = days.filter((x) => x > 0).sort((a, b) => a - b)
  const rel = days.filter((x) => x < 0).map((x) => -x).sort((a, b) => a - b) // 1 = hari terakhir, 2 = sehari sebelumnya
  const parts = []
  if (fixed.length) parts.push(`tanggal ${fixed.join(', ')}`)
  if (rel.length) {
    const run = rel.every((x, i) => x === i + 1) // berurutan dari hari terakhir
    if (run) parts.push(rel.length === 1 ? 'hari terakhir bulan' : `${rel.length} hari terakhir bulan`)
    else for (const x of rel) parts.push(x === 1 ? 'hari terakhir bulan' : `${x - 1} hari sebelum akhir bulan`)
  }
  return parts.length > 1 ? parts.slice(0, -1).join(', ') + ' dan ' + parts[parts.length - 1] : parts[0] || ''
}

export const normalizeCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '')

// Syarat promo dalam kalimat pendek, untuk kartu promo.
export function promoTerms(p) {
  const t = []
  if (p.weekdays?.length) t.push(`Berlaku hari ${p.weekdays.map((d) => DAYS_ID[d]).join(', ')}`)
  if (monthDaysOf(p).length) t.push(`Hanya ${monthDaysText(monthDaysOf(p))}`)
  if (p.min_seats > 1) t.push(`Minimal ${p.min_seats} kursi`)
  if (p.max_discount) t.push(`Potongan maksimal Rp${p.max_discount.toLocaleString('id-ID')}`)
  if (p.valid_until) t.push(`Sampai ${p.valid_until}`)
  return t
}

/**
 * Hitung potongan.
 * @returns {{ok: true, discount: number, total: number} | {ok: false, reason: string}}
 */
export function applyPromo(promo, { subtotal, seatCount, startsAt, now = new Date() }) {
  if (!promo || !promo.active) return { ok: false, reason: 'Kode promo tidak ditemukan.' }
  if (promo.valid_until && todayWib(now) > promo.valid_until) return { ok: false, reason: 'Promo ini sudah berakhir.' }
  if (!inMonthDays(promo, now)) return { ok: false, reason: `Promo ini hanya berlaku di ${monthDaysText(monthDaysOf(promo))}.` }
  if (seatCount < promo.min_seats) return { ok: false, reason: `Promo ini butuh minimal ${promo.min_seats} kursi.` }
  if (promo.weekdays?.length && !promo.weekdays.includes(weekdayWib(new Date(startsAt)))) {
    return { ok: false, reason: `Promo ini hanya untuk jadwal hari ${promo.weekdays.map((d) => DAYS_ID[d]).join(', ')}.` }
  }
  const discount = discountOf(promo, subtotal)
  return { ok: true, discount, total: subtotal - discount }
}

// Besar potongan untuk subtotal tertentu, tanpa memeriksa syarat (dipakai untuk tiket yang sudah dibeli,
// yang syaratnya sudah terpenuhi saat itu).
export function discountOf(promo, subtotal) {
  if (!promo) return 0
  let d = Math.floor((subtotal * promo.percent_off) / 100)
  if (promo.max_discount) d = Math.min(d, promo.max_discount)
  return Math.max(0, Math.min(d, subtotal))
}
