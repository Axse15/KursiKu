-- KursiKu v22: tiap bioskop hanya menayangkan SEBAGIAN film, bukan semua.
-- Latar belakang: generator jadwal membuat jadwal film di 3 dari 4 bioskop, jadi satu bioskop bisa menayangkan lebih dari 100 film.
-- File ini menambah fungsi rampingkan_jadwal() yang membuang jadwal MENDATANG (bukan yang sudah lewat) pada pasangan film-bioskop
-- yang tidak terpilih. Aturannya tetap (tidak acak), jadi hasilnya sama setiap hari:
--   1. Tiap film SELALU tetap tayang di satu "bioskop utama" (dipilih dari bioskop yang memang punya jadwal film itu), supaya tidak ada film tanpa jadwal.
--   2. Di bioskop lain, film tayang hanya kalau lolos persentase tambahan (bawaan 10%, tetap sama untuk pasangan film-bioskop itu).
--   3. Jadwal yang sudah punya kursi terjual (termasuk penjualan loket) TIDAK PERNAH dihapus.
-- Dengan bawaan 10% dan 4 bioskop, tiap bioskop kira-kira menayangkan sepertiga film.
-- Aman dijalankan berulang. Sinkron harian (scripts/sync-tmdb.mjs) memanggilnya setelah jadwal dibuat, karena generator akan
-- membuat ulang jadwal yang sudah dibuang kalau fungsi ini tidak dijalankan lagi.

create or replace function rampingkan_jadwal(p_persen_tambahan int default 10, p_hanya_hitung boolean default false)
returns int
language plpgsql security definer set search_path = public as $$
declare
  n_cin int;
  n int;
begin
  select count(*) into n_cin from cinemas;
  if n_cin <= 1 then return 0; end if; -- satu bioskop: tidak ada yang dipilih-pilih

  -- Pasangan film-bioskop yang punya jadwal mendatang, masing-masing diberi nilai tetap 0-99 (h) dari id film dan urutan bioskop (md5, supaya tersebar merata).
  -- Bioskop utama tiap film = pasangan ber-h terkecil di antara bioskop yang MEMANG punya jadwal film itu (rk = 1), jadi selalu ada satu.
  -- Pasangan lain dibuang kalau h-nya tidak lolos persentase tambahan.
  if p_hanya_hitung then
    with pasangan as (
      select distinct st.movie_id, st.cinema_id, c.rn, ((('x' || substr(md5(st.movie_id::text || ':' || c.rn::text), 1, 8))::bit(32)::bigint) % 100) as h
        from showtimes st
        join (select id, row_number() over (order by id) - 1 as rn from cinemas) c on c.id = st.cinema_id
       where st.starts_at > now()
    ), urut as (
      select *, row_number() over (partition by movie_id order by h, rn) as rk from pasangan
    )
    select count(*) into n
      from showtimes st
      join urut u on u.movie_id = st.movie_id and u.cinema_id = st.cinema_id
     where st.starts_at > now() and u.rk > 1 and u.h >= p_persen_tambahan
       and not exists (select 1 from bookings b where b.showtime_id = st.id);
    return n;
  end if;

  with pasangan as (
    select distinct st.movie_id, st.cinema_id, c.rn, ((('x' || substr(md5(st.movie_id::text || ':' || c.rn::text), 1, 8))::bit(32)::bigint) % 100) as h
      from showtimes st
      join (select id, row_number() over (order by id) - 1 as rn from cinemas) c on c.id = st.cinema_id
     where st.starts_at > now()
  ), urut as (
    select *, row_number() over (partition by movie_id order by h, rn) as rk from pasangan
  ), dibuang as (
    delete from showtimes st
     using urut u
     where u.movie_id = st.movie_id and u.cinema_id = st.cinema_id
       and st.starts_at > now() and u.rk > 1 and u.h >= p_persen_tambahan
       and not exists (select 1 from bookings b where b.showtime_id = st.id)
    returning st.id
  )
  select count(*) into n from dibuang;
  return n;
end $$;

-- hanya boleh dipanggil dari SQL Editor dan skrip sinkron (service role), bukan dari browser pengunjung
revoke all on function rampingkan_jadwal(int, boolean) from public, anon, authenticated;
grant execute on function rampingkan_jadwal(int, boolean) to service_role;

-- LANGKAH 1 (aman): hitung dulu berapa jadwal yang akan dibuang, tanpa menghapus apa pun.
select rampingkan_jadwal(10, true) as jadwal_akan_dibuang;

-- LANGKAH 2: kalau angkanya masuk akal, jalankan baris di bawah ini (hapus tanda -- di depannya).
-- Mau lebih banyak film per bioskop? Naikkan angka 10 (mis. 25). Mau lebih sedikit? Turunkan (mis. 0 = tiap film hanya di 1 bioskop).
-- select rampingkan_jadwal(10) as jadwal_dibuang;
