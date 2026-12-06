-- v19: promo berlaku di tanggal pilihan (kalender), menggantikan "N hari terakhir" dari v16.
-- Bisa dijalankan sendiri, dengan atau tanpa v16 sebelumnya. Hanya MENAMBAH objek; fungsi promo lama tidak diubah. Aman diulang.
-- month_days = daftar hari berlaku tiap bulan (WIB):
--    angka 1..31  = tanggal itu (31 tidak ada di bulan 30 hari, jadi promo diam di bulan itu)
--    angka -1     = hari terakhir bulan (28/29/30/31 otomatis), -2 = sehari sebelum akhir bulan, dst sampai -10
--    kosong (null) = tidak dibatasi tanggal
alter table public.promos add column if not exists month_end_days smallint;   -- warisan v16, tetap dibaca untuk pindah data
alter table public.promos add column if not exists month_days smallint[];

create or replace function public.valid_month_days(a smallint[]) returns boolean
language sql immutable as $$
  select a is null or (cardinality(a) between 1 and 41
    and not exists (select 1 from unnest(a) x where x = 0 or x < -10 or x > 31))
$$;
alter table public.promos drop constraint if exists promos_month_days_chk;
alter table public.promos add constraint promos_month_days_chk check (public.valid_month_days(month_days));

-- pindahkan pengaturan v16 (N hari terakhir) ke format baru: N=3 -> {-1,-2,-3}
update public.promos
   set month_days = (select array_agg((-g)::smallint order by g) from generate_series(1, month_end_days) g)
 where month_end_days is not null and month_days is null;

-- Penjaga di server: kode ditolak saat pesanan disimpan di luar tanggal pilihan. Pesannya 'promo_closed' (sama dengan promo harian).
create or replace function public.guard_promo_month_end() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  md smallint[];
  d date := (now() at time zone 'Asia/Jakarta')::date;
  dayn int := extract(day from d)::int;
  dim int := extract(day from (date_trunc('month', d::timestamp) + interval '1 month - 1 day'))::int;
begin
  if new.promo_code is null then return new; end if;
  select month_days into md from promos where code = new.promo_code;
  if md is not null and not exists (
       select 1 from unnest(md) x where (x > 0 and x = dayn) or (x < 0 and dayn = dim + x + 1)
     ) then
    raise exception 'promo_closed';
  end if;
  return new;
end $$;
drop trigger if exists bookings_promo_month_end on public.bookings;
create trigger bookings_promo_month_end before insert on public.bookings
  for each row execute function public.guard_promo_month_end();

-- Admin menyimpan lewat fungsi terpisah, jadi admin_save_promo yang lama tidak perlu diubah.
create or replace function public.admin_set_promo_month_days(p_code text, p_days smallint[]) returns void
language plpgsql security definer set search_path = public as $$
declare v smallint[] := case when p_days is null or cardinality(p_days) = 0 then null else p_days end;
begin
  if not public.is_admin() then raise exception 'admin_only'; end if;
  if not public.valid_month_days(v) then raise exception 'input_invalid:month_days'; end if;
  update promos set month_days = v, month_end_days = null where code = p_code;
  if not found then raise exception 'promo_not_found'; end if;
end $$;
revoke all on function public.admin_set_promo_month_days(text, smallint[]) from public, anon;
grant execute on function public.admin_set_promo_month_days(text, smallint[]) to authenticated;
