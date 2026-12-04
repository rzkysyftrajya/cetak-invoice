-- Run after supabase/username-multitenant.sql.
-- Stores early WhatsApp requests before rental details are known.
begin;

create table if not exists public.rental_booking_requests (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check (length(trim(customer_name)) > 0),
  whatsapp text not null check (length(trim(whatsapp)) > 0),
  car_type text not null check (length(trim(car_type)) > 0),
  booking_date date,
  status text not null default 'Baru'
    check (status in ('Baru', 'Diproses', 'Selesai', 'Batal')),
  created_by uuid not null default auth.uid()
    references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.rental_booking_requests
  add column if not exists booking_date date;

alter table public.rental_booking_requests
  drop constraint if exists rental_booking_requests_booking_date_required;

alter table public.rental_booking_requests
  add constraint rental_booking_requests_booking_date_required
    check (booking_date is not null) not valid;

create index if not exists rental_booking_requests_owner_created_idx
  on public.rental_booking_requests (created_by, created_at desc);

grant select, insert, update, delete on public.rental_booking_requests to authenticated;
alter table public.rental_booking_requests enable row level security;

drop policy if exists "owners all rental booking requests" on public.rental_booking_requests;
create policy "owners all rental booking requests" on public.rental_booking_requests
  for all to authenticated
  using (created_by = auth.uid())
  with check (created_by = auth.uid());

drop trigger if exists trg_rental_booking_requests_updated on public.rental_booking_requests;
create trigger trg_rental_booking_requests_updated
  before update on public.rental_booking_requests
  for each row execute function public.touch_updated_at();

commit;
