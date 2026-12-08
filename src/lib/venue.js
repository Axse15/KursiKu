import { loadRealCinema } from './nearby'

// Bioskop SUNGGUHAN (hasil pencarian peta, mis. "Metropole XXI") yang dipilih pembeli sebagai tempat nonton.
// Pemesanannya tetap memakai jadwal dan harga cabang KursiKu terdekat (tiket diterbitkan KursiKu), tetapi nama bioskop dan
// nama kelas kursinya mengikuti bioskop pilihan itu. Database tidak punya kolom untuk ini, jadi pilihannya dibawa lewat
// alamat halaman (?bioskop=...) dan, setelah pesanan jadi, dicatat di browser per kode booking.
const KEY = 'kursiku_booking_venue'

// { key, name, brand } dari ?bioskop=..., atau null kalau tidak ada / datanya sudah hilang
export function venueFromParams(params) {
  const key = params.get('bioskop')
  if (!key || !/^[\w-]{1,60}$/.test(key)) return null
  const v = loadRealCinema(key)
  return v?.name ? { key, name: String(v.name).slice(0, 80), brand: v.brand || null } : null
}

const readAll = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {}
  } catch {
    return {}
  }
}

export function saveBookingVenue(code, venue) {
  if (!venue) return
  try {
    const all = readAll()
    all[code] = { name: venue.name, brand: venue.brand || null }
    const keep = Object.keys(all).slice(-100) // batasi supaya penyimpanan tidak menumpuk
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(keep.map((k) => [k, all[k]]))))
  } catch {
    /* penyimpanan diblokir: tiket tetap tampil dengan nama cabang KursiKu */
  }
}

export const bookingVenue = (code) => readAll()[code] || null

// Objek yang dipakai untuk menamai kelas kursi: bioskop pilihan kalau ada, kalau tidak cabang KursiKu dari jadwalnya
export const classCinema = (venue, cinema) => (venue ? { name: venue.name, brand: venue.brand, real: true } : cinema)
