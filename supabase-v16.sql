-- v16: promo khusus akhir bulan. Hanya MENAMBAH objek baru; fungsi promo yang sudah ada tidak diubah. Aman dijalankan berulang.
-- month_end_days = promo hanya berlaku di N hari terakhir setiap bulan (WIB). Kosong (null) = tidak dipakai.

alter table public.promos add column if not exists month_end_days smallint;
alter table public.promos drop constraint if exists promos_month_end_days_chk;
alter table public.promos add constraint promos_month_end_days_chk
  check (month_end_days is null or month_end_days between 1 and 10);

-- Penjaga di server: kode promo akhir bulan ditolak saat pesanan disimpan di luar hari-hari itu.
-- Pesannya 'promo_closed', sama dengan penolakan promo harian yang sudah ada, jadi web menampilkan teks yang sama.
create or replace function public.guard_promo_month_end() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  n smallint;
  d date := (now() at time zone 'Asia/Jakarta')::date;
  dim int := extract(day from (date_trunc('month', d::timestamp) + interval '1 month - 1 day'))::int;
begin
  if new.promo_code is null then return new; end if;
  select month_end_days into n from promos where code = new.promo_code;
  if n is not null and extract(day from d)::int <= dim - n then
    raise exception 'promo_closed';
  end if;
  return new;
end $$;

drop trigger if exists bookings_promo_month_end on public.bookings;
create trigger bookings_promo_month_end before insert on public.bookings
  for each row execute function public.guard_promo_month_end();

-- Admin menyimpan pengaturan ini lewat fungsi terpisah, jadi admin_save_promo yang sudah ada tidak perlu diubah.
create or replace function public.admin_set_promo_month_end(p_code text, p_days int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin_only'; end if;
  if p_days is not null and p_days not between 1 and 10 then raise exception 'input_invalid:month_end_days'; end if;
  update promos set month_end_days = p_days where code = p_code;
  if not found then raise exception 'promo_not_found'; end if;
end $$;
revoke all on function public.admin_set_promo_month_end(text, int) from public, anon;
grant execute on function public.admin_set_promo_month_end(text, int) to authenticated;
