import { supabase, unwrap } from './supabase'
import { useAsync } from './useAsync'
import { dealPercent, dealPrice } from './deals'
import { releaseInfo } from './release'
import { loadShows } from './jadwal'

// "Sedang tayang" = film yang punya jadwal dalam 3 hari ke depan.
// Dibatasi 3 hari supaya datanya kecil.
const WINDOW_MS = 3 * 86400000

// Kalau tidak ada satu pun jadwal (web lama tidak dibuka, jadwal 7 hari sudah habis), minta database membuat jadwal baru
// lewat ensure_showtimes() (supabase-v11.sql). Dicoba sekali per kunjungan; kalau v11 belum dijalankan, diam-diam dilewati.
// Beberapa komponen memuat film bersamaan, jadi semuanya menunggu satu panggilan yang sama (bukan satu panggilan per komponen).
let healing = null
function healSchedule() {
  healing ||= (async () => {
    try {
      const made = unwrap(await supabase.rpc('ensure_showtimes'))
      return Number(made) > 0
    } catch {
      return false
    }
  })()
  return healing
}

// Data film + ringkasan jadwal, dipakai beranda, Sedang tayang, Coming soon, dan Pencarian.
// cinemaId = null berarti semua bioskop.
export function useFilms(cinemaId = null) {
  const state = useAsync(async () => {
    const movies = unwrap(await supabase.from('movies').select('*').order('id'))

    // Semua bioskop: ringkasan jadwal dari database (lihat lib/jadwal.js). Satu bioskop: barisnya sedikit, diambil langsung.
    const loadAll = () => {
      const now = Date.now()
      return loadShows(now, now + WINDOW_MS, cinemaId)
    }
    let shows = await loadAll()
    // semua bioskop kosong + sudah ada film = jadwal habis: biarkan database membuat jadwal baru, lalu muat ulang sekali
    if (shows.length === 0 && !cinemaId && movies.length > 0 && (await healSchedule())) shows = await loadAll()

    // jadwal terdekat per film + bioskop mana saja yang menayangkannya
    const next = {}
    const where = {}
    const fromPrice = {} // harga reguler termurah per film, sudah termasuk diskon film harian
    const bestDeal = {} // diskon film terbesar dalam 3 hari ini: { pct, at }
    for (const s of shows) {
      if (!next[s.movie_id]) next[s.movie_id] = s.starts_at
      ;(where[s.movie_id] ||= new Set()).add(s.cinema_id)
      const pct = dealPercent(s.movie_id, s.starts_at)
      const price = dealPrice(s.price_regular, pct)
      if (!(s.movie_id in fromPrice) || price < fromPrice[s.movie_id]) fromPrice[s.movie_id] = price
      if (pct > (bestDeal[s.movie_id]?.pct || 0)) bestDeal[s.movie_id] = { pct, at: s.starts_at }
    }
    return { movies, next, where, fromPrice, bestDeal }
  }, [cinemaId])

  // turunan: status rilis tiap film, daftar sedang tayang, dan daftar segera hadir
  let derived = null
  if (state.data) {
    const { movies, next } = state.data
    const info = {}
    for (const m of movies) info[m.id] = releaseInfo(m)
    const upcoming = movies
      .filter((m) => info[m.id].status === 'soon')
      .sort((a, b) => info[a.id].days - info[b.id].days || b.id - a.id)
    const nowShowing = movies.filter((m) => next[m.id] && info[m.id].status !== 'soon')
    derived = { info, upcoming, nowShowing }
  }
  return { ...state, ...(state.data || {}), ...(derived || {}) }
}
