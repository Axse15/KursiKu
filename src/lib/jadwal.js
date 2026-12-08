import { supabase, unwrap } from './supabase'

// Pemuat jadwal untuk beranda, halaman promo, dan jumlah film per cabang.
// Hasilnya selalu berbentuk daftar { movie_id, cinema_id, starts_at, price_regular }.
//
// Cara utama: fungsi database jadwal_ringkas() (supabase-v25). Satu baris per film per hari, bukan per sesi.
// Alasannya: dengan puluhan cabang, jadwal 3 hari bisa belasan ribu baris, padahal Supabase hanya memberi 1000 baris
// per permintaan. Memuat per halaman berarti banyak permintaan berurutan, dan di atas 5 halaman film diam-diam hilang.
// Cara lama dipakai sebagai cadangan kalau v25 belum dijalankan, dan untuk satu cabang (barisnya sedikit).

const PAGE = 1000
const MAX_PAGES = 5

async function loadPaged(fromMs, toMs, cinemaId) {
  const out = []
  for (let from = 0; from < MAX_PAGES * PAGE; from += PAGE) {
    let q = supabase
      .from('showtimes')
      .select('movie_id, cinema_id, starts_at, price_regular')
      .gte('starts_at', new Date(fromMs).toISOString())
      .lt('starts_at', new Date(toMs).toISOString())
      .order('starts_at')
      .order('id')
      .range(from, from + PAGE - 1)
    if (cinemaId) q = q.eq('cinema_id', cinemaId)
    const part = unwrap(await q)
    out.push(...part)
    if (part.length < PAGE) break
  }
  return out
}

// Ubah baris ringkasan menjadi bentuk "satu jadwal per bioskop" yang dipakai kode lain.
// starts_at = jam tayang paling awal film itu pada hari itu, price_regular = harga reguler termurah hari itu.
export function expandSummary(rows) {
  const out = []
  for (const r of rows || []) {
    for (const cinema of r.cinema_ids || []) {
      out.push({ movie_id: r.movie_id, cinema_id: cinema, starts_at: r.mulai, price_regular: r.harga_min })
    }
  }
  return out
}

let summaryMissing = false // sudah ketahuan jadwal_ringkas belum ada: jangan dicoba lagi selama halaman terbuka

export async function loadShows(fromMs, toMs, cinemaId = null) {
  if (cinemaId || summaryMissing) return loadPaged(fromMs, toMs, cinemaId)
  try {
    const rows = unwrap(
      await supabase.rpc('jadwal_ringkas', { p_mulai: new Date(fromMs).toISOString(), p_selesai: new Date(toMs).toISOString() })
    )
    // Batas 1000 baris juga berlaku di sini. Kalau tercapai, ringkasan mungkin terpotong: pakai cara lama.
    if (Array.isArray(rows) && rows.length < PAGE) return expandSummary(rows)
  } catch (e) {
    if (/jadwal_ringkas|schema cache|could not find/i.test(String(e?.message || e))) summaryMissing = true
  }
  return loadPaged(fromMs, toMs, null)
}
