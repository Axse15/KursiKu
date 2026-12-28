import { useEffect, useState } from 'react'
import { supabase, unwrap } from './supabase'
import { useAuth } from './auth'
import { bookingVenue } from './venue'

// Fitur dari supabase-v25-fitur-tahap1.sql. Kalau file itu belum dijalankan, fungsinya belum ada di database:
// semua pemanggil di sini diam-diam kembali ke perilaku lama, jadi web tetap bisa dipakai.
export const isMissing = (err) => /could not find|schema cache|does not exist/i.test(String(err?.message || err || '')) || ['PGRST202', 'PGRST205', '42P01', '42883'].includes(err?.code)

// ---------- kursi ----------
const EMPTY_STATE = { held: [], closed: [], wheelchair: [] }
// venueKey + studio: tanda kursi milik bioskop sungguhan yang dipilih pembeli (supabase-v34) ikut digabung.
export async function seatState(showtimeId, venueKey = null, studio = null) {
  const [{ data, error }, marks] = await Promise.all([
    supabase.rpc('seat_state', { p_showtime: String(showtimeId) }),
    venueKey ? venueMarks(venueKey) : [],
  ])
  const base = error || !data ? EMPTY_STATE : { ...EMPTY_STATE, ...data }
  const of = (kind) => marks.filter((m) => m.kind === kind && m.studio === studio).map((m) => m.seat)
  return { ...base, closed: [...new Set([...base.closed, ...of('closed')])], wheelchair: [...new Set([...base.wheelchair, ...of('wheelchair')])] }
}
export async function venueMarks(venueKey) {
  const { data, error } = await supabase.rpc('venue_seat_marks', { p_venue: venueKey })
  return error ? [] : data || []
}

// { until } berhasil (ms, null kalau fitur belum ada di database) atau { error }
export async function holdSeats(showtimeId, seats, venueKey = null) {
  const args = { p_showtime: String(showtimeId), p_seats: seats }
  let { data, error } = await supabase.rpc('hold_seats', venueKey ? { ...args, p_venue: venueKey } : args)
  if (venueKey && isMissing(error)) ({ data, error } = await supabase.rpc('hold_seats', args)) // v34 belum dijalankan
  if (error) return isMissing(error) ? { until: null } : { error: String(error.message || error) }
  return { until: Date.parse(data) }
}
export const releaseSeats = () => supabase.rpc('release_seats').then(() => {}, () => {})

// ---------- nama bioskop & cara bayar per pesanan ----------
export async function saveMeta(code, venue, method = null) {
  try {
    await supabase.rpc('set_booking_meta', { p_code: code, p_venue: venue?.name || null, p_brand: venue?.brand || null, p_method: method })
  } catch {
    /* nama bioskop tetap tercatat di browser ini */
  }
}

// venueOf(kode) -> { name, brand } atau null. Sumber utama database; catatan lama di browser ini dipakai sebagai cadangan
// dan sekaligus dipindahkan ke database kalau pesanannya milik akun yang sedang masuk.
export function useVenues(codes) {
  const { user } = useAuth()
  const [meta, setMeta] = useState({})
  const key = codes.join(',')
  useEffect(() => {
    if (!key) return undefined
    let dead = false
    const list = key.split(',')
    supabase.rpc('booking_meta_for', { p_codes: list }).then(({ data, error }) => {
      if (dead || error) return
      setMeta(data || {})
      if (user) for (const c of list) if (!data?.[c] && bookingVenue(c)) saveMeta(c, bookingVenue(c))
    }, () => {})
    return () => {
      dead = true
    }
  }, [key, user])
  return (code) => (meta[code]?.name ? { name: meta[code].name, brand: meta[code].brand || null } : bookingVenue(code))
}

// ---------- favorit / ingatkan saya ----------
// Satu daftar untuk seluruh halaman, supaya tombol di mana pun selalu cocok.
let store = { uid: null, rows: null, ok: true }
const subs = new Set()
const emit = (next) => {
  store = { ...store, ...next }
  subs.forEach((f) => f((n) => n + 1))
}
async function loadWatch(uid) {
  emit({ uid, rows: null, ok: true })
  const { data, error } = await supabase.from('movie_watch').select('movie_id, dismissed, created_at').order('created_at', { ascending: false })
  if (store.uid === uid) emit({ rows: error ? [] : data, ok: !error })
}
export function useWatch() {
  const { user } = useAuth()
  const uid = user?.id || null
  const [, bump] = useState(0)
  useEffect(() => {
    subs.add(bump)
    if (store.uid !== uid) uid ? loadWatch(uid) : emit({ uid: null, rows: null, ok: true })
    return () => subs.delete(bump)
  }, [uid])
  const rows = store.uid === uid ? store.rows : null
  return {
    user,
    rows,
    available: store.ok,
    has: (id) => !!rows?.some((r) => r.movie_id === String(id)),
    async toggle(id) {
      const movie_id = String(id)
      const before = store.rows || []
      const on = before.some((r) => r.movie_id === movie_id)
      emit({ rows: on ? before.filter((r) => r.movie_id !== movie_id) : [{ movie_id, dismissed: false }, ...before] })
      const { error } = on
        ? await supabase.from('movie_watch').delete().eq('movie_id', movie_id)
        : await supabase.from('movie_watch').insert({ movie_id })
      if (error && error.code !== '23505') {
        emit({ rows: before })
        return false
      }
      return true
    },
    async dismiss(ids) {
      const list = ids.map(String)
      emit({ rows: (store.rows || []).map((r) => (list.includes(r.movie_id) ? { ...r, dismissed: true } : r)) })
      await supabase.from('movie_watch').update({ dismissed: true }).in('movie_id', list)
    },
  }
}

// ---------- rekomendasi pribadi ----------
// Genre dari pesanan (bobot 2) dan favorit (bobot 1) dijumlahkan; film yang tayang diurutkan menurut kecocokan genrenya.
const genresOf = (m) => String(m?.genres || m?.genre || '').split(',').map((g) => g.trim()).filter(Boolean)
export function pickForYou({ bought, watched, nowShowing, limit = 6 }) {
  const weight = {}
  for (const m of bought) for (const g of genresOf(m)) weight[g] = (weight[g] || 0) + 2
  for (const m of watched) for (const g of genresOf(m)) weight[g] = (weight[g] || 0) + 1
  const seen = new Set(bought.map((m) => String(m.id)))
  const items = nowShowing
    .filter((m) => !seen.has(String(m.id)))
    .map((m) => ({ m, score: genresOf(m).reduce((s, g) => s + (weight[g] || 0), 0) / Math.sqrt(genresOf(m).length || 1) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || (Number(b.m.popularity) || 0) - (Number(a.m.popularity) || 0))
    .slice(0, limit)
    .map((x) => x.m)
  const top = Object.entries(weight).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([g]) => g)
  return { items, top }
}
export async function boughtMovies(userId) {
  const rows = unwrap(await supabase.from('bookings').select('booking_code, showtimes(movies(*))').eq('user_id', userId).order('created_at', { ascending: false }).limit(200))
  const seen = new Set() // satu pesanan = banyak baris kursi: hitung sekali
  return rows.filter((r) => r.showtimes?.movies && !seen.has(r.booking_code) && seen.add(r.booking_code)).map((r) => r.showtimes.movies)
}

// ---------- supabase-v26: format tayangan ----------
// Sedikit barisnya, jadi dimuat sekali per kunjungan. formatOf({ id, movie_id }) -> "3D · Sub Indonesia" atau ''.
let formats = null
export const FORMATS = ['2D', '3D', 'IMAX']
export const AUDIOS = ['Bahasa Indonesia', 'Sub Indonesia', 'Dub Indonesia', 'Sub Inggris']
export function loadFormats(force = false) {
  if (force) formats = null
  formats ||= supabase
    .from('show_formats')
    .select('*')
    .then(({ data }) => Object.fromEntries((data || []).map((r) => [`${r.scope}:${r.ref_id}`, r])), () => ({}))
  return formats
}
export const formatRow = (map, s) => map?.[`showtime:${s.id}`] || map?.[`movie:${s.movie_id}`] || null
export function useFormats() {
  const [map, setMap] = useState(null)
  useEffect(() => {
    let dead = false
    loadFormats().then((m) => !dead && setMap(m))
    return () => {
      dead = true
    }
  }, [])
  return (s) => {
    const r = formatRow(map, s)
    return r ? [r.format, r.audio].filter(Boolean).join(' · ') : ''
  }
}

// ---------- supabase-v26: makanan & minuman ----------
export async function loadSnacks() {
  // select * supaya tetap jalan sebelum dan sesudah kolom image_url ada (supabase-v34)
  const { data, error } = await supabase.from('snacks').select('*').order('id')
  return error ? [] : data
}
export async function snackOrder(code) {
  const { data, error } = await supabase.rpc('snack_order_for', { p_code: code })
  return error ? null : data
}

// ---------- supabase-v31 ----------
// Baris pesanan lewat kode booking (bentuknya sama dengan BOOKING_SELECT). null = fungsinya belum ada di database.
export async function ticketRows(codes) {
  if (codes.length === 0) return []
  const { data, error } = await supabase.rpc('ticket_rows', { p_codes: codes.slice(0, 50) })
  if (error) {
    if (isMissing(error)) return null
    throw error
  }
  return data
}

// { tickets, bonus, name, next } atau null (belum login / fungsi belum ada)
export function useLevel() {
  const { user } = useAuth()
  const [level, setLevel] = useState(null)
  useEffect(() => {
    let dead = false
    setLevel(null)
    if (user) supabase.rpc('my_level').then(({ data, error }) => !dead && setLevel(error ? null : data), () => {})
    return () => {
      dead = true
    }
  }, [user?.id])
  return level
}

const RPC_TEXT = {
  reschedule_not_owner: 'Masuk dengan akun yang membeli tiket ini untuk mengganti jadwalnya.',
  reschedule_once: 'Jadwal pesanan ini sudah pernah diganti. Setiap pesanan hanya bisa diganti sekali.',
  reschedule_refund: 'Pembatalan pesanan ini sedang ditinjau, jadi jadwalnya tidak bisa diganti.',
  reschedule_used: 'Tiket ini sudah dipakai masuk.',
  reschedule_late: 'Batas ganti jadwal (2 jam sebelum tayang) sudah lewat.',
  reschedule_price: 'Harga kursi baru lebih mahal dari pesananmu. Pilih jadwal atau kelas kursi yang harganya sama atau lebih murah.',
  showtime_not_found: 'Jadwal ini sudah tidak tersedia.',
  seat_held: 'Kursi itu sedang dibayar orang lain. Pilih kursi lain.',
  seat_closed: 'Kursi itu ditutup. Pilih kursi lain.',
  duplicate: 'Kursi itu baru saja terjual. Pilih kursi lain.',
  referral_unknown: 'Kode ajakan tidak ditemukan, atau itu kodemu sendiri.',
  referral_closed: 'Kode ajakan hanya untuk akun baru (30 hari pertama) yang belum pernah menonton.',
  voucher_unknown: 'Kode voucher salah atau sudah tidak berlaku.',
  voucher_used: 'Voucher ini sudah kamu pakai.',
  voucher_quota: 'Kuota voucher ini sudah habis.',
  delete_has_ticket: 'Kamu masih punya tiket yang belum dipakai. Gunakan atau batalkan dulu sebelum menghapus akun.',
  delete_staff: 'Akun admin dan petugas tidak bisa dihapus dari sini.',
  account_blocked: 'Akunmu sedang dibatasi.',
}
export const rpcText = (err) => Object.entries(RPC_TEXT).find(([k]) => String(err?.message || '').includes(k))?.[1] || 'Gagal memproses. Coba lagi.'

// ---------- supabase-v33: pusat bantuan ----------
export const HELP_CATEGORIES = { pesanan: 'Pesanan atau tiket', pembayaran: 'Pembayaran', akun: 'Akun', saran: 'Saran', lainnya: 'Lainnya' }
export const HELP_STATUS = { open: 'Menunggu balasan', answered: 'Sudah dibalas', closed: 'Selesai' }
const HELP_TEXT = {
  help_limit: 'Kamu masih punya 5 laporan yang belum selesai. Lanjutkan di salah satunya.',
  help_code: 'Kode pesanan itu tidak ada di akunmu. Periksa lagi atau kosongkan.',
  help_body: 'Tulis pesan 5 sampai 1.000 huruf.',
  help_closed: 'Laporan ini sudah selesai. Buat laporan baru kalau masih ada kendala.',
}
export const helpText = (err) => Object.entries(HELP_TEXT).find(([k]) => String(err?.message || '').includes(k))?.[1] || 'Gagal mengirim. Coba lagi.'

// ---------- pengingat jam tayang ----------
const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '')
const icsText = (t) => String(t).replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n')
// Berkas kalender (.ics) dan tautan Google Calendar untuk satu tiket, dengan pengingat 2 jam sebelumnya.
export function calendarOf({ code, title, place, startsAt, minutes, seats }) {
  const start = Date.parse(startsAt)
  const end = start + (minutes || 120) * 60000
  const name = `Nonton ${title}`
  const detail = `Kursi ${seats.join(', ')}. Tiket: ${window.location.origin}/tiket/${code}`
  const google = `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: name, dates: `${stamp(start)}/${stamp(end)}`, location: place, details: `Kursi ${seats.join(', ')}. Buka tiketnya di KursiKu.` })}`
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//KursiKu//ID', 'BEGIN:VEVENT', `UID:${code}@kursiku`, `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`, `SUMMARY:${icsText(name)}`, `LOCATION:${icsText(place)}`, `DESCRIPTION:${icsText(detail)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Nonton 2 jam lagi', 'TRIGGER:-PT2H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
  return { google, ics }
}

// Poster dan warna film untuk kartu tiket: ticket_rows hanya memuat judulnya. artOf(id) -> baris film atau null.
export function useMovieArt(ids) {
  const [map, setMap] = useState({})
  const key = [...new Set(ids.filter(Boolean).map(String))].sort().join(',')
  useEffect(() => {
    if (!key) return undefined
    let dead = false
    supabase
      .from('movies')
      .select('id, title, genre, poster_url, poster_from, poster_to')
      .in('id', key.split(','))
      .then(({ data }) => !dead && setMap(Object.fromEntries((data || []).map((m) => [String(m.id), m]))), () => {})
    return () => {
      dead = true
    }
  }, [key])
  return (id) => map[String(id)] || null
}
