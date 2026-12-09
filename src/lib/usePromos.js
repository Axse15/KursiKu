import { supabase, unwrap } from './supabase'
import { useAsync } from './useAsync'
import { inMonthDays } from './promo'

// Kode promo yang bisa dipakai HARI INI oleh akun yang sedang login: kode yang "terbuka" hari ini (acak per hari)
// dan belum pernah dipakai akun itu (sekali pakai). Pengunjung tanpa login melihat semua kode yang terbuka hari ini.
// Keputusannya diambil database lewat todays_promos() (supabase-v8.sql), jadi tampilan dan penjaga di server
// selalu sepaham. Gagal/fungsi belum ada -> error, pemanggil yang memutuskan.
export function usePromos() {
  return useAsync(async () => {
    const list = unwrap(await supabase.rpc('todays_promos')) || []
    // Promo akhir bulan (supabase-v16.sql): fungsi todays_promos belum tahu aturan ini, jadi disaring dan dilengkapi di sini.
    // Penjaga di server (trigger pada bookings) tetap menolak pemakaian di luar harinya.
    let out = list
    try {
      const rows = unwrap(await supabase.from('promos').select('code, month_days, month_end_days'))
      const extra = new Map(rows.map((r) => [r.code, r]))
      out = list.map((p) => ({ ...p, month_days: extra.get(p.code)?.month_days ?? null, month_end_days: extra.get(p.code)?.month_end_days ?? null })).filter((p) => inMonthDays(p))
    } catch {
      /* kolom belum ada: perilaku lama */
    }
    // Kuota total (supabase-v26-kuota-promo.sql): sembunyikan kode yang kuotanya habis dan bawa angka sisanya.
    // Penjaga di server (trigger pada bookings) tetap menolak pemakaian setelah kuota habis.
    try {
      const sisa = new Map(unwrap(await supabase.rpc('promo_sisa')).map((r) => [r.code, r]))
      out = out
        .map((p) => ({ ...p, quota: sisa.get(p.code)?.quota ?? null, sisa: sisa.get(p.code)?.sisa ?? null }))
        .filter((p) => p.quota == null || p.sisa > 0)
    } catch {
      /* fungsi belum ada: tanpa kuota */
    }
    return out
  }, [])
}

// Semua promo, termasuk yang sudah nonaktif, dalam bentuk { KODE: promo }. Untuk menghitung ulang total tiket lama.
export function usePromoMap() {
  return useAsync(async () => {
    try {
      const rows = unwrap(await supabase.from('promos').select('*'))
      return Object.fromEntries(rows.map((p) => [p.code, p]))
    } catch {
      return {} // tanpa data promo, tiket tetap tampil (hanya potongan yang tidak terhitung)
    }
  }, [])
}
