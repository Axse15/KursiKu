-- v18: pembatalan tiket oleh pembeli (disetujui admin). Hanya MENAMBAH objek baru; tidak mengubah fungsi yang sudah ada.
-- Syarat: fungsi is_admin() dan admin_cancel_order(p_code text, p_reason text) sudah ada (dipakai panel admin sekarang).
-- Aturan: pembeli boleh mengajukan sampai 2 jam sebelum film tayang, dan hanya kalau tiket belum dipindai di pintu.
-- Admin yang menyetujui; persetujuan memanggil admin_cancel_order (kursi dibebaskan, poin dikembalikan seperti pembatalan admin biasa).
-- Aman dijalankan berulang.

create table if not exists public.refund_requests (
  booking_code text primary key,
  user_id      uuid not null,
  reason       text not null check (char_length(reason) between 3 and 200),
  status       text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  snapshot     jsonb not null default '{}'::jsonb,   -- film, bioskop, jadwal, kursi: disimpan karena kursi hilang saat disetujui
  note         text,                                  -- catatan admin
  created_at   timestamptz not null default now(),
  decided_at   timestamptz,
  decided_by   uuid
);
alter table public.refund_requests enable row level security;
drop policy if exists refund_own_read on public.refund_requests;
create policy refund_own_read on public.refund_requests for select to authenticated using (user_id = auth.uid());
-- tidak ada policy insert/update/delete: semua perubahan lewat fungsi di bawah

-- Status pembatalan satu tiket untuk akun yang sedang login.
create or replace function public.refund_state(p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  b record;
  req record;
begin
  if uid is null then return jsonb_build_object('can_request', false, 'why', 'login'); end if;
  select bk.user_id, s.starts_at into b
    from bookings bk join showtimes s on s.id = bk.showtime_id
   where bk.booking_code = p_code limit 1;
  if not found then
    -- pesanan yang sudah dibatalkan: tampilkan hasil permintaannya (kalau milik akun ini)
    select * into req from refund_requests where booking_code = p_code and user_id = uid;
    if found then return jsonb_build_object('can_request', false, 'why', 'requested', 'status', req.status); end if;
    return jsonb_build_object('can_request', false, 'why', 'not_found');
  end if;
  if b.user_id is distinct from uid then return jsonb_build_object('can_request', false, 'why', 'not_owner'); end if;
  select * into req from refund_requests where booking_code = p_code;
  if found then return jsonb_build_object('can_request', false, 'why', 'requested', 'status', req.status, 'note', req.note); end if;
  if exists (select 1 from bookings x where x.booking_code = p_code and (to_jsonb(x) ->> 'checked_in_at') is not null) then
    return jsonb_build_object('can_request', false, 'why', 'checked_in');
  end if;
  if b.starts_at < now() + interval '2 hours' then
    return jsonb_build_object('can_request', false, 'why', 'too_late', 'deadline', b.starts_at - interval '2 hours');
  end if;
  return jsonb_build_object('can_request', true, 'deadline', b.starts_at - interval '2 hours');
end $$;

-- Pembeli mengajukan pembatalan.
create or replace function public.request_refund(p_code text, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  st jsonb;
  snap jsonb;
begin
  if uid is null then raise exception 'refund_login'; end if;
  if p_reason is null or char_length(btrim(p_reason)) not between 3 and 200 then raise exception 'input_invalid:reason'; end if;
  st := public.refund_state(p_code);
  if not coalesce((st ->> 'can_request')::boolean, false) then
    raise exception 'refund_%', coalesce(st ->> 'why', 'denied');
  end if;
  select jsonb_build_object(
           'movie', (select m.title from movies m where m.id = s.movie_id),
           'starts_at', s.starts_at,
           'seats', (select jsonb_agg(x.seat_code order by x.seat_code) from bookings x where x.booking_code = p_code),
           'customer', max(bk.customer_name))
    into snap
    from bookings bk join showtimes s on s.id = bk.showtime_id
   where bk.booking_code = p_code
   group by s.movie_id, s.starts_at;
  insert into refund_requests (booking_code, user_id, reason, snapshot)
  values (p_code, uid, btrim(p_reason), coalesce(snap, '{}'::jsonb));
  return jsonb_build_object('status', 'pending');
end $$;

-- Admin: daftar permintaan (yang menunggu di atas).
create or replace function public.admin_refund_requests() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin_only'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(r) order by (r.status = 'pending') desc, r.created_at desc)
      from (select booking_code, status, reason, snapshot, note, created_at, decided_at
              from refund_requests order by created_at desc limit 100) r
  ), '[]'::jsonb);
end $$;

-- Admin: setujui (membatalkan pesanan lewat admin_cancel_order) atau tolak. Satu transaksi: gagal = tidak ada yang berubah.
create or replace function public.admin_decide_refund(p_code text, p_approve boolean, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  req refund_requests;
  res jsonb := '{}'::jsonb;
begin
  if not public.is_admin() then raise exception 'admin_only'; end if;
  select * into req from refund_requests where booking_code = p_code for update;
  if not found then raise exception 'refund_not_found'; end if;
  if req.status <> 'pending' then raise exception 'refund_not_pending'; end if;
  if p_approve then
    res := to_jsonb(public.admin_cancel_order(p_code, 'Pembatalan oleh pembeli: ' || req.reason));
  end if;
  update refund_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         note = nullif(btrim(coalesce(p_note, '')), ''), decided_at = now(), decided_by = auth.uid()
   where booking_code = p_code;
  return jsonb_build_object('status', case when p_approve then 'approved' else 'rejected' end, 'cancel', res);
end $$;

revoke all on function public.refund_state(text), public.request_refund(text, text),
  public.admin_refund_requests(), public.admin_decide_refund(text, boolean, text) from public, anon;
grant execute on function public.refund_state(text), public.request_refund(text, text),
  public.admin_refund_requests(), public.admin_decide_refund(text, boolean, text) to authenticated;
