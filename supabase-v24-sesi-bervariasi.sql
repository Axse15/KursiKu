-- KursiKu v24: jumlah sesi per film berbeda-beda di tiap hari (2 sampai 4 sesi), tidak semua jam dan studio terisi.
-- Latar belakang: v23 membuat SETIAP film punya 5 sesi di SETIAP hari, jadi jadwalnya terlihat seragam dan penuh.
-- Fungsi variasikan_sesi() menyisakan 2-4 sesi per film per bioskop per hari. Pilihannya tetap (hash), bukan acak, jadi:
--   - film dan hari yang sama selalu menghasilkan jam dan studio yang sama setiap kali dijalankan;
--   - film yang beda mendapat jam dan studio yang beda.
-- Aturan aman:
--   - HANYA sesi mendatang yang bisa dihapus (sesi yang sudah lewat tidak disentuh, tapi ikut dihitung saat memilih).
--   - Sesi yang sudah punya pesanan TIDAK pernah dihapus, jadi kursi yang sudah dibeli aman.
-- Aman dijalankan berulang. Sinkron harian memanggilnya setelah lengkapi_jadwal().
--
-- Cara pakai: select variasikan_sesi(true);   -- hanya menghitung, tidak menghapus
--             select variasikan_sesi();       -- benar-benar menghapus

create or replace function variasikan_sesi(p_hanya_hitung boolean default false)
returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  create temp table if not exists _buang_sesi (id bigint primary key) on commit drop;
  truncate _buang_sesi;

  insert into _buang_sesi
  select r.id
    from (
      select s.id, s.starts_at,
             row_number() over (
               partition by s.movie_id, s.cinema_id, (s.starts_at at time zone 'Asia/Jakarta')::date
               order by md5(s.movie_id::text || '-' || s.cinema_id::text || '-' || to_char(s.starts_at at time zone 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI'))
             ) as rk,
             -- banyak sesi yang dipertahankan hari itu: 2, 3, atau 4
             2 + (('x' || substr(md5(s.movie_id::text || '/' || s.cinema_id::text || '/' || (s.starts_at at time zone 'Asia/Jakarta')::date::text), 1, 6))::bit(24)::int % 3) as keep
        from showtimes s
    ) r
   where r.rk > r.keep
     and r.starts_at > now()
     and not exists (select 1 from bookings b where b.showtime_id = r.id);

  select count(*) into n from _buang_sesi;
  if not p_hanya_hitung then
    delete from showtimes where id in (select id from _buang_sesi);
  end if;
  return n;
end $$;

revoke all on function variasikan_sesi(boolean) from public, anon, authenticated;
grant execute on function variasikan_sesi(boolean) to service_role;

-- hitung dulu (tidak menghapus apa pun)
select variasikan_sesi(true) as akan_dibuang;
-- lalu hapus: hilangkan tanda komentar di baris bawah ini
-- select variasikan_sesi() as dibuang;
