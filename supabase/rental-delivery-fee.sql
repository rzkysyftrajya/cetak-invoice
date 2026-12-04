-- Run after supabase/fleet-management.sql.
-- Adds a one-time self-drive delivery/pickup charge to rental records.
begin;

alter table public.rental_bookings
  add column if not exists delivery_fee bigint not null default 0;

alter table public.rental_bookings
  drop constraint if exists rental_bookings_delivery_fee_check;

alter table public.rental_bookings
  add constraint rental_bookings_delivery_fee_check
    check (delivery_fee between 0 and 10000000000) not valid;

commit;
