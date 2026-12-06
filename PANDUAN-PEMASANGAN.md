# Panduan pemasangan fitur baru KursiKu

Isi paket: peta halaman Bioskop, Jual di loket (admin), promo khusus akhir bulan, pembatalan tiket oleh pembeli.
Semua SQL-nya hanya MENAMBAH objek baru dan aman dijalankan berulang. Fungsi yang sudah ada tidak diubah.

## Urutan (penting)

1. Supabase -> SQL Editor -> New query -> paste isi `supabase-v16.sql` -> Run.
   Hasil yang benar: "Success. No rows returned".
2. Supabase -> SQL Editor -> New query -> paste isi `supabase-v18-refund.sql` -> Run.
   Prasyarat: fungsi `is_admin()` dan `admin_cancel_order(p_code, p_reason)` sudah ada (dipakai panel admin sekarang).
3. Salin semua file dari paket ini ke folder proyek (timpa file yang sama), lalu di terminal proyek:
   `npm install` (menambah Leaflet untuk peta) lalu `npm run build` untuk memastikan tidak ada galat.
4. Commit dan push ke GitHub. Vercel akan deploy otomatis.

Kalau SQL belum dijalankan, kode baru tetap aman: fitur pembatalan dan promo akhir bulan diam (tidak tampil / tidak aktif), dan halaman lain jalan seperti biasa.

## Uji setelah deploy (±10 menit)

- Bioskop: peta muncul, "Lihat di peta" menggeser peta ke cabang.
- Jual di loket (login admin): pilih jadwal, pilih kursi, jual. Cek kursinya jadi "L" di denah, dan di halaman Seats pembeli kursi itu tidak bisa dipilih.
  Uji tabrakan: buka dua tab, jual kursi yang sama di keduanya; yang kedua harus ditolak.
  Catatan: penjualan loket tercatat atas akun admin yang sedang login (nama pembeli diawali "Loket: ").
- Promo akhir bulan (admin -> Promo -> Ubah): isi "Khusus akhir bulan" = 3, simpan. Di luar 3 hari terakhir bulan, kode itu tidak tampil di halaman Promo dan ditolak di checkout.
- Pembatalan: buat tiket uji untuk jadwal > 2 jam lagi, buka tiketnya, "Ajukan pembatalan". Admin -> Pembatalan -> Setujui. Kursi harus bebas lagi.
